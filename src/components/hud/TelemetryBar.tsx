"use client";

import { Compass, Globe2 } from "lucide-react";
import type { MarketQuote } from "@/types/intelligence";

type Props = {
  latitude: number | null;
  longitude: number | null;
  quotes: MarketQuote[];
};

function formatCoordinate(value: number | null, kind: "lat" | "lon") {
  if (value === null) return "--.----°";
  const absolute = Math.abs(value).toFixed(4);
  const direction = kind === "lat"
    ? value >= 0
      ? "N"
      : "S"
    : value >= 0
      ? "E"
      : "W";
  return `${absolute}° ${direction}`;
}

export default function TelemetryBar({ latitude, longitude, quotes }: Props) {
  return (
    <footer className="hud-panel absolute inset-x-0 bottom-0 z-30 flex h-9 items-center justify-between gap-3 border-x-0 border-b-0 px-3 md:px-5">
      <div className="flex items-center gap-4 md:gap-6">
        <div className="flex items-center gap-1.5 font-mono text-[8px] tracking-[0.09em] text-slate-500">
          <Compass size={11} className="text-sky-400" />
          <span className="hidden sm:inline">CURSOR</span>
          <span className="tabular-nums text-slate-300">{formatCoordinate(latitude, "lat")}</span>
          <span className="text-slate-700">/</span>
          <span className="tabular-nums text-slate-300">{formatCoordinate(longitude, "lon")}</span>
        </div>
        <div className="hidden items-center gap-1.5 font-mono text-[8px] tracking-[0.09em] text-slate-500 sm:flex">
          <Globe2 size={11} className="text-slate-500" />
          PROJECTION <span className="text-slate-300">3D GLOBE</span>
        </div>
      </div>
      <div className="custom-scrollbar flex min-w-0 items-center gap-4 overflow-x-auto whitespace-nowrap">
        {quotes.map((quote) => (
          <div
            key={quote.symbol}
            className="flex shrink-0 items-center gap-1.5 font-mono text-[8px]"
          >
            <span className="text-slate-500">{quote.name}</span>
            <span className="tabular-nums text-slate-200">
              {quote.price.toLocaleString("en-US", {
                maximumFractionDigits: quote.price < 10 ? 3 : 2,
              })}
            </span>
            <span
              className={`tabular-nums ${
                quote.changePercent === null
                  ? "text-slate-600"
                  : quote.changePercent >= 0
                    ? "text-emerald-300"
                    : "text-rose-300"
              }`}
            >
              {quote.changePercent === null
                ? "N/A"
                : `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%`}
            </span>
          </div>
        ))}
        {quotes.length === 0 && (
          <span className="font-mono text-[8px] text-amber-300/80">
            LIVE MARKET DATA UNAVAILABLE
          </span>
        )}
        <span className="hidden font-mono text-[8px] tracking-[0.1em] text-slate-600 lg:inline">
          AETHER // 01
        </span>
      </div>
    </footer>
  );
}
