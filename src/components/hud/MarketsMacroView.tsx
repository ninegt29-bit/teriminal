"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type {
  MarketQuote,
  PredictionMarket,
  WhaleTransaction,
} from "@/types/intelligence";
import { formatPrice, Sparkline } from "@/components/hud/MarketsPanel";

type Props = {
  quotes: MarketQuote[];
  source: string;
  live: boolean;
  notice?: string;
  predictions: PredictionMarket[];
  predictionSource: string;
  predictionNotice?: string;
  whaleTransactions: WhaleTransaction[];
  whaleLive: boolean;
  whaleSource: string;
  whaleNotice?: string;
};

const marketGroups: {
  title: string;
  category: MarketQuote["category"];
  instruments: Array<{ symbol: string; name: string }>;
}[] = [
  {
    title: "ENERGY",
    category: "ENERGY",
    instruments: [
      { symbol: "CL=F", name: "WTI Crude Oil" },
      { symbol: "BZ=F", name: "Brent Crude" },
      { symbol: "NG=F", name: "Natural Gas" },
    ],
  },
  {
    title: "METALS",
    category: "METALS",
    instruments: [
      { symbol: "GC=F", name: "Gold" },
      { symbol: "SI=F", name: "Silver" },
      { symbol: "HG=F", name: "Copper" },
    ],
  },
  {
    title: "US EQUITIES & RATES",
    category: "EQUITIES & RATES",
    instruments: [
      { symbol: "^GSPC", name: "S&P 500" },
      { symbol: "^NDX", name: "Nasdaq 100" },
      { symbol: "^TNX", name: "US 10Y Yield" },
      { symbol: "^VIX", name: "VIX" },
    ],
  },
  {
    title: "FX & CRYPTO",
    category: "FX & DIGITAL ASSETS",
    instruments: [
      { symbol: "DX-Y.NYB", name: "US Dollar Index" },
      { symbol: "IDR=X", name: "USD/IDR" },
      { symbol: "BTC-USD", name: "Bitcoin" },
      { symbol: "ETH-USD", name: "Ethereum" },
    ],
  },
];

function formatVolume(prediction: PredictionMarket) {
  if (prediction.volumeUnit === "UNAVAILABLE") return "VOL OFFLINE";
  if (prediction.volumeUnit === "MANA") {
    return `${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} MANA VOL`;
  }
  if (prediction.volume >= 1_000_000) return `$${(prediction.volume / 1_000_000).toFixed(2)}M VOL`;
  if (prediction.volume >= 1_000) return `$${(prediction.volume / 1_000).toFixed(1)}K VOL`;
  return `$${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} VOL`;
}

export default function MarketsMacroView({
  quotes,
  source,
  live,
  notice,
  predictions,
  predictionSource,
  predictionNotice,
  whaleTransactions,
  whaleLive,
  whaleSource,
  whaleNotice,
}: Props) {
  const polymarketAvailable = predictionSource.includes("POLYMARKET");
  const polymarketPredictions = polymarketAvailable
    ? predictions.filter((prediction) => prediction.volumeUnit !== "CONTRACTS")
    : [];

  return (
    <div className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-20 pt-3 md:top-12 md:px-6">
      <div className="grid grid-cols-12 items-start gap-4">
        <section className="col-span-12 min-w-0 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-[#1F1F1F] pb-3">
            <div>
              <p className="font-mono text-[8px] tracking-[0.16em] text-sky-300">CROSS-ASSET MONITOR</p>
              <h1 className="mt-1 text-[16px] font-medium text-slate-100">ALL MARKETS &amp; COMMODITIES</h1>
            </div>
            <span className={`font-mono text-[8px] ${live ? "text-emerald-300" : "text-amber-300"}`}>
              {live ? `LIVE / ${source}` : quotes.length > 0 ? `PARTIAL / ${source}` : `UNAVAILABLE / ${source}`}
            </span>
          </div>
          {notice && <p className="mb-3 border border-amber-400/20 bg-[#050505] px-3 py-2 font-mono text-[8px] text-amber-200/80">{notice}</p>}

          <div className="space-y-4">
            {marketGroups.map((group) => (
              <section key={group.title} className="overflow-hidden border border-[#1F1F1F]">
                <header className="flex items-center justify-between border-b border-[#1F1F1F] bg-[#050505] px-3 py-2">
                  <h2 className="font-mono text-[9px] font-semibold tracking-[0.14em] text-sky-200">{group.title}</h2>
                  <span className="font-mono text-[7px] text-slate-600">{group.instruments.length} INSTRUMENTS</span>
                </header>
                <div className="grid grid-cols-[minmax(0,1fr)_48px_auto_48px] items-center gap-x-2 border-b border-[#1F1F1F] px-3 py-1.5 font-mono text-[7px] tracking-[0.1em] text-slate-600 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:gap-x-3">
                  <span>ASSET</span><span>INTRADAY</span><span className="text-right">LAST PRICE</span><span className="text-right">24H</span>
                </div>
                {group.instruments.map((instrument) => {
                  const quote = quotes.find((item) => item.symbol === instrument.symbol && item.category === group.category);
                  const positive = (quote?.changePercent ?? 0) >= 0;
                  return (
                    <div key={instrument.symbol} className="grid grid-cols-[minmax(0,1fr)_48px_auto_48px] items-center gap-x-2 border-b border-[#1F1F1F]/70 px-3 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:gap-x-3">
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-medium text-slate-200">{instrument.name}</div>
                        <div className="mt-1 font-mono text-[8px] text-slate-600">{instrument.symbol}</div>
                      </div>
                      <div>
                        <Sparkline values={quote?.history ?? []} positive={positive} compact />
                      </div>
                      <div className="text-right font-mono text-[10px] tabular-nums text-slate-100">
                        {quote ? formatPrice(quote) : "—"}
                      </div>
                      <div className={`min-w-[58px] text-right font-mono text-[9px] tabular-nums ${quote?.changePercent === null || !quote ? "text-slate-600" : positive ? "text-emerald-300" : "text-rose-300"}`}>
                        {!quote || quote.changePercent === null ? "—" : (
                          <span className="inline-flex items-center justify-end">
                            {positive ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                            {positive ? "+" : ""}{quote.changePercent.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>

          <section className="mt-4 border border-[#1F1F1F]">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
              <div>
                <p className="font-mono text-[8px] tracking-[0.14em] text-sky-300">ON-CHAIN MONITOR</p>
                <h2 className="mt-1 text-[12px] font-medium text-slate-100">WHALE &amp; INSTITUTIONAL WALLET TRACKER</h2>
              </div>
              <span className={`font-mono text-[7px] ${whaleLive ? "text-emerald-300" : "text-amber-300"}`}>
                {whaleLive ? `LIVE / ${whaleSource}` : `STALE / ${whaleSource}`}
              </span>
            </header>
            {whaleNotice && <p className="border-b border-amber-400/20 px-3 py-2 font-mono text-[8px] text-amber-200/80">{whaleNotice}</p>}
            <div className="divide-y divide-[#1F1F1F]">
              {whaleTransactions.map((transaction) => {
                const flowTone =
                  transaction.flowType === "COLD STORAGE"
                    ? "border-emerald-400/30 text-emerald-300"
                    : transaction.flowType === "EXCHANGE INFLOW"
                      ? "border-rose-400/30 text-rose-300"
                      : "border-sky-400/25 text-sky-200";
                return (
                  <div key={transaction.hash} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`border px-1.5 py-0.5 font-mono text-[7px] ${flowTone}`}>{transaction.flowType}</span>
                        <span className="font-mono text-[8px] text-slate-500">{transaction.hash}</span>
                      </div>
                      <div className="mt-1.5 font-mono text-[9px] text-slate-300">{transaction.amount}</div>
                    </div>
                    <span className="text-right font-mono text-[10px] tabular-nums text-slate-100">{transaction.usdValue}</span>
                    <span className="col-start-2 text-right font-mono text-[7px] text-slate-600 sm:col-start-auto">{transaction.timestamp}</span>
                  </div>
                );
              })}
              {whaleTransactions.length === 0 && (
                <p className="px-3 py-5 font-mono text-[8px] text-slate-500">
                  {whaleLive ? "NO UNCONFIRMED BTC TRANSACTIONS ABOVE $500K." : "LIVE WHALE DATA UNAVAILABLE."}
                </p>
              )}
            </div>
            <p className="border-t border-[#1F1F1F] px-3 py-2 font-mono text-[7px] leading-relaxed text-slate-600">
              SOURCE: {whaleSource}. Public mempool data cannot reliably identify exchange or cold-storage ownership; transactions are shown as unattributed transfers.
            </p>
          </section>
        </section>

        <aside className="col-span-12 min-w-0 border border-[#1F1F1F] lg:sticky lg:top-0 lg:col-span-4 lg:flex lg:max-h-[calc(100vh-8rem)] lg:flex-col lg:overflow-hidden">
          <header className="border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <p className="font-mono text-[8px] tracking-[0.15em] text-violet-300">POLYMARKET // ACTIVE EVENTS</p>
            <h2 className="mt-1 text-[14px] font-medium text-slate-100">PREDICTION MARKETS</h2>
            <p className="mt-1 font-mono text-[7px] text-slate-600">{predictionSource}</p>
          </header>
          {predictionNotice && <p className="border-b border-amber-400/20 px-3 py-2 font-mono text-[8px] text-amber-200/80">{predictionNotice}</p>}
          <div className="divide-y divide-[#1F1F1F] lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {polymarketPredictions.map((prediction) => {
              const yesPercent = prediction.yes === null ? null : Math.max(0, Math.min(100, prediction.yes * 100));
              return (
                <a key={prediction.id} href={prediction.url} target="_blank" rel="noreferrer" className="block px-3 py-3 transition hover:bg-[#050505]">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] leading-[1.55] text-slate-200">{prediction.question}</p>
                    <span className="shrink-0 font-mono text-[9px] tabular-nums text-emerald-300">{yesPercent === null ? "—" : `YES ${yesPercent.toFixed(0)}%`}</span>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden bg-[#1F1F1F]">
                    {yesPercent !== null && <div className="h-full bg-emerald-400" style={{ width: `${yesPercent}%` }} />}
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[7px] text-slate-500">
                    <span>{prediction.category}</span><span>{formatVolume(prediction)}</span>
                  </div>
                </a>
              );
            })}
            {polymarketPredictions.length === 0 && (
              <p className="px-3 py-6 font-mono text-[8px] leading-relaxed text-slate-500">
                {polymarketAvailable ? "NO ACTIVE POLYMARKET EVENTS RETURNED." : "POLYMARKET LIVE EVENTS UNAVAILABLE."}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
