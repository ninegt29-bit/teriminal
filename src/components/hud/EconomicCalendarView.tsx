"use client";

import { useEffect, useMemo, useState } from "react";
import { getEconomicCalendar } from "@/services/clientFeeds";
import { referenceCentralBankRates } from "@/services/economicCalendar";
import type {
  CentralBankRate,
  EconomicCalendarEvent,
  EconomicCalendarResponse,
} from "@/types/intelligence";

type CalendarFilter = "ALL" | "HIGH IMPACT" | "USD" | "ASIA/IDR";

const filters: CalendarFilter[] = ["ALL", "HIGH IMPACT", "USD", "ASIA/IDR"];
const initialData: EconomicCalendarResponse = {
  events: [],
  rates: referenceCentralBankRates,
  source: "FOREXFACTORY / YAHOO FINANCE",
  live: false,
  updatedAt: "",
};

function formatTime(timestamp: number, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp));
}

function eventRegion(event: EconomicCalendarEvent): "USD" | "ASIA/IDR" | "OTHER" {
  if (event.country === "USD") return "USD";
  if (["JPY", "CNY", "AUD"].includes(event.country)) return "ASIA/IDR";
  return "OTHER";
}

function policyStance(rate: CentralBankRate): string {
  if (rate.ratePercent === null) return "UNAVAILABLE";
  if (rate.kind === "TREASURY YIELD") return "MARKET YIELD";
  return rate.series === "REFERENCE SNAPSHOT" ? "REFERENCE SNAPSHOT" : "POLICY RATE";
}

function formatRate(rate: number | null) {
  return rate === null ? "—" : `${rate.toFixed(2)}%`;
}

export default function EconomicCalendarView() {
  const [filter, setFilter] = useState<CalendarFilter>("ALL");
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const response = await getEconomicCalendar(request.signal);
        if (active) setData(response);
      } catch (error) {
        if (!active || request.signal.aborted) return;
        setData((current) => ({
          ...current,
          live: false,
          notice: error instanceof Error ? error.message : "Economic calendar is unavailable.",
        }));
      } finally {
        if (active && controller === request) setLoading(false);
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5 * 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, []);

  const visibleEvents = useMemo(() => data.events
    .filter((event) => {
      if (filter === "ALL") return true;
      if (filter === "HIGH IMPACT") return event.impact === "HIGH IMPACT";
      return eventRegion(event) === filter;
    })
    .sort((left, right) => left.timestamp - right.timestamp), [data.events, filter]);

  return (
    <section aria-label="Economic calendar dashboard" className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-8 pt-4 sm:px-5 lg:px-7">
      <div className="grid grid-cols-12 items-start gap-3">
        <section className="col-span-12 min-w-0 border border-[#1F1F1F] lg:col-span-8">
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <div>
              <p className="font-mono text-[8px] tracking-[0.15em] text-sky-300">GLOBAL MACRO // LIVE RELEASES</p>
              <h1 className="mt-1 text-[14px] font-medium text-slate-100">GLOBAL MACRO ECONOMIC CALENDAR</h1>
              <p className={`mt-1 font-mono text-[7px] ${data.live ? "text-emerald-300" : "text-amber-300"}`}>
                {loading
                  ? "CONNECTING..."
                  : data.live
                    ? "LIVE // FOREXFACTORY & YAHOO FINANCE"
                    : data.events.length > 0 || data.rates.length > 0
                      ? "PARTIAL LIVE DATA"
                      : "LIVE DATA UNAVAILABLE"}
              </p>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter economic calendar">
              {filters.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={filter === item}
                  onClick={() => setFilter(item)}
                  className={`border px-2 py-1 font-mono text-[7px] ${
                    filter === item
                      ? "border-sky-400/30 bg-sky-400/5 text-sky-200"
                      : "border-[#1F1F1F] text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </header>

          {data.notice && (
            <p className="border-b border-amber-400/20 px-3 py-2 font-mono text-[8px] leading-relaxed text-amber-200/80">
              {data.notice}
            </p>
          )}

          <div className="custom-scrollbar overflow-x-auto">
            <div className="min-w-[850px]">
              <div className="grid grid-cols-[minmax(170px,1.3fr)_100px_140px_90px_90px_90px] gap-2 border-b border-[#1F1F1F] px-3 py-2 font-mono text-[7px] tracking-[0.08em] text-slate-600">
                <span>RELEASE</span><span>IMPACT</span><span>SCHEDULE / UTC · WIB</span><span className="text-right">PREVIOUS</span><span className="text-right">FORECAST</span><span className="text-right">ACTUAL</span>
              </div>
              {visibleEvents.map((event) => (
                <article key={event.id} className="grid grid-cols-[minmax(170px,1.3fr)_100px_140px_90px_90px_90px] items-center gap-2 border-b border-[#1F1F1F]/70 px-3 py-3 last:border-0">
                  <div className="min-w-0">
                    <h2 className="truncate text-[10px] text-slate-200">{event.title}</h2>
                    <span className="mt-1 block font-mono text-[7px] text-slate-600">{event.country}</span>
                  </div>
                  <span className={`w-fit border px-1.5 py-1 font-mono text-[7px] ${
                    event.impact === "HIGH IMPACT"
                      ? "border-rose-400/25 text-rose-300"
                      : event.impact === "MEDIUM"
                        ? "border-amber-400/25 text-amber-200"
                        : "border-[#1F1F1F] text-slate-500"
                  }`}>
                    {event.impact}
                  </span>
                  <div className="font-mono text-[7px] leading-relaxed text-slate-400">
                    {formatTime(event.timestamp, "UTC")} UTC<br />
                    {formatTime(event.timestamp, "Asia/Jakarta")} WIB
                  </div>
                  <span className="text-right font-mono text-[9px] tabular-nums text-slate-400">{event.previous ?? "—"}</span>
                  <span className="text-right font-mono text-[9px] tabular-nums text-slate-400">{event.forecast ?? "—"}</span>
                  <span className={`text-right font-mono text-[9px] tabular-nums ${event.actual ? "text-sky-200" : "text-slate-600"}`}>{event.actual ?? "—"}</span>
                </article>
              ))}
              {visibleEvents.length === 0 && (
                <p className="px-3 py-8 text-center font-mono text-[8px] text-slate-500">
                  {loading ? "LOADING RELEASES..." : "NO MATCHING EVENTS IN THIS WEEK'S PUBLIC FEED."}
                </p>
              )}
            </div>
          </div>
          <p className="border-t border-[#1F1F1F] px-3 py-2 font-mono text-[7px] leading-relaxed text-slate-600">
            SOURCE: {data.source}{data.updatedAt ? ` // UPDATED ${formatTime(Date.parse(data.updatedAt), "UTC")} UTC` : ""}. Times are rendered from provider timestamps.
          </p>
        </section>

        <aside className="col-span-12 min-w-0 border border-[#1F1F1F] lg:col-span-4">
          <header className="border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <p className="font-mono text-[8px] tracking-[0.15em] text-violet-300">
              {data.live ? "LIVE" : data.rates.length > 0 ? "REFERENCE / PARTIAL" : "OFFLINE"}
              {" // "}
              YAHOO FINANCE &amp; POLICY REFERENCE
            </p>
            <h2 className="mt-1 text-[13px] font-medium text-slate-100">CENTRAL BANK &amp; RATE SERIES</h2>
          </header>
          <div className="divide-y divide-[#1F1F1F]">
            {data.rates.map((item) => (
              <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_75px] items-center gap-2 px-3 py-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[10px] text-slate-200">{item.institution}</h3>
                  <p className="mt-1 truncate font-mono text-[7px] text-slate-600">
                    {item.region} · {item.series}{item.observationDate ? ` · ${item.observationDate}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-mono text-[10px] tabular-nums ${item.ratePercent === null ? "text-slate-500" : "text-emerald-300"}`}>
                    {item.displayRate ?? formatRate(item.ratePercent)}
                  </p>
                  <span className="font-mono text-[6px] text-slate-500">{policyStance(item)}</span>
                </div>
              </div>
            ))}
            {data.rates.length === 0 && (
              <p className="px-3 py-6 font-mono text-[8px] text-slate-500">CENTRAL BANK RATE REFERENCE UNAVAILABLE.</p>
            )}
          </div>
          <p className="border-t border-[#1F1F1F] px-3 py-2 font-mono text-[7px] leading-relaxed text-slate-600">
            Yield series use Yahoo Finance chart observations. Policy-rate values are the explicitly labeled supplied reference snapshot and should be verified before use.
          </p>
        </aside>
      </div>
    </section>
  );
}
