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

type OkxTicker = {
  instId: string;
  last: number;
  volume24hUsd: number;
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

function parseOkxRows(value: unknown): Record<string, unknown>[] {
  if (!isRecord(value) || value.code !== "0" || !Array.isArray(value.data)) {
    return [];
  }
  return value.data.filter(isRecord);
}

function parseSwapSymbol(instrument: string): string | null {
  const match = /^([A-Z0-9]+)-USDT-SWAP$/.exec(instrument);
  return match ? `${match[1]}USDT` : null;
}

async function loadPerpetualContracts(previous: DerivativesContract[] = []) {
  const errors: string[] = [];
  let tickerRows: OkxTicker[] = [];
  let openInterestRows: Record<string, unknown>[] = [];
  let markPriceRows: Record<string, unknown>[] = [];
  let indexPriceRows: Record<string, unknown>[] = [];

  const [tickerResult, interestResult, markResult, indexResult] = await Promise.allSettled([
    fetchJson("https://www.okx.com/api/v5/market/tickers?instType=SWAP"),
    fetchJson("https://www.okx.com/api/v5/public/open-interest?instType=SWAP"),
    fetchJson("https://www.okx.com/api/v5/public/mark-price?instType=SWAP"),
    fetchJson("https://www.okx.com/api/v5/market/index-tickers?quoteCcy=USDT"),
  ]);
  if (tickerResult.status === "fulfilled") {
    tickerRows = parseOkxRows(tickerResult.value).flatMap((row): OkxTicker[] => {
      if (typeof row.instId !== "string" || !row.instId.endsWith("-USDT-SWAP")) return [];
      const last = numericValue(row.last);
      const baseVolume = numericValue(row.volCcy24h);
      if (last === null || last <= 0) return [];
      const volume24hUsd = baseVolume !== null ? baseVolume * last : 0;
      return [{ instId: row.instId, last, volume24hUsd }];
    }).sort((left, right) => right.volume24hUsd - left.volume24hUsd).slice(0, 50);
    if (tickerRows.length === 0) errors.push("OKX returned no usable USDT perpetual tickers.");
  } else {
    errors.push(tickerResult.reason instanceof Error
      ? `OKX tickers: ${tickerResult.reason.message}`
      : "OKX perpetual tickers are unavailable.");
  }

  if (interestResult.status === "fulfilled") {
    openInterestRows = parseOkxRows(interestResult.value);
  } else {
    errors.push(interestResult.reason instanceof Error
      ? `OKX open interest: ${interestResult.reason.message}`
      : "OKX open interest data is unavailable.");
  }
  if (markResult.status === "fulfilled") {
    markPriceRows = parseOkxRows(markResult.value);
  } else {
    errors.push(markResult.reason instanceof Error
      ? `OKX mark prices: ${markResult.reason.message}`
      : "OKX mark prices are unavailable.");
  }
  if (indexResult.status === "fulfilled") {
    indexPriceRows = parseOkxRows(indexResult.value);
  } else {
    errors.push(indexResult.reason instanceof Error
      ? `OKX index prices: ${indexResult.reason.message}`
      : "OKX index prices are unavailable.");
  }

  const topFunding = tickerRows.slice(0, 15);
  const fundingResults = await Promise.allSettled(topFunding.map(async (ticker) => {
    const payload = await fetchJson(
      `https://www.okx.com/api/v5/public/funding-rate?instId=${encodeURIComponent(ticker.instId)}`,
    );
    const row = parseOkxRows(payload)[0];
    return row ? {
      rate: numericValue(row.fundingRate),
      nextTime: numericValue(row.nextFundingTime),
    } : null;
  }));
  const fundingByInstrument = new Map<string, { rate: number | null; nextTime: number | null }>();
  fundingResults.forEach((result, index) => {
    if (result.status === "fulfilled" && result.value) {
      fundingByInstrument.set(topFunding[index].instId, result.value);
    } else if (result.status === "rejected") {
      errors.push(result.reason instanceof Error
        ? `${topFunding[index].instId} funding: ${result.reason.message}`
        : `${topFunding[index].instId} funding is unavailable.`);
    }
  });

  const interestByInstrument = new Map<string, number>();
  for (const row of openInterestRows) {
    if (typeof row.instId !== "string") continue;
    const interest = numericValue(row.oi);
    if (interest !== null) interestByInstrument.set(row.instId, interest);
  }
  const markByInstrument = new Map<string, number>();
  for (const row of markPriceRows) {
    if (typeof row.instId !== "string") continue;
    const markPrice = numericValue(row.markPx);
    if (markPrice !== null && markPrice > 0) markByInstrument.set(row.instId, markPrice);
  }
  const indexByPair = new Map<string, number>();
  for (const row of indexPriceRows) {
    if (typeof row.instId !== "string") continue;
    const indexPrice = numericValue(row.idxPx);
    if (indexPrice !== null && indexPrice > 0) indexByPair.set(row.instId, indexPrice);
  }

  const contracts = tickerRows.flatMap((ticker): DerivativesContract[] => {
    const symbol = parseSwapSymbol(ticker.instId);
    if (!symbol) return [];
    const funding = fundingByInstrument.get(ticker.instId);
    const cached = previous.find((item) => item.symbol === symbol);
    const pair = ticker.instId.replace(/-SWAP$/, "");
    const markPrice = markByInstrument.get(ticker.instId);
    const indexPrice = indexByPair.get(pair);
    const basisPercent = markPrice !== undefined && indexPrice !== undefined
      ? ((markPrice / indexPrice) - 1) * 100
      : cached?.basisPercent ?? null;
    return [{
      symbol,
      fundingRate: funding && funding.rate !== null
        ? funding.rate * 100
        : cached?.fundingRate ?? null,
      openInterest: interestByInstrument.get(ticker.instId) ?? cached?.openInterest ?? null,
      nextFundingTime: funding?.nextTime ?? cached?.nextFundingTime ?? null,
      volume24hUsd: ticker.volume24hUsd,
      lastPriceUsd: ticker.last,
      basisPercent,
    }];
  });
  return {
    contracts,
    live: tickerRows.length > 0 || openInterestRows.length > 0 || fundingByInstrument.size > 0,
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
    volume24hUsd: current.volume24hUsd ?? previous.volume24hUsd,
    lastPriceUsd: current.lastPriceUsd ?? previous.lastPriceUsd,
    basisPercent: current.basisPercent ?? previous.basisPercent,
  };
}

export async function GET() {
  const cached = cacheRoot.__aetherDerivativesCache;
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(cached.data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }

  const previous = cached?.data;
  const [globalResult, moversResult, contractsResult] = await Promise.allSettled([
    loadGlobalMetrics(),
    loadTopMovers(),
    loadPerpetualContracts(previous?.contracts),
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

  const contractSnapshot = contractsResult.status === "fulfilled"
    ? contractsResult.value
    : { contracts: previous?.contracts ?? [], live: false, errors: [] };
  errors.push(...contractSnapshot.errors);
  const hasLiveData =
    globalResult.status === "fulfilled" ||
    moversResult.status === "fulfilled" ||
    contractSnapshot.live;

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
  const currentContracts = contractSnapshot.contracts.length > 0
    ? contractSnapshot.contracts.map((contract) =>
        mergeContract(
          contract,
          previousContracts.find((previousContract) => previousContract.symbol === contract.symbol),
        ),
      )
    : previousContracts;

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
    source: "COINGECKO GLOBAL / MARKETS + OKX USDT PERPETUAL SWAPS",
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
