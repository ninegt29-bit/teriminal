"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Globe2,
  Layers3,
  LoaderCircle,
  Search,
} from "lucide-react";
import type { TerminalMode } from "@/types/intelligence";

const modes: TerminalMode[] = [
  "Geopolitics",
  "Maritime",
  "Markets",
];

type Props = {
  mode: TerminalMode;
  airTrafficEnabled: boolean;
  liveFeeds: number;
  feedCount: number;
  onSelectMode: (mode: TerminalMode) => void;
  onSearch: (query: string) => Promise<void>;
};

export default function HeaderBar({
  mode,
  airTrafficEnabled,
  liveFeeds,
  feedCount,
  onSelectMode,
  onSearch,
}: Props) {
  const [utc, setUtc] = useState("--:--:--");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const update = () =>
      setUtc(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: "UTC",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date()),
      );
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const submitSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchError("");
    try {
      await onSearch(trimmed);
    } catch (error) {
      setSearchError(
        error instanceof Error ? error.message : "Location search failed.",
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <header className="hud-panel absolute inset-x-0 top-0 z-30 flex h-12 items-center justify-between rounded-sm border-x-0 border-t-0 px-2.5 md:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-7 w-7 shrink-0 place-items-center border border-sky-400/40 bg-sky-400/10 text-sky-300">
          <Globe2 size={16} strokeWidth={1.7} />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[13px] font-bold tracking-[0.16em] text-slate-100">
            AETHER
          </span>
          <span className="hidden text-[10px] tracking-[0.22em] text-slate-500 sm:inline">
            TERMINAL
          </span>
        </div>
        <div className="ml-2 hidden h-5 w-px bg-slate-700 2xl:block" />
        <div className={`hidden items-center gap-2 font-mono text-[8px] tracking-[0.08em] 2xl:flex ${liveFeeds > 0 ? "text-emerald-300" : "text-amber-300"}`}>
          <span className="relative flex h-2 w-2">
            {liveFeeds > 0 && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            )}
            <span className={`relative inline-flex h-2 w-2 rounded-full ${liveFeeds > 0 ? "bg-emerald-400" : "bg-amber-400"}`} />
          </span>
          {liveFeeds > 0
            ? `LIVE FEED ${liveFeeds} / ${feedCount}`
            : "LIVE FEED UNAVAILABLE"}
        </div>
      </div>

      <form
        onSubmit={submitSearch}
        className="absolute left-[38%] hidden h-7 w-[clamp(210px,21vw,290px)] -translate-x-1/2 items-center border border-slate-700/80 bg-[#060A13]/90 px-2 md:flex"
      >
        {searching ? (
          <LoaderCircle size={13} className="mr-2 shrink-0 animate-spin text-sky-400" />
        ) : (
          <Search size={13} className="mr-2 shrink-0 text-slate-500" />
        )}
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSearchError("");
          }}
          aria-label="Search country, strait, or ticker"
          placeholder="Search country, strait, or ticker..."
          className="w-full bg-transparent font-mono text-[9px] text-slate-200 outline-none placeholder:text-slate-600"
        />
        <kbd className="ml-1 shrink-0 border border-slate-700 px-1 font-mono text-[8px] text-slate-500">
          ↵
        </kbd>
        {searchError && (
          <span
            role="alert"
            className="absolute left-0 top-8 z-50 border border-rose-400/30 bg-[#0A0F1C] px-2 py-1 font-mono text-[9px] text-rose-300"
          >
            {searchError}
          </span>
        )}
      </form>

      <nav className="absolute left-[67%] hidden -translate-x-1/2 items-center gap-0.5 xl:flex">
        {modes.map((layer) => {
          const active = mode === layer;
          return (
            <button
              key={layer}
              onClick={() => onSelectMode(layer)}
              className={`flex h-7 items-center gap-1 border px-1.5 font-mono text-[8px] uppercase tracking-[0.04em] transition 2xl:px-2 ${
                active
                  ? "border-sky-400/35 bg-sky-400/[0.09] text-sky-200"
                  : "border-transparent text-slate-500 hover:border-slate-700 hover:text-slate-300"
              }`}
              aria-pressed={active}
            >
              <Layers3 size={10} />
              {layer === "Maritime"
                ? "MARITIME CHOKEPOINTS"
                : layer === "Geopolitics"
                  ? "GEOPOLITICS"
                  : "MARKETS"}
              <span className={`h-1 w-1 rounded-full ${active ? "bg-sky-400" : "bg-slate-700"}`} />
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 md:gap-4">
        <button
          onClick={() => onSelectMode("Air Traffic")}
          className={`flex h-7 items-center gap-1 border px-1.5 font-mono text-[8px] uppercase tracking-[0.04em] ${
            airTrafficEnabled
              ? "border-sky-400/35 bg-sky-400/[0.09] text-sky-200"
              : "border-slate-700/80 text-slate-500 hover:text-slate-300"
          }`}
          aria-pressed={airTrafficEnabled}
        >
          AIR TRAFFIC
          <span
            className={`h-1 w-1 rounded-full ${
              airTrafficEnabled ? "bg-sky-400" : "bg-slate-700"
            }`}
          />
        </button>
        <form onSubmit={submitSearch} className="flex h-7 w-[min(34vw,200px)] items-center border border-slate-700/80 bg-[#060A13]/90 px-2 md:hidden">
          <Search size={12} className="mr-1.5 shrink-0 text-slate-500" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search country, strait, or ticker"
            placeholder="Search location..."
            className="w-full bg-transparent font-mono text-[8px] text-slate-200 outline-none placeholder:text-slate-600"
          />
        </form>
        <div className="flex items-center gap-2 border-l border-slate-800 pl-2.5 md:pl-4">
          <Activity size={12} className="text-slate-500" />
          <span className="font-mono text-[11px] tabular-nums tracking-[0.08em] text-slate-200">
            {utc}
          </span>
          <span className="font-mono text-[8px] tracking-[0.12em] text-slate-500">
            UTC
          </span>
        </div>
      </div>
    </header>
  );
}
