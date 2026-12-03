"use client";

import { ArrowDownRight, ArrowUpRight, RefreshCw, X } from "lucide-react";
import type { MarketQuote } from "@/types/intelligence";

type Props = {
  quotes: MarketQuote[];
  source: string;
  live: boolean;
  notice?: string;
  onClose: () => void;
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

export default function MarketsPanel({
  quotes,
  source,
  live,
  notice,
  onClose,
}: Props) {
  return (
    <aside className="hud-panel absolute bottom-[50px] right-3 top-[62px] z-20 flex w-[min(400px,calc(100vw-24px))] flex-col md:bottom-[52px] md:right-5 md:top-[68px] md:w-[390px]">
      <div className="flex items-start justify-between border-b border-slate-800/80 px-3 py-2.5">
        <div>
          <div className="font-mono text-[8px] tracking-[0.16em] text-sky-400">
            CROSS-ASSET MONITOR // LIVE
          </div>
          <h2 className="mt-1.5 text-[16px] font-medium text-slate-100">
            Markets & Commodities
          </h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Close market panel"
          className="grid h-7 w-7 place-items-center border border-slate-700 text-slate-400 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>

      <div className="flex items-center justify-between border-b border-slate-800/70 px-4 py-2 font-mono text-[8px] text-slate-500">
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

      <div className="custom-scrollbar flex-1 overflow-y-auto">
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-slate-800/70 px-4 py-2 font-mono text-[7px] tracking-[0.12em] text-slate-600">
          <span>INSTRUMENT</span>
          <span>INTRADAY</span>
          <span className="text-right">LAST / DAY</span>
        </div>
        {quotes.map((quote) => {
          const positive = (quote.change ?? 0) >= 0;
          return (
            <div
              key={quote.symbol}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-slate-800/50 px-3 py-2.5"
            >
              <div>
                <div className="font-mono text-[10px] font-medium text-slate-200">
                  {quote.name}
                </div>
                <div className="mt-1 font-mono text-[8px] text-slate-600">
                  {quote.symbol}
                </div>
              </div>
              <Sparkline values={quote.history} positive={positive} />
              <div className="text-right">
                <div className="font-mono text-[11px] tabular-nums text-slate-100">
                  {quote.price.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <div
                  className={`mt-1 flex items-center justify-end gap-0.5 font-mono text-[8px] ${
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
        {quotes.length === 0 && (
          <div className="px-4 py-10 text-center font-mono text-[9px] text-slate-500">
            {live
              ? "NO LIVE QUOTES RETURNED"
              : "LIVE QUOTE SOURCE UNAVAILABLE"}
          </div>
        )}
      </div>

      <div className="border-t border-slate-800/80 px-4 py-3 font-mono text-[8px] leading-relaxed text-slate-600">
        Provider timestamps are shown in UTC. Vendor quotes may be delayed and
        are not executable prices.
      </div>
    </aside>
  );
}
