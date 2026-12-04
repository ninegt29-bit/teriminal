"use client";

import { ArrowDownRight, ArrowUpRight, RefreshCw, X } from "lucide-react";
import type { MarketQuote, PredictionMarket } from "@/types/intelligence";

type Props = {
  quotes: MarketQuote[];
  source: string;
  live: boolean;
  notice?: string;
  onClose: () => void;
  layout?: "drawer" | "dashboard";
  predictions?: PredictionMarket[];
  predictionSource?: string;
};

function Sparkline({ values, positive }: { values: number[]; positive: boolean }) {
  if (values.length < 2) {
    return <div className="h-7 w-16 border-b border-dashed border-slate-700" />;
  }
  const low = Math.min(...values);
  const range = Math.max(...values) - low || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 24 - ((value - low) / range) * 20;
      return `${x},${y}`;
    })
    .join(" ");
  const stroke = positive ? "#34d399" : "#fb7185";
  return (
    <svg viewBox="0 0 100 28" className="h-7 w-[72px]" aria-hidden="true">
      <polyline
        fill="none"
        points={points}
        stroke={stroke}
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const marketCategories: MarketQuote["category"][] = [
  "ENERGY",
  "METALS",
  "EQUITIES & RATES",
  "FX & DIGITAL ASSETS",
];

function formatPrice(quote: MarketQuote) {
  const value = quote.price.toLocaleString("en-US", {
    minimumFractionDigits: quote.currency === "IDR" ? 0 : 2,
    maximumFractionDigits: quote.currency === "IDR" ? 0 : 2,
  });
  if (quote.currency === "USD") return `$${value}`;
  if (quote.currency === "%") return `${value}%`;
  return `${value} ${quote.currency}`;
}

export default function MarketsPanel({
  quotes,
  source,
  live,
  notice,
  onClose,
  layout = "drawer",
  predictions = [],
  predictionSource = "PREDICTION MARKETS",
}: Props) {
  return (
    <aside className={layout === "dashboard"
      ? "flex min-h-0 min-w-0 flex-col border border-[#1F1F1F] bg-black"
      : "hud-panel absolute bottom-[50px] right-3 top-[62px] z-20 flex w-[min(400px,calc(100vw-24px))] flex-col md:bottom-[52px] md:right-5 md:top-[68px] md:w-[390px]"}>
      <div className="flex items-start justify-between border-b border-[#1F1F1F] px-3 py-2.5">
        <div>
          <div className="font-mono text-[8px] tracking-[0.16em] text-sky-400">
            CROSS-ASSET MONITOR // LIVE
          </div>
          <h2 className="mt-1.5 text-[16px] font-medium text-slate-100">
            {layout === "dashboard" ? "MARKETS & MACRO" : "Markets & Commodities"}
          </h2>
        </div>
        {layout === "drawer" && <button
          onClick={onClose}
          aria-label="Close market panel"
          className="grid h-7 w-7 place-items-center border border-slate-700 text-slate-400 hover:text-white"
        >
          <X size={14} />
        </button>}
      </div>

      <div className="flex items-center justify-between border-b border-[#1F1F1F] px-4 py-2 font-mono text-[8px] text-slate-500">
        <span className={live ? "text-emerald-300" : quotes.length > 0 ? "text-amber-300" : "text-rose-300"}>
          {live
            ? `● LIVE FEED / ${source}`
            : quotes.length > 0
              ? `● LIVE PARTIAL / ${source}`
              : "LIVE QUOTE SOURCE UNAVAILABLE"}
        </span>
        <span className="flex items-center gap-1">
          <RefreshCw size={9} />
          5 MIN REFRESH
        </span>
      </div>
      {notice && (
        <div className="border-b border-amber-400/20 bg-amber-400/[0.04] px-4 py-2 font-mono text-[8px] leading-relaxed text-amber-200/80">
          {notice}
        </div>
      )}

      {layout === "dashboard" && (
        <section className="grid min-h-0 grid-cols-1 border-b border-[#1F1F1F] md:grid-cols-3">
          {(["POLYMARKET", "KALSHI"] as const).map((provider) => {
            const providerPredictions = predictions
              .filter((prediction) => provider === "KALSHI"
                ? prediction.volumeUnit === "CONTRACTS"
                : prediction.volumeUnit !== "CONTRACTS")
              .slice(0, 6);
            return (
          <div key={provider} className="border-b border-[#1F1F1F] p-3 md:border-b-0 md:border-r">
            <div className="mb-2 flex items-center justify-between font-mono text-[8px] tracking-[0.12em] text-slate-500">
              <span>{provider}</span><span>{predictionSource}</span>
            </div>
            <div className="custom-scrollbar max-h-44 space-y-1 overflow-y-auto">
              {providerPredictions.map((prediction) => (
                <a key={prediction.id} href={prediction.url} target="_blank" rel="noreferrer" className="block border-b border-[#1F1F1F] py-2 text-[9px] text-slate-300 hover:text-white">
                  <span>{prediction.question}</span>
                  <span className="mt-1 block font-mono text-[8px] text-emerald-300">
                    {prediction.yes === null ? "PROBABILITY OFFLINE" : `YES ${(prediction.yes * 100).toFixed(0)}%`}
                  </span>
                </a>
              ))}
              {providerPredictions.length === 0 && <p className="py-2 font-mono text-[8px] text-slate-600">NO {provider} MARKETS AVAILABLE</p>}
            </div>
          </div>
            );
          })}
          <div className="p-3">
            <div className="mb-2 font-mono text-[8px] tracking-[0.12em] text-slate-500">CROSS-ASSET SNAPSHOT</div>
            <div className="grid grid-cols-2 gap-2">
              {quotes.slice(0, 8).map((quote) => (
                <div key={quote.symbol} className="border border-[#1F1F1F] bg-[#050505] p-2">
                  <div className="truncate font-mono text-[8px] text-slate-500">{quote.symbol}</div>
                  <div className="mt-1 font-mono text-[11px] text-slate-100">{formatPrice(quote)}</div>
                  <div className={`mt-1 font-mono text-[8px] ${(quote.changePercent ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                    {quote.changePercent === null ? "NO LIVE DELTA" : `${quote.changePercent > 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {marketCategories.map((category) => {
          const categoryQuotes = quotes.filter(
            (quote) => quote.category === category,
          );
          return (
            <section key={category} className="border-b border-[#1F1F1F]">
              <div className="sticky top-0 z-[1] flex items-center justify-between border-b border-[#1F1F1F] bg-[#050505]/95 px-3 py-2 backdrop-blur">
                <h3 className="font-mono text-[8px] font-semibold tracking-[0.15em] text-sky-300">
                  {category}
                </h3>
                <span className="font-mono text-[7px] tabular-nums text-slate-600">
                  {String(categoryQuotes.length).padStart(2, "0")} INSTRUMENTS
                </span>
              </div>
              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-[#1F1F1F] px-3 py-1.5 font-mono text-[7px] tracking-[0.12em] text-slate-600">
                <span>INSTRUMENT</span>
                <span>INTRADAY</span>
                <span className="text-right">LAST / DAY</span>
              </div>
              {categoryQuotes.map((quote) => {
                const positive = (quote.change ?? 0) >= 0;
                return (
                  <div
                    key={quote.symbol}
                    className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-[#1F1F1F] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-[10px] font-medium text-slate-200">
                        {quote.name}
                      </div>
                      <div className="mt-1 font-mono text-[8px] text-slate-600">
                        {quote.symbol}
                        <span className="text-slate-700"> / </span>
                        {quote.source}
                      </div>
                    </div>
                    <Sparkline values={quote.history} positive={positive} />
                    <div className="text-right">
                      <div className="font-mono text-[11px] tabular-nums text-slate-100">
                        {formatPrice(quote)}
                      </div>
                      <div
                        className={`mt-1 flex items-center justify-end gap-0.5 font-mono text-[8px] tabular-nums ${
                          quote.changePercent === null
                            ? "text-slate-500"
                            : positive
                              ? "text-emerald-300"
                              : "text-rose-300"
                        }`}
                      >
                        {quote.changePercent === null ? (
                          "NO LIVE DELTA"
                        ) : positive ? (
                          <>
                            <ArrowUpRight size={10} />
                            +{quote.changePercent.toFixed(2)}%
                          </>
                        ) : (
                          <>
                            <ArrowDownRight size={10} />
                            {quote.changePercent.toFixed(2)}%
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {categoryQuotes.length === 0 && (
                <div className="px-3 py-2 font-mono text-[8px] text-slate-600">
                  NO LIVE QUOTES IN THIS CATEGORY
                </div>
              )}
            </section>
          );
        })}
        {quotes.length === 0 && (
          <div className="px-4 py-10 text-center font-mono text-[9px] text-slate-500">
            {live
              ? "NO LIVE QUOTES RETURNED"
              : "LIVE QUOTE SOURCE UNAVAILABLE"}
          </div>
        )}
      </div>

      <div className="border-t border-[#1F1F1F] px-4 py-3 font-mono text-[8px] leading-relaxed text-slate-600">
        Provider timestamps are shown in UTC. Vendor quotes may be delayed and
        are not executable prices.
      </div>
    </aside>
  );
}
