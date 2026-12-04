"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Crosshair, Radio, RefreshCw } from "lucide-react";
import type {
  NewsFeedCategory,
  NewsItem,
  PredictionMarket,
} from "@/types/intelligence";

type Props = {
  items: NewsItem[];
  selectedId: string | null;
  onSelect: (item: NewsItem) => void;
  predictions: PredictionMarket[];
  source: string;
  degraded: boolean;
  predictionSource: string;
  predictionDegraded: boolean;
  onRefreshNews: () => void;
  onCategoryChange: (category: NewsFilter) => void;
  refreshingNews: boolean;
};

type NewsFilter = "ALL" | NewsFeedCategory;
const newsFilters: NewsFilter[] = [
  "ALL",
  "GEOPOLITICS",
  "CENTRAL BANKS",
  "CPI & INFLATION",
  "GDP & LABOR",
  "OIL & ENERGY",
  "GOLD & METALS",
  "EQUITIES",
  "FX & CURRENCIES",
  "CRYPTO",
  "MARITIME",
];

type Catalyst = { label: string; date: Date };

function firstFridayAt1330Utc(year: number, month: number) {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const day = 1 + ((5 - firstDay.getUTCDay() + 7) % 7);
  return new Date(Date.UTC(year, month, day, 13, 30));
}

function nextNfp(now: Date) {
  let date = firstFridayAt1330Utc(now.getUTCFullYear(), now.getUTCMonth());
  if (date <= now) date = firstFridayAt1330Utc(now.getUTCFullYear(), now.getUTCMonth() + 1);
  return date;
}

function nextCpi(now: Date) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const makeDate = (targetYear: number, targetMonth: number) => {
    let date = new Date(Date.UTC(targetYear, targetMonth, 13, 13, 30));
    if (date.getUTCDay() === 6) date = new Date(Date.UTC(targetYear, targetMonth, 12, 13, 30));
    if (date.getUTCDay() === 0) date = new Date(Date.UTC(targetYear, targetMonth, 14, 13, 30));
    return date;
  };
  let date = makeDate(year, month);
  if (date <= now) date = makeDate(year, month + 1);
  return date;
}

function nextEia(now: Date) {
  const date = new Date(now);
  const daysUntilWednesday = (3 - date.getUTCDay() + 7) % 7;
  date.setUTCDate(date.getUTCDate() + daysUntilWednesday);
  date.setUTCHours(15, 30, 0, 0);
  if (date <= now) date.setUTCDate(date.getUTCDate() + 7);
  return date;
}

function countdownLabel(target: Date, now: Date) {
  const remainingHours = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 3_600_000));
  const days = Math.floor(remainingHours / 24);
  const hours = remainingHours % 24;
  return `${days}D ${hours}H`;
}

function upcomingCatalysts(now: Date): Catalyst[] {
  return [
    { label: "US NFP", date: nextNfp(now) },
    { label: "US CPI", date: nextCpi(now) },
    { label: "EIA OIL", date: nextEia(now) },
  ];
}

function formatPredictionVolume(prediction: PredictionMarket) {
  if (prediction.volumeUnit === "CONTRACTS") {
    return `${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} CT`;
  }
  if (prediction.volumeUnit === "MANA") {
    return `${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} MANA`;
  }
  if (prediction.volumeUnit === "UNAVAILABLE") return "VOL OFFLINE";
  if (prediction.volume >= 1_000_000) {
    return `$${(prediction.volume / 1_000_000).toFixed(2)}M`;
  }
  if (prediction.volume >= 1_000) {
    return `$${(prediction.volume / 1_000).toFixed(1)}K`;
  }
  return `$${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

const predictionCategoryTone: Record<PredictionMarket["category"], string> = {
  GEOPOLITICS: "border-amber-400/25 bg-amber-400/[0.06] text-amber-300",
  MACRO: "border-sky-400/25 bg-sky-400/[0.06] text-sky-300",
  MARKETS: "border-violet-400/25 bg-violet-400/[0.06] text-violet-300",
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
  onRefreshNews,
  onCategoryChange,
  refreshingNews,
}: Props) {
  const [view, setView] = useState<"signals" | "predictions">("signals");
  const [newsFilter, setNewsFilter] = useState<NewsFilter>("ALL");
  const [highImpactOnly, setHighImpactOnly] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const activeSource = view === "signals" ? source : predictionSource;
  const activeDegraded = view === "signals" ? degraded : predictionDegraded;
  const visibleItems = items.filter((item) => {
    if (newsFilter === "ALL") return true;
    return item.feedCategory === newsFilter;
  }).filter((item) => {
    if (!highImpactOnly) return true;
    const extremeSentiment = item.sentiment !== "NEUTRAL" &&
      /\b(surge|plunge|crash|collapse|record|historic|shock|soar|crisis|emergency)\b/i.test(item.headline);
    return extremeSentiment ||
      (item.relatedCount ?? 0) >= 2 ||
      /\b(crisis|breaking|attack|invasion|war|default|emergency|explosion|assassination|ceasefire)\b/i.test(item.headline);
  });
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
        <div className="flex items-center gap-1.5">
          <div className={`flex items-center gap-1 font-mono text-[8px] ${activeDegraded ? "text-amber-300" : "text-emerald-300"}`}>
            <Radio size={11} />
            {activeDegraded ? "LIVE UNAVAILABLE" : "● LIVE FEED"}
          </div>
          <button
            type="button"
            onClick={onRefreshNews}
            disabled={refreshingNews}
            aria-label="Refresh live news feed"
            title="Fetch the latest news now"
            className="grid h-5 w-5 place-items-center border border-slate-700/80 text-slate-400 transition hover:border-sky-400/60 hover:text-sky-300 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              size={11}
              className={refreshingNews ? "animate-spin" : ""}
            />
          </button>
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

      <div className="flex items-center border-b border-slate-800/80 px-2.5 pt-1.5">
        {(["signals", "predictions"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setView(tab)}
            className={`shrink-0 whitespace-nowrap border-b px-1.5 pb-2 font-mono text-[8px] tracking-[0.08em] ${
              view === tab
                ? "border-sky-400 text-sky-300"
                : "border-transparent text-slate-600 hover:text-slate-300"
            }`}
          >
            {tab === "signals" ? "SIGNALS" : "PREDICTION MARKETS"}
          </button>
        ))}
        {view === "signals" && (
          <label className="ml-auto flex min-w-0 items-center gap-1 pb-1.5 font-mono text-[7px] text-slate-500">
            FILTER:
            <select
              aria-label="Filter news category"
              value={newsFilter}
              onChange={(event) => {
                const category = event.target.value as NewsFilter;
                setNewsFilter(category);
                onCategoryChange(category);
              }}
              className="max-w-[108px] border border-slate-700/80 bg-[#080D17] px-1 py-1 font-mono text-[7px] text-slate-300 outline-none focus:border-sky-400/60"
            >
              {newsFilters.map((filter) => (
                <option key={filter} value={filter}>{filter}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {view === "signals" && (
        <>
          <div className="border-b border-slate-800/80 px-2 py-1.5">
            <button
              type="button"
              aria-pressed={highImpactOnly}
              onClick={() => setHighImpactOnly((active) => !active)}
              className={`border px-2 py-1 font-mono text-[7px] tracking-[0.1em] transition ${
                highImpactOnly
                  ? "border-amber-400/70 bg-rose-500/15 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.2)]"
                  : "border-slate-700/70 text-slate-500 hover:border-amber-400/40 hover:text-amber-200"
              }`}
            >
              HIGH IMPACT ONLY {highImpactOnly ? "●" : ""}
            </button>
          </div>
          <div className="flex items-center justify-between gap-1 overflow-x-auto border-b border-slate-800/80 bg-black/10 px-2 py-1.5 font-mono text-[7px] tracking-[0.04em]">
            {upcomingCatalysts(now).map((catalyst) => (
              <span key={catalyst.label} className="shrink-0 text-amber-200/80">
                {catalyst.label} IN {countdownLabel(catalyst.date, now)}
              </span>
            ))}
          </div>
        </>
      )}

      <div className="custom-scrollbar overflow-y-auto">
        {view === "signals"
          ? visibleItems.map((item, index) => {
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
                      {item.feedCategory ?? item.classification ?? item.category}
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
                  {(Boolean(item.impactAssets?.length) || (item.relatedCount ?? 0) > 0) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {item.impactAssets?.map((asset) => (
                        <span key={asset} className="border border-sky-400/20 px-1 py-0.5 font-mono text-[6px] text-sky-200/90">
                          {asset}
                        </span>
                      ))}
                      {(item.relatedCount ?? 0) > 0 && (
                        <span className="border border-amber-400/20 px-1 py-0.5 font-mono text-[6px] text-amber-200/90">
                          +{item.relatedCount} sumber terkait
                        </span>
                      )}
                    </div>
                  )}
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
                className="block border-b border-slate-800/60 px-2.5 py-2.5 transition hover:bg-white/[0.025]"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className={`border px-1.5 py-0.5 font-mono text-[7px] tracking-[0.1em] ${predictionCategoryTone[prediction.category]}`}>
                    {prediction.category}
                  </span>
                  <span className="font-mono text-[7px] tabular-nums text-slate-500">
                    {prediction.volumeUnit === "CONTRACTS" ? "KALSHI" : "LIVE MARKET"}
                  </span>
                </div>
                <p className="text-[11px] font-medium leading-[1.5] text-slate-200">
                  {prediction.question}
                </p>
                {prediction.yes !== null && prediction.no !== null ? (
                  <>
                    <div className="mt-2 flex h-1 overflow-hidden bg-slate-800">
                      <span
                        className="bg-emerald-400"
                        style={{ width: `${Math.max(0, Math.min(100, prediction.yes * 100))}%` }}
                      />
                      <span
                        className="bg-rose-400/80"
                        style={{ width: `${Math.max(0, Math.min(100, prediction.no * 100))}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[8px] tabular-nums">
                      <span className="text-emerald-300">YES {(prediction.yes * 100).toFixed(0)}%</span>
                      <span className="text-rose-300">NO {(prediction.no * 100).toFixed(0)}%</span>
                      <span className="text-slate-400">
                        {prediction.volumeUnit === "USD" || !prediction.volumeUnit
                          ? `$VOL ${formatPredictionVolume(prediction)}`
                          : `VOL ${formatPredictionVolume(prediction)}`}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="mt-2 flex items-center justify-between font-mono text-[8px] text-slate-500">
                    <span>LIVE PROBABILITY OFFLINE</span>
                    <span>{formatPredictionVolume(prediction)}</span>
                  </div>
                )}
              </a>
            ))}
        {view === "signals" && visibleItems.length === 0 && (
          <div className="px-3 py-6 text-center font-mono text-[9px] text-slate-500">
            {items.length > 0
              ? "NO SIGNALS MATCH THIS FILTER"
              : degraded
                ? "NO LIVE STORIES AVAILABLE"
                : "NO LIVE STORIES RETURNED"}
          </div>
        )}
        {view === "predictions" && predictions.length === 0 && (
          <div className="px-3 py-6 text-center font-mono text-[9px] text-slate-500">
            {predictionDegraded
              ? "PREDICTION MARKETS UNAVAILABLE"
              : "NO ACTIVE MATCHING MARKETS"}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-3 py-2 font-mono text-[8px] tracking-[0.08em] text-slate-600">
        <span>
          {view === "signals"
            ? `${visibleItems.length} SIGNALS`
            : `${predictions.length} ${predictionDegraded ? "WATCH ITEMS" : "MARKETS"}`}
        </span>
        <span title={activeSource} className="max-w-[155px] truncate text-right">
          {activeDegraded ? "LIVE SOURCE UNAVAILABLE" : activeSource}
        </span>
      </div>
    </aside>
  );
}
