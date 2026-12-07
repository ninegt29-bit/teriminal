"use client";

import { Anchor, Radio, X } from "lucide-react";
import type { Chokepoint, NewsItem } from "@/types/intelligence";

type Props = {
  chokepoints: Chokepoint[];
  selected: Chokepoint;
  vesselCount: number;
  live: boolean;
  notice: string;
  news: NewsItem[];
  newsLive: boolean;
  newsNotice?: string;
  regionalAisCount: number;
  regionalAisLive: boolean;
  regionalAisNotice?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  layout?: "drawer" | "dashboard";
};

const vesselCategories = [
  ["Crude Oil Tankers", "crudeTankers", "text-orange-400"],
  ["Container Cargo", "containerCargo", "text-sky-300"],
  ["LNG Carriers", "lngCarriers", "text-emerald-400"],
  ["Bulk", "bulk", "text-yellow-300"],
] as const;

const corridorOptions = [
  ["malacca", "MALACCA"],
  ["hormuz", "HORMUZ"],
  ["suez", "SUEZ"],
  ["bab-el-mandeb", "BAB EL-MANDEB"],
  ["panama", "PANAMA"],
] as const;

export default function MaritimeDrawer({
  chokepoints,
  selected,
  vesselCount,
  live,
  notice,
  news,
  newsLive,
  newsNotice,
  regionalAisCount,
  regionalAisLive,
  regionalAisNotice,
  onSelect,
  onClose,
  layout = "drawer",
}: Props) {
  const adverseHeadlineCount = news.filter(
    (item) => item.sentiment === "NEGATIVE",
  ).length;
  const hasHeadlineSignal = newsLive && news.length > 0;
  const headlineSignal = !hasHeadlineSignal
    ? "UNASSESSED"
    : adverseHeadlineCount >= 3
      ? "HIGH HEADLINE SIGNAL"
      : adverseHeadlineCount > 0
        ? "ELEVATED HEADLINE SIGNAL"
        : "NO ADVERSE HEADLINES";
  const headlineSignalTone = !hasHeadlineSignal
    ? "text-slate-400 border-slate-500/30 bg-[#050505]"
    : adverseHeadlineCount >= 3
      ? "text-rose-300 border-rose-400/30 bg-[#050505]"
      : adverseHeadlineCount > 0
        ? "text-amber-300 border-amber-400/30 bg-[#050505]"
        : "text-emerald-300 border-emerald-400/25 bg-[#050505]";
  return (
    <aside className={layout === "dashboard"
      ? "flex min-h-0 min-w-0 flex-col border border-[#1F1F1F] bg-black"
      : "hud-panel absolute bottom-[50px] right-3 top-[84px] z-20 flex w-[min(390px,calc(100vw-24px))] flex-col md:bottom-[52px] md:right-5 md:w-[370px]"}>
      <div className="flex items-start justify-between border-b border-[#1F1F1F] px-3 py-2.5">
        <div>
          <div className="flex items-center gap-1.5 font-mono text-[8px] tracking-[0.15em] text-amber-300">
            <Anchor size={11} />
            MARITIME CHOKEPOINT TELEMETRY
          </div>
          <h2 className="mt-1.5 text-[17px] font-medium text-slate-100">
            {selected.name}
          </h2>
          <div className="mt-1 font-mono text-[8px] tracking-[0.1em] text-slate-500">
            {selected.region}
          </div>
        </div>
        {layout === "drawer" && <button
          onClick={onClose}
          aria-label="Close maritime panel"
          className="grid h-7 w-7 place-items-center border border-[#1F1F1F] text-slate-400 hover:text-white"
        >
          <X size={14} />
        </button>}
      </div>

      <nav aria-label="Select maritime chokepoint" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#1F1F1F] px-2.5 py-2">
        {corridorOptions.map(([id, label]) => {
          const available = chokepoints.some((point) => point.id === id);
          const active = selected.id === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              disabled={!available}
              aria-pressed={active}
              className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[7px] tracking-[0.04em] transition ${
                active
                  ? "border-sky-400/40 bg-sky-400/10 text-sky-200"
                  : "border-[#1F1F1F] text-slate-500 hover:border-slate-600 hover:text-slate-300"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      <div className="custom-scrollbar flex-1 overflow-y-auto pb-24">
        <div className="border-b border-[#1F1F1F] px-2.5 py-2.5">
          <div className="flex items-center justify-between font-mono text-[8px] tracking-[0.12em]">
            <span className="text-slate-500">CHOKEPOINT FLOW</span>
            <span className={`flex items-center gap-1 ${selected.trafficMode === "AIS OBSERVED" ? "text-emerald-300" : "text-amber-300"}`}>
              <Radio size={10} />
              {selected.trafficMode === "AIS OBSERVED"
                ? "LIVE AIS OBSERVED"
                : "MODELED BASELINE"}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-[30px] tabular-nums text-slate-100">
              {selected.vessels24h === null
                ? "—"
                : selected.vessels24h.toLocaleString()}
            </span>
            <span className="font-mono text-[9px] tracking-[0.1em] text-slate-500">
              {selected.trafficMode === "AIS OBSERVED"
                ? "OBSERVED / 24H"
                : "EST. PASSAGES / DAY"}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border border-[#1F1F1F] bg-[#050505] px-2.5 py-1.5">
            <span className="font-mono text-[8px] tracking-[0.1em] text-slate-500">
              HEADLINE RISK SIGNAL
            </span>
            <span className={`border px-2 py-1 font-mono text-[7px] ${headlineSignalTone}`}>
              {selected.threat === "UNASSESSED"
                ? headlineSignal
                : selected.threat}
            </span>
          </div>
          <p className="mt-1 font-mono text-[7px] text-slate-600">
            {hasHeadlineSignal
              ? `${adverseHeadlineCount} negative headline(s); sentiment heuristic only, not a security assessment.`
              : `Provider risk status: ${selected.threat}; no headline signal available.`}
          </p>
        </div>

        <section className="border-b border-[#1F1F1F] px-2.5 py-2.5">
          <div className="mb-2 font-mono text-[8px] tracking-[0.14em] text-slate-500">
            VESSEL MIX // {selected.trafficMode}
          </div>
          <div className="space-y-2">
            {vesselCategories.map(([label, key, tone]) => {
              const count = selected.breakdown[key];
              const percent =
                count !== null &&
                selected.vessels24h !== null &&
                selected.vessels24h > 0
                  ? Math.round((count / selected.vessels24h) * 100)
                  : null;
              return (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between font-mono text-[9px]">
                    <span className={tone}>{label}</span>
                    <span className="tabular-nums text-slate-300">
                      {count === null
                        ? "—"
                        : `${count.toLocaleString()}${percent === null ? "" : ` / ${percent}%`}`}
                    </span>
                  </div>
                  <div className="h-1 bg-[#1F1F1F]">
                    {percent !== null && (
                      <div
                        className={`h-full ${key === "crudeTankers" ? "bg-orange-500" : key === "containerCargo" ? "bg-sky-400" : key === "lngCarriers" ? "bg-emerald-500" : "bg-yellow-400"}`}
                        style={{ width: `${percent}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-px border-b border-[#1F1F1F] bg-[#1F1F1F]">
          <div className="bg-[#050505] px-2.5 py-2">
            <div className="font-mono text-[7px] tracking-[0.12em] text-slate-600">
              CORRIDOR ROLE
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-slate-200">
              {selected.tradeShare ?? "Strategic transit route"}
            </div>
          </div>
          <div className="bg-[#050505] px-2.5 py-2">
            <div className="font-mono text-[7px] tracking-[0.12em] text-slate-600">
              THROUGHPUT
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-slate-200">
              {selected.tradeVolume ?? "Passage flow"}
            </div>
          </div>
        </section>

        <section className="border-b border-[#1F1F1F] px-2.5 py-2.5">
          <div className="mb-2 flex items-center justify-between font-mono text-[8px] tracking-[0.14em] text-slate-500">
            <span>MARITIME INTELLIGENCE</span>
            <span className={newsLive ? "text-emerald-300" : "text-amber-300"}>
              {newsLive ? "● LIVE RSS" : "RSS FEED UNAVAILABLE"}
            </span>
          </div>
          {newsNotice && (
            <p className="mb-2 text-[8px] leading-relaxed text-amber-200/70">
              {newsNotice}
            </p>
          )}
          {news.map((item) => (
            <a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="block border-b border-[#1F1F1F] py-2 last:border-0"
            >
              <span className="block text-[10px] leading-relaxed text-slate-300 hover:text-white">
                {item.headline}
              </span>
              <span className="mt-1 block font-mono text-[7px] text-slate-600">
                {item.publishedAt} {"//"} {item.source}
              </span>
            </a>
          ))}
          {news.length === 0 && !newsNotice && (
            <p className="font-mono text-[8px] text-slate-600">
              NO LIVE MARITIME STORIES RETURNED
            </p>
          )}
        </section>

      </div>

      <div className="border-t border-[#1F1F1F] px-3 py-2">
        <div className="font-mono text-[8px] text-slate-500">
          {live ? "LIVE AIS TARGETS" : "MODELED TRAFFIC TARGETS"}{" "}
          <span className="text-slate-700">{"//"}</span> {vesselCount} IN GEOFENCE
        </div>
        <div className={`mt-1 font-mono text-[7px] ${regionalAisLive ? "text-emerald-300" : "text-slate-600"}`}>
          DIGITRAFFIC / FINNISH WATERS{" "}
          <span className="text-slate-700">{"//"}</span> {regionalAisCount} {regionalAisLive ? "LIVE" : "UNAVAILABLE"}
        </div>
        {regionalAisNotice && (
          <p className="mt-1 text-[7px] leading-relaxed text-slate-600">{regionalAisNotice}</p>
        )}
        <p className="mt-1.5 text-[8px] leading-relaxed text-amber-200/70">
          {live
            ? notice
            : "BASELINE CORRIDOR TELEMETRY // UNCTAD & EIA DAILY MODEL"}
          {" "}{selected.sourceNote}
        </p>
        {!live && (
          <p className="mt-1 font-mono text-[7px] text-slate-600">
            MODELED MARKERS / NOT LIVE POSITIONS. BASELINE DAILY FLOW IS AN ESTIMATE.
          </p>
        )}
        <div className="mt-1 font-mono text-[7px] text-slate-700">
          SOURCE: {selected.source}
        </div>
      </div>
    </aside>
  );
}
