import { NextResponse } from "next/server";
import type {
  DerivativesContract,
  DerivativesMover,
  DerivativesResponse,
} from "@/types/intelligence";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type CachedDerivatives = {
  data: DerivativesResponse;
  cachedAt: number;
};

type ContractResult = {
  contract: DerivativesContract;
  live: boolean;
  errors: string[];
};

const cacheRoot = globalThis as typeof globalThis & {
  __aetherDerivativesCache?: CachedDerivatives;
};
const CACHE_TTL_MS = 45_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function numericValue(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`Provider returned HTTP ${response.status}.`);
  }
  return response.json() as Promise<unknown>;
}

async function loadGlobalMetrics() {
  const payload = await fetchJson("https://api.coingecko.com/api/v3/global");
  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new Error("CoinGecko global market data was invalid.");
  }
  const marketCap = isRecord(payload.data.total_market_cap)
    ? numericValue(payload.data.total_market_cap.usd)
    : null;
  const dominance = isRecord(payload.data.market_cap_percentage)
    ? numericValue(payload.data.market_cap_percentage.btc)
    : null;
  if (marketCap === null && dominance === null) {
    throw new Error("CoinGecko global metrics were unavailable.");
  }
  return {
    globalMarketCapUsd: marketCap,
    bitcoinDominancePercent: dominance,
  };
}

async function loadTopMovers(): Promise<{ gainers: DerivativesMover[]; losers: DerivativesMover[] }> {
  const payload = await fetchJson(
    "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&price_change_percentage=24h",
  );
  if (!Array.isArray(payload)) {
    throw new Error("CoinGecko markets response was invalid.");
  }
  const movers = payload.flatMap((item): DerivativesMover[] => {
    if (!isRecord(item)) return [];
    const change = numericValue(item.price_change_percentage_24h);
    if (
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      typeof item.symbol !== "string" ||
      change === null
    ) {
      return [];
    }
    return [{
      id: item.id,
      name: item.name,
      symbol: item.symbol.toUpperCase(),
      priceUsd: numericValue(item.current_price),
      changePercent24h: change,
    }];
  });
  if (movers.length === 0) throw new Error("CoinGecko returned no usable 24-hour movers.");
  return {
    gainers: [...movers].sort((a, b) => b.changePercent24h - a.changePercent24h).slice(0, 5),
    losers: [...movers].sort((a, b) => a.changePercent24h - b.changePercent24h).slice(0, 5),
  };
}

async function loadContract(symbol: DerivativesContract["symbol"]): Promise<ContractResult> {
  const instrument = symbol === "BTCUSDT" ? "BTC-USDT-SWAP" : "ETH-USDT-SWAP";
  const [fundingResult, interestResult] = await Promise.allSettled([
    fetchJson(`https://www.okx.com/api/v5/public/funding-rate?instId=${instrument}`),
    fetchJson(`https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=${instrument}`),
  ]);
  const errors: string[] = [];
  let fundingRate: number | null = null;
  let nextFundingTime: number | null = null;
  let openInterest: number | null = null;
  let fundingLive = false;
  let interestLive = false;

  if (fundingResult.status === "fulfilled") {
    if (
      isRecord(fundingResult.value) &&
      fundingResult.value.code === "0" &&
      Array.isArray(fundingResult.value.data) &&
      isRecord(fundingResult.value.data[0])
    ) {
      const payload = fundingResult.value.data[0];
      const rate = numericValue(payload.fundingRate);
      fundingRate = rate === null ? null : rate * 100;
      nextFundingTime = numericValue(payload.nextFundingTime);
      fundingLive = fundingRate !== null;
    } else {
      errors.push(`${symbol} funding response was invalid or rejected by OKX.`);
    }
  } else {
    errors.push(fundingResult.reason instanceof Error
      ? `${symbol} OKX funding: ${fundingResult.reason.message}`
      : `${symbol} funding data is unavailable.`);
  }

  if (interestResult.status === "fulfilled") {
    if (
      isRecord(interestResult.value) &&
      interestResult.value.code === "0" &&
      Array.isArray(interestResult.value.data) &&
      isRecord(interestResult.value.data[0])
    ) {
      openInterest = numericValue(interestResult.value.data[0].oi);
      interestLive = openInterest !== null;
    } else {
      errors.push(`${symbol} open-interest response was invalid or rejected by OKX.`);
    }
  } else {
    errors.push(interestResult.reason instanceof Error
      ? `${symbol} OKX open interest: ${interestResult.reason.message}`
      : `${symbol} open interest is unavailable.`);
  }

  return {
    contract: { symbol, fundingRate, openInterest, nextFundingTime },
    live: fundingLive || interestLive,
    errors,
  };
}

function mergeContract(
  current: DerivativesContract,
  previous: DerivativesContract | undefined,
): DerivativesContract {
  if (!previous) return current;
  return {
    symbol: current.symbol,
    fundingRate: current.fundingRate ?? previous.fundingRate,
    openInterest: current.openInterest ?? previous.openInterest,
    nextFundingTime: current.nextFundingTime ?? previous.nextFundingTime,
  };
}

export async function GET() {
  const cached = cacheRoot.__aetherDerivativesCache;
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(cached.data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }

  const [globalResult, moversResult, contractsResult] = await Promise.allSettled([
    loadGlobalMetrics(),
    loadTopMovers(),
    Promise.all([
      loadContract("BTCUSDT"),
      loadContract("ETHUSDT"),
    ]),
  ]);
  const errors: string[] = [];
  if (globalResult.status === "rejected") {
    errors.push(globalResult.reason instanceof Error
      ? `CoinGecko global: ${globalResult.reason.message}`
      : "CoinGecko global data is unavailable.");
  }
  if (moversResult.status === "rejected") {
    errors.push(moversResult.reason instanceof Error
      ? `CoinGecko movers: ${moversResult.reason.message}`
      : "CoinGecko movers are unavailable.");
  }
  if (contractsResult.status === "rejected") {
    errors.push(contractsResult.reason instanceof Error
      ? `OKX swaps: ${contractsResult.reason.message}`
      : "OKX swaps data is unavailable.");
  }

  const liveContracts = contractsResult.status === "fulfilled"
    ? contractsResult.value
    : [];
  for (const result of liveContracts) errors.push(...result.errors);
  const hasLiveData =
    globalResult.status === "fulfilled" ||
    moversResult.status === "fulfilled" ||
    liveContracts.some((result) => result.live);
  const previous = cached?.data;

  if (!hasLiveData && previous) {
    return NextResponse.json({
      ...previous,
      live: false,
      notice: `Providers unavailable; showing the last real snapshot. ${errors.join(" ")}`,
    } satisfies DerivativesResponse, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }

  const previousContracts = previous?.contracts ?? [];
  const currentContracts = liveContracts.length > 0
    ? liveContracts.map((result) =>
        mergeContract(
          result.contract,
          previousContracts.find((contract) => contract.symbol === result.contract.symbol),
        ),
      )
    : previousContracts.length > 0
      ? previousContracts
      : [
          { symbol: "BTCUSDT" as const, fundingRate: null, openInterest: null, nextFundingTime: null },
          { symbol: "ETHUSDT" as const, fundingRate: null, openInterest: null, nextFundingTime: null },
        ];

  const result: DerivativesResponse = {
    globalMarketCapUsd: globalResult.status === "fulfilled"
      ? globalResult.value.globalMarketCapUsd ?? previous?.globalMarketCapUsd ?? null
      : previous?.globalMarketCapUsd ?? null,
    bitcoinDominancePercent: globalResult.status === "fulfilled"
      ? globalResult.value.bitcoinDominancePercent ?? previous?.bitcoinDominancePercent ?? null
      : previous?.bitcoinDominancePercent ?? null,
    contracts: currentContracts,
    gainers: moversResult.status === "fulfilled"
      ? moversResult.value.gainers
      : previous?.gainers ?? [],
    losers: moversResult.status === "fulfilled"
      ? moversResult.value.losers
      : previous?.losers ?? [],
    source: "COINGECKO GLOBAL / MARKETS + OKX SWAPS",
    live: hasLiveData,
    notice: errors.length > 0 ? errors.join(" ") : undefined,
    updatedAt: new Date().toISOString(),
  };

  if (hasLiveData) {
    cacheRoot.__aetherDerivativesCache = { data: result, cachedAt: Date.now() };
  }
  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
