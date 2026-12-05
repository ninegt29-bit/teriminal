"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Globe2,
  LoaderCircle,
  Search,
} from "lucide-react";
import type { TerminalMode } from "@/types/intelligence";

export type DashboardTab =
  | "GLOBE RADAR"
  | "MARKETS & MACRO"
  | "MARITIME INTEL"
  | "WHALE TRACKER"
  | "NEWS TERMINAL";

const tabs: DashboardTab[] = [
  "GLOBE RADAR",
  "MARKETS & MACRO",
  "MARITIME INTEL",
  "WHALE TRACKER",
  "NEWS TERMINAL",
];

type Props = {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  airTrafficEnabled: boolean;
  onSelectMode: (mode: TerminalMode) => void;
  onSearch: (query: string) => Promise<void>;
};

export default function HeaderBar({
  activeTab,
  onSelectTab,
  airTrafficEnabled,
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
    <header className="hud-panel absolute inset-x-0 top-0 z-30 flex flex-col rounded-sm border-x-0 border-t-0 bg-black">
      <div className="flex h-12 min-w-0 items-center gap-2 px-2 md:gap-3 md:px-4">
        <div className="grid h-7 w-7 shrink-0 place-items-center border border-sky-400/40 bg-[#050505] text-sky-300">
          <Globe2 size={16} strokeWidth={1.7} />
        </div>
        <div className="flex shrink-0 items-baseline gap-1.5">
          <span className="font-mono text-[13px] font-bold tracking-[0.16em] text-slate-100">
            AETHER
          </span>
          <span className="text-[8px] tracking-[0.14em] text-slate-500 sm:text-[10px] sm:tracking-[0.22em]">
            TERMINAL
          </span>
        </div>

        <form
          onSubmit={submitSearch}
          className="ml-1 flex h-7 min-w-0 max-w-[360px] flex-1 items-center border border-[#1F1F1F] bg-[#050505] px-2 md:ml-3"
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
            className="w-full min-w-0 bg-transparent font-mono text-[8px] text-slate-200 outline-none placeholder:text-slate-600 sm:text-[9px]"
          />
          {searchError && (
            <span
              role="alert"
              className="absolute left-2 top-10 z-50 border border-rose-400/30 bg-[#050505] px-2 py-1 font-mono text-[9px] text-rose-300"
            >
              {searchError}
            </span>
          )}
        </form>

        <div
          role="group"
          aria-label="Vessel category colors"
          className="hidden shrink-0 grid-cols-2 gap-x-3 gap-y-1 px-2 font-mono text-[8px] tracking-[0.04em] text-slate-300 lg:grid"
        >
          {[
            ["#F97316", "TANKER"],
            ["#38BDF8", "CONTAINER"],
            ["#10B981", "LNG"],
            ["#EAB308", "BULK"],
          ].map(([color, label]) => (
            <span key={label} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {activeTab === "GLOBE RADAR" && (
            <button
              onClick={() => onSelectMode("Air Traffic")}
              className={`hidden h-7 items-center gap-1 border px-1.5 font-mono text-[7px] uppercase tracking-[0.04em] sm:flex ${
                airTrafficEnabled
                  ? "border-sky-400/35 bg-[#050505] text-sky-200"
                  : "border-[#1F1F1F] text-slate-500 hover:text-slate-300"
              }`}
              aria-pressed={airTrafficEnabled}
            >
              AIR TRAFFIC
              <span className={`h-1 w-1 rounded-full ${airTrafficEnabled ? "bg-sky-400" : "bg-slate-700"}`} />
            </button>
          )}
          <div className="flex items-center gap-1 border-l border-[#1F1F1F] pl-1.5 sm:gap-2 sm:pl-2.5">
            <Activity size={11} className="text-slate-500" />
            <span className="font-mono text-[10px] tabular-nums tracking-[0.04em] text-slate-200 sm:text-[11px] sm:tracking-[0.08em]">
              {utc}
            </span>
            <span className="font-mono text-[7px] tracking-[0.08em] text-slate-500 sm:text-[8px] sm:tracking-[0.12em]">
              UTC
            </span>
          </div>
        </div>
      </div>

      <nav className="flex h-8 w-full items-center justify-start gap-1 overflow-x-auto border-t border-[#1F1F1F] px-2 sm:justify-center">
        {tabs.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => onSelectTab(tab)}
              className={`flex h-6 shrink-0 items-center gap-1 border px-1.5 font-mono text-[7px] uppercase tracking-[0.04em] transition sm:px-2 sm:text-[8px] ${
                active
                  ? "border-sky-400/35 bg-[#050505] text-sky-200"
                  : "border-transparent text-slate-500 hover:border-[#1F1F1F] hover:text-slate-300"
              }`}
              aria-pressed={active}
            >
              <span className="whitespace-nowrap">{tab}</span>
              <span className={`h-1 w-1 rounded-full ${active ? "bg-sky-400" : "bg-slate-700"}`} />
            </button>
          );
        })}
      </nav>
    </header>
  );
}
