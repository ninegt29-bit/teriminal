import { NextResponse } from "next/server";
import type { WhaleTransaction, WhalesResponse } from "@/types/intelligence";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const WHALE_THRESHOLD_USD = 500_000;
const MAX_TRANSACTIONS = 12;
const STALE_SNAPSHOT_TTL_MS = 5 * 60_000;

type RawMempoolTransaction = {
  txid?: unknown;
  value?: unknown;
};

type CachedSnapshot = {
  expiresAt: number;
  transactions: WhaleTransaction[];
};

const cacheRoot = globalThis as typeof globalThis & {
  __aetherWhaleSnapshot?: CachedSnapshot;
};

function abbreviateHash(hash: string) {
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
}

function formatAmount(satoshis: number) {
  return `${(satoshis / 100_000_000).toLocaleString("en-US", {
    maximumFractionDigits: 4,
  })} BTC`;
}

function formatUsd(value: number) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  return `$${(value / 1_000).toFixed(0)}K`;
}

function formatAge(timestampSeconds: number, nowSeconds: number) {
  const ageSeconds = Math.max(0, nowSeconds - timestampSeconds);
  if (ageSeconds < 60) return `${ageSeconds}s ago`;
  const ageMinutes = Math.floor(ageSeconds / 60);
  if (ageMinutes < 60) return `${ageMinutes}m ago`;
  const ageHours = Math.floor(ageMinutes / 60);
  if (ageHours < 24) return `${ageHours}h ago`;
  return `${Math.floor(ageHours / 24)}d ago`;
}

function validNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

function toWhale(
  hash: unknown,
  satoshis: unknown,
  timestampSeconds: unknown,
  btcUsd: number,
  nowSeconds: number,
): WhaleTransaction | null {
  if (typeof hash !== "string" || !/^[a-f0-9]{64}$/i.test(hash)) return null;
  const amountSatoshis = validNumber(satoshis);
  if (amountSatoshis === null) return null;
  const usdValue = (amountSatoshis / 100_000_000) * btcUsd;
  if (usdValue <= WHALE_THRESHOLD_USD) return null;
  const timestamp = validNumber(timestampSeconds) ?? nowSeconds;

  return {
    hash: abbreviateHash(hash),
    asset: "BTC",
    amount: formatAmount(amountSatoshis),
    usdValue: formatUsd(usdValue),
    flowType: "WHALE TRANSFER",
    timestamp: formatAge(timestamp, nowSeconds),
  };
}

async function fetchJson(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json", "User-Agent": "AetherTerminal/1.0" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`Blockchain provider returned HTTP ${response.status}.`);
  }
  return response.json() as Promise<unknown>;
}

async function loadFromMempool(nowSeconds: number) {
  const [rawTransactions, rawPrices] = await Promise.all([
    fetchJson("https://mempool.space/api/mempool/recent"),
    fetchJson("https://mempool.space/api/v1/prices"),
  ]);
  if (!Array.isArray(rawTransactions)) {
    throw new Error("Mempool returned an invalid transaction list.");
  }
  if (
    !rawPrices ||
    typeof rawPrices !== "object" ||
    !("USD" in rawPrices)
  ) {
    throw new Error("Mempool did not return a current BTC/USD price.");
  }
  const btcUsd = validNumber(rawPrices.USD);
  if (btcUsd === null) throw new Error("BTC/USD price is unavailable.");

  return rawTransactions
    .slice(0, 200)
    .flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const transaction = entry as RawMempoolTransaction;
      const whale = toWhale(
        transaction.txid,
        transaction.value,
        undefined,
        btcUsd,
        nowSeconds,
      );
      return whale ? [whale] : [];
    })
    .slice(0, MAX_TRANSACTIONS);
}

async function loadFromBlockchainInfo(nowSeconds: number) {
  const [rawTransactions, rawTicker] = await Promise.all([
    fetchJson("https://blockchain.info/unconfirmed-transactions?format=json"),
    fetchJson("https://blockchain.info/ticker"),
  ]);
  if (
    !rawTransactions ||
    typeof rawTransactions !== "object" ||
    !("txs" in rawTransactions) ||
    !Array.isArray(rawTransactions.txs)
  ) {
    throw new Error("Blockchain.info returned an invalid transaction list.");
  }
  if (
    !rawTicker ||
    typeof rawTicker !== "object" ||
    !("USD" in rawTicker) ||
    !rawTicker.USD ||
    typeof rawTicker.USD !== "object" ||
    !("last" in rawTicker.USD)
  ) {
    throw new Error("Blockchain.info did not return a current BTC/USD price.");
  }
  const btcUsd = validNumber(rawTicker.USD.last);
  if (btcUsd === null) throw new Error("BTC/USD price is unavailable.");

  return rawTransactions.txs
    .flatMap((entry) => {
      if (!entry || typeof entry !== "object" || !("out" in entry)) return [];
      const transaction = entry as {
        hash?: unknown;
        time?: unknown;
        out?: unknown;
      };
      if (!Array.isArray(transaction.out)) return [];
      const satoshis = transaction.out.reduce((sum: number, output: unknown) => {
        if (!output || typeof output !== "object" || !("value" in output)) return sum;
        return sum + (validNumber(output.value) ?? 0);
      }, 0);
      const whale = toWhale(
        transaction.hash,
        satoshis,
        transaction.time,
        btcUsd,
        nowSeconds,
      );
      return whale ? [whale] : [];
    })
    .slice(0, MAX_TRANSACTIONS);
}

export async function GET() {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const errors: string[] = [];

  try {
    const transactions = await loadFromBlockchainInfo(nowSeconds);
    const result: WhalesResponse = {
      transactions,
      source: "BLOCKCHAIN.INFO",
      live: true,
      updatedAt: new Date().toISOString(),
    };
    if (transactions.length > 0) {
      cacheRoot.__aetherWhaleSnapshot = {
        transactions,
        expiresAt: Date.now() + STALE_SNAPSHOT_TTL_MS,
      };
    }
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Blockchain.info unavailable.");
  }

  try {
    const transactions = await loadFromMempool(nowSeconds);
    const result: WhalesResponse = {
      transactions,
      source: "MEMPOOL.SPACE",
      live: true,
      notice: "Primary Blockchain.info source unavailable; using Mempool.space.",
      updatedAt: new Date().toISOString(),
    };
    if (transactions.length > 0) {
      cacheRoot.__aetherWhaleSnapshot = {
        transactions,
        expiresAt: Date.now() + STALE_SNAPSHOT_TTL_MS,
      };
    }
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Mempool source unavailable.");
  }

  const cached = cacheRoot.__aetherWhaleSnapshot;
  if (cached && cached.transactions.length > 0 && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      {
        transactions: cached.transactions,
        source: "CACHED BLOCKCHAIN SNAPSHOT",
        live: false,
        notice: `Live blockchain providers unavailable; showing the last real snapshot. ${errors.join(" ")}`,
        updatedAt: new Date().toISOString(),
      } satisfies WhalesResponse,
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  return NextResponse.json(
    {
      transactions: [],
      source: "BLOCKCHAIN PROVIDERS UNAVAILABLE",
      live: false,
      notice: errors.join(" "),
      updatedAt: new Date().toISOString(),
    } satisfies WhalesResponse,
    { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
