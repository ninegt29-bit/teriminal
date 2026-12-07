import { NextResponse } from "next/server";
import type {
  TrackedWallet,
  WhaleTransaction,
  WhalesResponse,
} from "@/types/intelligence";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MIN_WHALE_USD = 500_000;
const MAX_WHALE_HISTORY = 20;
const SATOSHIS_PER_BTC = 100_000_000;

type RawTransaction = {
  txid: string;
  satoshis: number;
  timestamp: number;
  inputAddresses: string[];
  outputAddresses: string[];
};

type WalletDefinition = {
  id: string;
  name: string;
  address: string | null;
};

type CachedSnapshot = {
  transactions: RawTransaction[];
  wallets: TrackedWallet[];
  btcUsd: number;
  updatedAt: string;
};

type BlockchainTransaction = {
  hash?: unknown;
  time?: unknown;
  inputs?: unknown;
  out?: unknown;
};

type MempoolTransaction = {
  txid?: unknown;
  value?: unknown;
};

const wallets: WalletDefinition[] = [
  {
    id: "binance-cold-reserve",
    name: "Binance Cold Reserve",
    address: "34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo",
  },
  {
    id: "bitfinex-cold-storage",
    name: "Bitfinex Cold Storage",
    address: "bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97",
  },
  {
    id: "us-gov-seized-funds",
    name: "US Gov Seized Funds",
    address: "bc1qa5wkgaew2dkv56kfvj49j0av5nml45x9ek9hz6",
  },
];

const knownExchangeAddresses = new Set([
  "34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo",
  "bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97",
]);

const cacheRoot = globalThis as typeof globalThis & {
  __aetherWhaleSnapshot?: CachedSnapshot;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function positiveNumber(value: unknown): number | null {
  const parsed = finiteNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function abbreviateHash(hash: string) {
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
}

function transactionTier(usdValue: number): WhaleTransaction["sizeTier"] {
  if (usdValue >= 25_000_000) return "MEGALODON";
  if (usdValue >= 5_000_000) return "MEGA WHALE";
  return "WHALE";
}

function stringAddresses(values: unknown, select: (entry: Record<string, unknown>) => unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values.flatMap((entry): string[] => {
    if (!isRecord(entry)) return [];
    const address = select(entry);
    return typeof address === "string" && address.length > 0 ? [address] : [];
  });
}

function transactionFlow(transaction: RawTransaction): WhaleTransaction["flowType"] {
  const spendsFromExchange = (transaction.inputAddresses ?? []).some((address) =>
    knownExchangeAddresses.has(address),
  );
  const paysToExchange = (transaction.outputAddresses ?? []).some((address) =>
    knownExchangeAddresses.has(address),
  );
  if (paysToExchange && !spendsFromExchange) return "EXCHANGE INFLOW";
  if (spendsFromExchange && !paysToExchange) return "COLD OUTFLOW";
  return "WHALE TRANSFER";
}

function toWhaleTransaction(
  transaction: RawTransaction,
  btcUsd: number,
): WhaleTransaction | null {
  const usdValue = (transaction.satoshis / SATOSHIS_PER_BTC) * btcUsd;
  if (usdValue <= MIN_WHALE_USD) return null;
  const flowType = transactionFlow(transaction);
  return {
    txid: transaction.txid,
    hash: abbreviateHash(transaction.txid),
    asset: "BTC",
    amountBtc: transaction.satoshis / SATOSHIS_PER_BTC,
    usdValue,
    flowType,
    flowDirection: flowType === "EXCHANGE INFLOW"
      ? "INBOUND"
      : flowType === "COLD OUTFLOW"
        ? "OUTBOUND"
        : "PEER_TO_PEER",
    assetLabel: flowType === "EXCHANGE INFLOW"
      ? "EXCHANGE INFLOW // BTC"
      : flowType === "COLD OUTFLOW"
        ? "COLD OUTFLOW // BTC"
        : "WHALE TRANSFER // BTC",
    timestamp: transaction.timestamp,
    sizeTier: transactionTier(usdValue),
  };
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "User-Agent": "AetherTerminal/1.0",
    },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`Blockchain provider returned HTTP ${response.status}.`);
  }
  return response.json() as Promise<unknown>;
}

async function loadBlockchainTransactions(): Promise<RawTransaction[]> {
  const payload = await fetchJson(
    "https://blockchain.info/unconfirmed-transactions?format=json",
  );
  if (!isRecord(payload) || !Array.isArray(payload.txs)) {
    throw new Error("Blockchain.info returned an invalid transaction list.");
  }

  const now = Math.floor(Date.now() / 1000);
  return payload.txs.flatMap((entry): RawTransaction[] => {
    if (!isRecord(entry)) return [];
    const transaction = entry as BlockchainTransaction;
    if (typeof transaction.hash !== "string" || !/^[a-f0-9]{64}$/i.test(transaction.hash)) {
      return [];
    }
    if (!Array.isArray(transaction.out)) return [];
    const satoshis = transaction.out.reduce((sum: number, output: unknown) => {
      if (!isRecord(output)) return sum;
      return sum + (positiveNumber(output.value) ?? 0);
    }, 0);
    if (satoshis <= 0) return [];
    const outputAddresses = stringAddresses(transaction.out, (output) => output.addr);
    const inputAddresses = stringAddresses(transaction.inputs, (input) =>
      isRecord(input.prev_out) ? input.prev_out.addr : null,
    );
    return [{
      txid: transaction.hash,
      satoshis,
      timestamp: positiveNumber(transaction.time) ?? now,
      inputAddresses,
      outputAddresses,
    }];
  });
}

async function loadMempoolTransactions(): Promise<RawTransaction[]> {
  const payload = await fetchJson("https://mempool.space/api/mempool/recent");
  if (!Array.isArray(payload)) {
    throw new Error("Mempool.space returned an invalid transaction list.");
  }
  const now = Math.floor(Date.now() / 1000);
  return payload.flatMap((entry): RawTransaction[] => {
    if (!isRecord(entry)) return [];
    const transaction = entry as MempoolTransaction;
    if (typeof transaction.txid !== "string" || !/^[a-f0-9]{64}$/i.test(transaction.txid)) {
      return [];
    }
    const satoshis = positiveNumber(transaction.value);
    if (satoshis === null) return [];
    return [{
      txid: transaction.txid,
      satoshis,
      timestamp: now,
      inputAddresses: [],
      outputAddresses: [],
    }];
  });
}

async function loadBtcUsd(): Promise<number> {
  const [mempoolResult, blockchainResult] = await Promise.allSettled([
    fetchJson("https://mempool.space/api/v1/prices"),
    fetchJson("https://blockchain.info/ticker"),
  ]);
  if (mempoolResult.status === "fulfilled" && isRecord(mempoolResult.value)) {
    const price = positiveNumber(mempoolResult.value.USD);
    if (price !== null) return price;
  }
  if (blockchainResult.status === "fulfilled" && isRecord(blockchainResult.value)) {
    const usd = blockchainResult.value.USD;
    if (isRecord(usd)) {
      const price = positiveNumber(usd.last);
      if (price !== null) return price;
    }
  }
  throw new Error("BTC/USD price is unavailable from both providers.");
}

async function loadWallet(wallet: WalletDefinition, btcUsd: number): Promise<TrackedWallet> {
  const attributionNote = "Public address supplied for tracking; entity ownership is not independently verified.";
  if (!wallet.address) {
    return {
      ...wallet,
      balanceBtc: null,
      usdValue: null,
      note: "A public wallet address was not supplied.",
    };
  }
  try {
    const payload = await fetchJson(
      `https://blockchain.info/rawaddr/${encodeURIComponent(wallet.address)}?limit=0`,
    );
    if (!isRecord(payload)) throw new Error("Wallet balance response was invalid.");
    const satoshis = finiteNumber(payload.final_balance);
    if (satoshis === null || satoshis < 0) {
      throw new Error("Wallet balance was not provided.");
    }
    const balanceBtc = satoshis / SATOSHIS_PER_BTC;
    return {
      ...wallet,
      balanceBtc,
      usdValue: balanceBtc * btcUsd,
      note: attributionNote,
    };
  } catch (error) {
    return {
      ...wallet,
      balanceBtc: null,
      usdValue: null,
      note: error instanceof Error ? error.message : "Wallet balance unavailable.",
    };
  }
}

function mergeHistory(current: RawTransaction[], incoming: RawTransaction[]) {
  const unique = new Map<string, RawTransaction>();
  for (const transaction of [...incoming, ...current]) {
    const existing = unique.get(transaction.txid);
    if (!existing || transaction.timestamp > existing.timestamp) {
      unique.set(transaction.txid, transaction);
    }
  }
  return [...unique.values()]
    .sort((left, right) => right.timestamp - left.timestamp)
    .slice(0, MAX_WHALE_HISTORY);
}

function response(
  snapshot: CachedSnapshot,
  live: boolean,
  source: string,
  notice?: string,
): WhalesResponse {
  return {
    transactions: snapshot.transactions
      .map((transaction) => toWhaleTransaction(transaction, snapshot.btcUsd))
      .filter((transaction): transaction is WhaleTransaction => transaction !== null),
    wallets: snapshot.wallets,
    btcUsd: snapshot.btcUsd > 0 ? snapshot.btcUsd : null,
    source,
    live,
    notice,
    updatedAt: snapshot.updatedAt,
  };
}

export async function GET() {
  const errors: string[] = [];
  const [blockchainResult, mempoolResult, priceResult] = await Promise.allSettled([
    loadBlockchainTransactions(),
    loadMempoolTransactions(),
    loadBtcUsd(),
  ]);

  if (blockchainResult.status === "rejected") {
    errors.push(blockchainResult.reason instanceof Error
      ? blockchainResult.reason.message
      : "Blockchain.info transaction feed unavailable.");
  }
  if (mempoolResult.status === "rejected") {
    errors.push(mempoolResult.reason instanceof Error
      ? mempoolResult.reason.message
      : "Mempool.space transaction feed unavailable.");
  }
  if (priceResult.status === "rejected") {
    errors.push(priceResult.reason instanceof Error
      ? priceResult.reason.message
      : "BTC/USD price unavailable.");
  }

  const currentSources = [
    blockchainResult.status === "fulfilled" ? "BLOCKCHAIN.INFO" : "",
    mempoolResult.status === "fulfilled" ? "MEMPOOL.SPACE" : "",
  ].filter(Boolean);
  const price = priceResult.status === "fulfilled"
    ? priceResult.value
    : cacheRoot.__aetherWhaleSnapshot?.btcUsd ?? null;
  const incoming = [
    ...(blockchainResult.status === "fulfilled" ? blockchainResult.value : []),
    ...(mempoolResult.status === "fulfilled" ? mempoolResult.value : []),
  ].filter((transaction) =>
    price !== null &&
    (transaction.satoshis / SATOSHIS_PER_BTC) * price > MIN_WHALE_USD,
  );

  if (incoming.length > 0 && price !== null) {
    const transactions = mergeHistory(
      cacheRoot.__aetherWhaleSnapshot?.transactions ?? [],
      incoming,
    );
    const currentWallets = await Promise.all(
      wallets.map((wallet) => loadWallet(wallet, price)),
    );
    const snapshot: CachedSnapshot = {
      transactions,
      wallets: currentWallets,
      btcUsd: price,
      updatedAt: new Date().toISOString(),
    };
    cacheRoot.__aetherWhaleSnapshot = snapshot;
    return NextResponse.json(
      response(snapshot, currentSources.length > 0, currentSources.join(" + "), errors.join(" ") || undefined),
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  if (price !== null && currentSources.length > 0) {
    const transactions = mergeHistory(
      cacheRoot.__aetherWhaleSnapshot?.transactions ?? [],
      incoming,
    );
    const currentWallets = await Promise.all(
      wallets.map((wallet) => loadWallet(wallet, price)),
    );
    const snapshot: CachedSnapshot = {
      transactions,
      wallets: currentWallets,
      btcUsd: price,
      updatedAt: new Date().toISOString(),
    };
    cacheRoot.__aetherWhaleSnapshot = snapshot;
    return NextResponse.json(
      response(snapshot, true, currentSources.join(" + "), errors.join(" ") || undefined),
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const cached = cacheRoot.__aetherWhaleSnapshot;
  if (cached) {
    return NextResponse.json(
      response(
        cached,
        false,
        "CACHED BLOCKCHAIN SNAPSHOT",
        `Live providers unavailable; showing the last real snapshot. ${errors.join(" ")}`,
      ),
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const emptySnapshot: CachedSnapshot = {
    transactions: [],
    wallets: wallets.map((wallet) => ({
      ...wallet,
      balanceBtc: null,
      usdValue: null,
      note: wallet.address
        ? "Wallet balance unavailable because blockchain providers are offline."
        : "A public wallet address was not supplied.",
    })),
    btcUsd: 0,
    updatedAt: new Date().toISOString(),
  };
  const result = response(
    emptySnapshot,
    false,
    "BLOCKCHAIN PROVIDERS UNAVAILABLE",
    errors.join(" ") || "No live blockchain data is available.",
  );
  return NextResponse.json(result, {
    status: 503,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
