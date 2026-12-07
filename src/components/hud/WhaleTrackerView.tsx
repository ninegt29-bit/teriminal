"use client";

import { useMemo, useState } from "react";
import type { TrackedWallet, WhaleTransaction } from "@/types/intelligence";

type Props = {
  transactions: WhaleTransaction[];
  wallets: TrackedWallet[];
  btcUsd: number | null;
  live: boolean;
  source: string;
  notice?: string;
};

type SizeFilter = "ALL" | "MEGA" | "MEGALODON";

const filters: Array<{ value: SizeFilter; label: string }> = [
  { value: "ALL", label: "ALL SIZES" },
  { value: "MEGA", label: "MEGA WHALE > $5M" },
  { value: "MEGALODON", label: "MEGALODON > $25M" },
];

function formatUsd(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatBtc(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toLocaleString("en-US", { maximumFractionDigits: 4 })} BTC`;
}

function timeAgo(timestamp: number) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "TIME N/A";
  const seconds = Math.max(0, Math.floor(Date.now() / 1000 - timestamp));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3_600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3_600)}h ago`;
  return `${Math.floor(seconds / 86_400)}d ago`;
}

const tierStyles: Record<WhaleTransaction["sizeTier"], string> = {
  WHALE: "border-sky-400/25 text-sky-200",
  "MEGA WHALE": "border-amber-400/30 text-amber-200",
  MEGALODON: "border-rose-400/30 text-rose-200",
};

const flowStyles: Record<WhaleTransaction["flowType"], string> = {
  "EXCHANGE INFLOW": "bg-red-500/20 text-red-400",
  "COLD OUTFLOW": "bg-emerald-500/20 text-emerald-400",
  "WHALE TRANSFER": "bg-cyan-500/15 text-cyan-300",
};

export default function WhaleTrackerView({
  transactions,
  wallets,
  btcUsd,
  live,
  source,
  notice,
}: Props) {
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>("ALL");
  const [copyStatus, setCopyStatus] = useState<{
    txid: string;
    status: "copied" | "failed";
  } | null>(null);
  const visibleTransactions = useMemo(
    () =>
      transactions.filter((transaction) =>
        sizeFilter === "ALL" ||
        (sizeFilter === "MEGA"
          ? transaction.usdValue >= 5_000_000
          : transaction.usdValue >= 25_000_000),
      ),
    [sizeFilter, transactions],
  );
  const totalVolume = transactions.reduce(
    (sum, transaction) => sum + transaction.usdValue,
    0,
  );
  const largestTransaction = transactions.reduce<WhaleTransaction | null>(
    (largest, transaction) =>
      !largest || transaction.usdValue > largest.usdValue ? transaction : largest,
    null,
  );
  const trackedBalanceBtc = wallets.reduce(
    (sum, wallet) => sum + (wallet.balanceBtc ?? 0),
    0,
  );
  const trackedBalanceUsd = wallets.reduce(
    (sum, wallet) => sum + (wallet.usdValue ?? 0),
    0,
  );
  const walletsWithBalances = wallets.filter((wallet) => wallet.balanceBtc !== null).length;

  const copyTransactionBrief = async (transaction: WhaleTransaction) => {
    const text = [
      `${transaction.sizeTier}: ${formatBtc(transaction.amountBtc)} ${transaction.asset}`,
      `ESTIMATED VALUE: ${formatUsd(transaction.usdValue)}`,
      `TRANSACTION: ${transaction.hash}`,
      "https://vercel.app",
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus({ txid: transaction.txid, status: "copied" });
    } catch {
      setCopyStatus({ txid: transaction.txid, status: "failed" });
    }
    window.setTimeout(() => setCopyStatus(null), 1800);
  };

  return (
    <section aria-label="Whale tracker dashboard" className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-8 pt-4 sm:px-5 lg:px-8">
      <div className="mx-auto max-w-[1500px]">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1F1F1F] pb-4">
          <div>
            <p className="font-mono text-[8px] tracking-[0.18em] text-sky-300">ON-CHAIN INTELLIGENCE // BITCOIN</p>
            <h1 className="mt-1 text-[17px] font-medium tracking-wide text-slate-100">WHALE TRACKER</h1>
          </div>
          <div className={`flex items-center gap-2 font-mono text-[8px] ${live ? "text-emerald-300" : "text-amber-300"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-emerald-400" : "bg-amber-400"}`} />
            {live ? "LIVE" : "STALE / PARTIAL"} <span className="text-slate-600">/ {source}</span>
          </div>
        </header>

        {notice && (
          <p className="mt-3 border border-amber-400/20 bg-[#050505] px-3 py-2 font-mono text-[8px] leading-relaxed text-amber-200/80">
            {notice}
          </p>
        )}

        <section aria-label="Whale tracker summary" className="mt-4 grid gap-2 sm:grid-cols-3">
          <SummaryCard label="TOTAL VOLUME MONITORED" value={formatUsd(totalVolume)} detail={`${transactions.length} qualifying transactions`} />
          <SummaryCard
            label="LARGEST TRANSACTION"
            value={largestTransaction ? formatUsd(largestTransaction.usdValue) : "—"}
            detail={largestTransaction ? `${formatBtc(largestTransaction.amountBtc)} // ${largestTransaction.hash}` : "No qualifying transfers"}
          />
          <SummaryCard
            label="TRACKED ENTITY BALANCES"
            value={formatUsd(walletsWithBalances > 0 ? trackedBalanceUsd : null)}
            detail={`${formatBtc(walletsWithBalances > 0 ? trackedBalanceBtc : null)} // ${walletsWithBalances}/${wallets.length} addresses resolved${btcUsd ? ` // BTC ${formatUsd(btcUsd)}` : ""}`}
          />
        </section>

        <section className="mt-5 border border-[#1F1F1F]">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <div>
              <p className="font-mono text-[8px] tracking-[0.15em] text-violet-300">PUBLIC ADDRESS BALANCES</p>
              <h2 className="mt-1 text-[12px] font-medium text-slate-100">INSTITUTIONAL WALLET WATCHLIST</h2>
            </div>
            <p className="max-w-[620px] font-mono text-[7px] leading-relaxed text-amber-200/70">
              Address labels are user-supplied and not independently verified. A public balance does not prove ownership or institutional affiliation.
            </p>
          </header>
          <div className="grid divide-y divide-[#1F1F1F] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {wallets.map((wallet) => (
              <article key={wallet.id} className="min-w-0 px-3 py-3">
                <h3 className="truncate text-[10px] font-medium text-slate-200">{wallet.name}</h3>
                <div className="mt-2 font-mono text-[11px] tabular-nums text-slate-100">
                  {wallet.balanceBtc === null ? "BALANCE UNAVAILABLE" : formatBtc(wallet.balanceBtc)}
                </div>
                <div className="mt-1 font-mono text-[9px] tabular-nums text-emerald-300">
                  {formatUsd(wallet.usdValue)}
                </div>
                {wallet.address ? (
                  <a
                    className="mt-2 block truncate font-mono text-[7px] text-slate-600 underline decoration-[#1F1F1F] underline-offset-2 hover:text-slate-400"
                    href={`https://www.blockchain.com/explorer/addresses/btc/${encodeURIComponent(wallet.address)}`}
                    target="_blank"
                    rel="noreferrer"
                    title={wallet.address}
                  >
                    {wallet.address}
                  </a>
                ) : (
                  <p className="mt-2 font-mono text-[7px] text-amber-300/70">
                    ADDRESS NOT PROVIDED
                  </p>
                )}
                {wallet.note && <p className="mt-1 font-mono text-[7px] leading-relaxed text-slate-600">{wallet.note}</p>}
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 overflow-hidden border border-[#1F1F1F]">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <div>
              <p className="font-mono text-[8px] tracking-[0.15em] text-sky-300">UNCONFIRMED + RECENT ON-CHAIN ACTIVITY</p>
              <h2 className="mt-1 text-[12px] font-medium text-slate-100">LIVE WHALE TAPE</h2>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter whale transactions by size">
              {filters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={sizeFilter === filter.value}
                  onClick={() => setSizeFilter(filter.value)}
                  className={`border px-2 py-1 font-mono text-[7px] transition ${
                    sizeFilter === filter.value
                      ? "border-sky-400/40 bg-sky-400/10 text-sky-200"
                      : "border-[#1F1F1F] text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </header>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-[#1F1F1F] px-3 py-2 font-mono text-[7px] tracking-[0.1em] text-slate-600 sm:grid-cols-[minmax(0,1.3fr)_minmax(90px,0.7fr)_minmax(95px,0.8fr)_100px]">
            <span>TRANSACTION / CLASS</span><span className="text-right">BTC AMOUNT</span><span className="text-right">EST. VALUE</span><span className="hidden text-right sm:block">SEEN</span>
          </div>
          <div className="divide-y divide-[#1F1F1F]">
            {visibleTransactions.map((transaction) => (
              <div key={transaction.txid} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(90px,0.7fr)_minmax(95px,0.8fr)_100px]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`https://www.blockchain.com/explorer/transactions/btc/${encodeURIComponent(transaction.txid)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[8px] text-slate-300 hover:text-sky-200"
                    >
                      {transaction.hash}
                    </a>
                    <span className={`border px-1.5 py-0.5 font-mono text-[7px] ${tierStyles[transaction.sizeTier]}`}>
                      {transaction.sizeTier} ({transaction.sizeTier === "WHALE" ? "$500K+" : transaction.sizeTier === "MEGA WHALE" ? "$5M+" : "$25M+"})
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`px-1.5 py-0.5 font-mono text-[7px] ${flowStyles[transaction.flowType]}`}>
                      {transaction.assetLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyTransactionBrief(transaction)}
                      className={`font-mono text-[7px] ${
                        copyStatus?.txid === transaction.txid && copyStatus.status === "copied"
                          ? "text-emerald-300"
                          : copyStatus?.txid === transaction.txid
                            ? "text-rose-300"
                            : "text-slate-500 hover:text-sky-200"
                      }`}
                      aria-live="polite"
                    >
                      {copyStatus?.txid === transaction.txid
                        ? copyStatus.status === "copied" ? "COPIED ✓" : "COPY FAILED"
                        : "COPY BRIEF"}
                    </button>
                  </div>
                </div>
                <span className="text-right font-mono text-[9px] tabular-nums text-slate-300">{formatBtc(transaction.amountBtc)}</span>
                <span className="text-right font-mono text-[9px] tabular-nums text-slate-100">{formatUsd(transaction.usdValue)}</span>
                <span className="col-start-2 text-right font-mono text-[7px] text-slate-600 sm:col-start-auto">{timeAgo(transaction.timestamp)}</span>
              </div>
            ))}
            {visibleTransactions.length === 0 && (
              <p className="px-3 py-7 text-center font-mono text-[8px] text-slate-500">
                {transactions.length === 0 ? "NO QUALIFYING PUBLIC TRANSACTIONS AVAILABLE." : "NO TRANSACTIONS MATCH THIS SIZE FILTER."}
              </p>
            )}
          </div>
          <p className="border-t border-[#1F1F1F] px-3 py-2 font-mono text-[7px] leading-relaxed text-slate-600">
            SOURCE: {source}. USD values use aggregated outputs and BTC/USD spot. Exchange-flow labels only match the small configured public-address set; untagged transactions remain WHALE TRANSFER.
          </p>
        </section>
      </div>
    </section>
  );
}

function SummaryCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="min-w-0 border border-[#1F1F1F] bg-[#050505] px-3 py-3">
      <p className="font-mono text-[7px] tracking-[0.13em] text-slate-500">{label}</p>
      <p className="mt-2 truncate font-mono text-[15px] tabular-nums text-slate-100">{value}</p>
      <p className="mt-1 truncate font-mono text-[7px] text-slate-600">{detail}</p>
    </article>
  );
}
