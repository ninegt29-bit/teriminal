"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Globe2,
  LoaderCircle,
  Search,
} from "lucide-react";
import type { MarketQuote, TerminalMode } from "@/types/intelligence";

export type DashboardTab =
  | "GLOBE RADAR"
  | "MARKETS & MACRO"
  | "MARITIME INTEL"
  | "WHALE TRACKER"
  | "NEWS TERMINAL"
  | "ECONOMIC CALENDAR"
  | "CRYPTO DERIVATIVES"
  | "QUANT LAB"
  | "QUANTUM READINESS";

const tabs: DashboardTab[] = [
  "GLOBE RADAR",
  "MARKETS & MACRO",
  "MARITIME INTEL",
  "WHALE TRACKER",
  "NEWS TERMINAL",
  "ECONOMIC CALENDAR",
  "CRYPTO DERIVATIVES",
  "QUANT LAB",
  "QUANTUM READINESS",
];

type Props = {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  airTrafficEnabled: boolean;
  quotes: MarketQuote[];
  onSelectMode: (mode: TerminalMode) => void;
  onSearch: (query: string) => Promise<void>;
  onOpenGuide: () => void;
};

function isSessionOpen(
  date: Date,
  timeZone: string,
  openHour: number,
  openMinute: number,
  closeHour: number,
  closeMinute: number,
) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const weekday = parts.find((part) => part.type === "weekday")?.value;
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  if (!["Mon", "Tue", "Wed", "Thu", "Fri"].includes(weekday ?? "")) return false;
  const localMinutes = hour * 60 + minute;
  return localMinutes >= openHour * 60 + openMinute &&
    localMinutes < closeHour * 60 + closeMinute;
}

export default function HeaderBar({
  activeTab,
  onSelectTab,
  airTrafficEnabled,
  quotes,
  onSelectMode,
  onSearch,
  onOpenGuide,
}: Props) {
  const [utc, setUtc] = useState("--:--:--");
  const [now, setNow] = useState<Date | null>(null);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const update = () => {
      const current = new Date();
      setNow(current);
      setUtc(new Intl.DateTimeFormat("en-GB", {
          timeZone: "UTC",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(current));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const vixChange = quotes.find((quote) => quote.symbol === "^VIX")?.changePercent;
  const goldChange = quotes.find((quote) => quote.symbol === "GC=F")?.changePercent;
  const bitcoinChange = quotes.find((quote) => quote.symbol === "BTC-USD")?.changePercent;
  const riskOffSignals = [vixChange, goldChange].filter(
    (change) => change !== null && change !== undefined && change > 0,
  ).length;
  const riskOnSignals = [vixChange, goldChange, bitcoinChange].filter(
    (change, index) =>
      change !== null &&
      change !== undefined &&
      (index === 2 ? change > 0 : change < 0),
  ).length;
  const riskOn = riskOnSignals > riskOffSignals;
  const sessions = [
    { name: "TOKYO", timeZone: "Asia/Tokyo", openHour: 9, openMinute: 0, closeHour: 15, closeMinute: 0 },
    { name: "LONDON", timeZone: "Europe/London", openHour: 8, openMinute: 0, closeHour: 16, closeMinute: 30 },
    { name: "NEW YORK", timeZone: "America/New_York", openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  ];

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
          className="hidden shrink-0 grid-cols-2 gap-x-3 gap-y-1 px-2 font-mono text-[8px] tracking-[0.04em] text-slate-300 xl:grid"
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
          <div className="hidden items-center gap-1.5 xl:flex" aria-label="Global market sessions">
            {sessions.map((session) => {
              const open = now
                ? isSessionOpen(
                    now,
                    session.timeZone,
                    session.openHour,
                    session.openMinute,
                    session.closeHour,
                    session.closeMinute,
                  )
                : false;
              return (
                <span
                  key={session.name}
                  title={`${session.name} local trading hours: ${open ? "open" : "closed"}`}
                  className={`flex items-center gap-1 border px-1.5 py-1 font-mono text-[7px] ${
                    open
                      ? "border-emerald-400/20 text-emerald-300"
                      : "border-[#1F1F1F] text-slate-600"
                  }`}
                >
                  <span className={`h-1 w-1 rounded-full ${open ? "bg-emerald-400" : "bg-slate-700"}`} />
                  {session.name}
                </span>
              );
            })}
          </div>
          <span
            title="Estimate from available daily VIX, Gold, and Bitcoin changes; defaults to risk-off until risk-on signals dominate"
            className={`hidden border px-1.5 py-1 font-mono text-[7px] tracking-[0.04em] md:inline-flex ${
              riskOn
                ? "border-emerald-400/25 text-emerald-300"
                : "border-rose-400/25 text-rose-300"
            }`}
          >
            REGIME: RISK-{riskOn ? "ON" : "OFF"}
          </span>
          <button
            type="button"
            onClick={onOpenGuide}
            className="flex h-7 shrink-0 items-center gap-1 border border-[#1F1F1F] px-1.5 font-mono text-[7px] text-slate-400 transition hover:border-sky-400/30 hover:text-sky-200 sm:px-2"
            aria-label="Open Guide Book"
          >
            <BookOpen size={10} />
            GUIDE BOOK
          </button>
        </div>
      </div>

      <nav className="header-tabs flex h-8 w-full items-center justify-start gap-1 overflow-x-auto border-t border-[#1F1F1F] px-2">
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
