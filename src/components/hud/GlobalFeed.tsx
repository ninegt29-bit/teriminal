"use client";

import { useState } from "react";
import { ChevronRight, Crosshair, Radio } from "lucide-react";
import type { NewsItem, PredictionMarket } from "@/types/intelligence";

type Props = {
  items: NewsItem[];
  selectedId: string | null;
  onSelect: (item: NewsItem) => void;
  predictions: PredictionMarket[];
  source: string;
  degraded: boolean;
  predictionSource: string;
  predictionDegraded: boolean;
};

export default function GlobalFeed({
  items,
  selectedId,
  onSelect,
  predictions,
  source,
  degraded,
  predictionSource,
  predictionDegraded,
}: Props) {
  const [view, setView] = useState<"signals" | "predictions">("signals");
  const activeSource = view === "signals" ? source : predictionSource;
  const activeDegraded = view === "signals" ? degraded : predictionDegraded;
  const headlineText = items.map((item) => item.headline).join(" ");
  const threatHeuristic = items.length === 0
    ? "AWAITING"
    : /attack|missile|warfare|military strike|invasion/i.test(headlineText)
      ? "HIGH"
      : /tariff|sanction|tension|shipping|crude|energy|risk|conflict/i.test(headlineText)
        ? "ELEVATED"
        : "BASELINE";

  return (
    <aside className="hud-panel absolute left-3 top-[62px] z-20 flex max-h-[calc(100vh-118px)] w-[min(360px,calc(100vw-24px))] flex-col md:left-5 md:top-[68px] md:w-[346px]">
      <div className="flex items-start justify-between border-b border-slate-800/80 px-2.5 pb-2 pt-2.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
            <h1 className="text-[11px] font-semibold tracking-[0.15em] text-slate-200">
              GLOBAL INTELLIGENCE
            </h1>
          </div>
          <p className="mt-1.5 pl-3.5 font-mono text-[8px] tracking-[0.12em] text-slate-500">
            OPEN-SOURCE SIGNALS <span className="text-slate-700">/</span> LIVE
            MONITOR
          </p>
        </div>
        <div className={`flex items-center gap-1 font-mono text-[8px] ${activeDegraded ? "text-amber-300" : "text-emerald-300"}`}>
          <Radio size={11} />
          {activeDegraded ? "LIVE UNAVAILABLE" : "● LIVE FEED"}
        </div>
      </div>

      <section className="border-b border-slate-800/80 bg-white/[0.012] px-2.5 py-2">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[7px] tracking-[0.12em] text-slate-500">
          <span>GLOBAL TELEMETRY PULSE</span>
          <span className="text-slate-700">HEADLINE HEURISTIC</span>
        </div>
        <div className="grid grid-cols-3 gap-2 font-mono">
          <div>
            <div className="text-[7px] text-slate-600">ACTIVE CORRIDORS</div>
            <div className="mt-0.5 text-[9px] tabular-nums text-slate-200">07</div>
          </div>
          <div>
            <div className="text-[7px] text-slate-600">THREAT INDEX</div>
            <div className={`mt-0.5 text-[9px] ${threatHeuristic === "HIGH" ? "text-rose-300" : threatHeuristic === "ELEVATED" ? "text-amber-300" : "text-slate-300"}`}>
              {threatHeuristic}
            </div>
          </div>
          <div>
            <div className="text-[7px] text-slate-600">GLOBAL FEED</div>
            <div className={`mt-0.5 text-[9px] ${degraded ? "text-amber-300" : "text-emerald-300"}`}>
              {degraded ? "DEGRADED" : "LIVE"}
            </div>
          </div>
        </div>
      </section>

      <div className="flex border-b border-slate-800/80 px-2.5 pt-1.5">
        {(["signals", "predictions"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setView(tab)}
            className={`border-b px-2.5 pb-2 font-mono text-[8px] tracking-[0.12em] ${
              view === tab
                ? "border-sky-400 text-sky-300"
                : "border-transparent text-slate-600 hover:text-slate-300"
            }`}
          >
            {tab === "signals" ? "SIGNALS" : "PREDICTIONS"}
          </button>
        ))}
        <span className="ml-auto self-center font-mono text-[7px] text-slate-600">
          {activeSource}
        </span>
      </div>

      <div className="custom-scrollbar overflow-y-auto">
        {view === "signals"
          ? items.map((item, index) => {
              const selected = selectedId === item.id;
              const sentimentTone =
                item.sentiment === "NEGATIVE"
                  ? "text-rose-300"
                  : item.sentiment === "POSITIVE"
                    ? "text-emerald-300"
                    : "text-slate-500";
              return (
                <button
                  key={item.id}
                  onClick={() => onSelect(item)}
                  className={`group block w-full border-b border-slate-800/60 px-2.5 py-2 text-left transition ${
                    selected
                      ? "bg-sky-400/[0.075] shadow-[inset_2px_0_0_#38bdf8]"
                      : "hover:bg-white/[0.025]"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-mono text-[8px] tracking-[0.12em] text-slate-500">
                      <span className={`h-1 w-1 rounded-full ${index === 0 ? "bg-amber-400" : "bg-sky-500"}`} />
                      {item.classification ?? item.category}
                      <span className="text-slate-700">/</span>
                      {item.publishedAt}
                    </span>
                    <span className={`font-mono text-[7px] ${sentimentTone}`}>
                      {item.sentiment ?? "NEUTRAL"}
                    </span>
                  </div>
                  <p className="text-[12px] font-medium leading-[1.55] text-slate-200 group-hover:text-white">
                    {item.headline}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="flex items-center gap-1 font-mono text-[8px] tracking-[0.1em] text-sky-300/80">
                      <Crosshair size={10} />
                      {item.iso2 || "GLOBAL"} <span className="text-slate-600">/</span> {item.countryName}
                    </span>
                    {selected && (
                      <span className="flex items-center gap-0.5 font-mono text-[8px] text-sky-300">
                        BRIEF OPEN <ChevronRight size={10} />
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          : predictions.map((prediction) => (
              <a
                key={prediction.id}
                href={prediction.url}
                target="_blank"
                rel="noreferrer"
                className="block border-b border-slate-800/60 px-2.5 py-2 hover:bg-white/[0.025]"
              >
                <p className="text-[11px] leading-[1.55] text-slate-200">
                  {prediction.question}
                </p>
                <div className="mt-2 flex items-center justify-between font-mono text-[8px]">
                  <span className="text-emerald-300">
                    {prediction.yes === null
                      ? "YES —"
                      : `YES ${(prediction.yes * 100).toFixed(0)}%`}
                  </span>
                  <span className="text-rose-300">
                    {prediction.no === null
                      ? "NO —"
                      : `NO ${(prediction.no * 100).toFixed(0)}%`}
                  </span>
                  <span className="text-slate-500">
                    {prediction.volumeUnit === "MANA"
                      ? `VOL ${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} MANA`
                      : prediction.volumeUnit === "CONTRACTS"
                        ? `VOL ${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} CT`
                        : prediction.volumeUnit === "UNAVAILABLE"
                          ? "LIVE QUOTE OFFLINE"
                          : `VOL $${(prediction.volume / 1_000_000).toFixed(2)}M`}
                  </span>
                </div>
              </a>
            ))}
        {view === "signals" && items.length === 0 && (
          <div className="px-3 py-6 text-center font-mono text-[9px] text-slate-500">
            {degraded
              ? "NO LIVE STORIES AVAILABLE"
              : "NO LIVE STORIES RETURNED"}
          </div>
        )}
        {view === "predictions" && predictions.length === 0 && (
          <div className="px-3 py-6 text-center font-mono text-[9px] text-slate-500">
            {predictionDegraded
              ? "PREDICTION PROVIDERS UNAVAILABLE"
              : "NO ACTIVE MATCHING MARKETS"}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-3 py-2 font-mono text-[8px] tracking-[0.08em] text-slate-600">
        <span>
          {view === "signals"
            ? `${items.length} SIGNALS`
            : `${predictions.length} ${predictionDegraded ? "WATCH ITEMS" : "MARKETS"}`}
        </span>
        <span>{activeDegraded ? "LIVE SOURCE UNAVAILABLE" : "UTC // GLOBAL"}</span>
      </div>
    </aside>
  );
}
