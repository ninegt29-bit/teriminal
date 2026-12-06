"use client";

import { useMemo, useState } from "react";

type Impact = "HIGH IMPACT" | "MEDIUM";
type Region = "USD" | "ASIA/IDR";
type CalendarFilter = "ALL" | "HIGH IMPACT" | Region;

type CalendarEvent = {
  id: string;
  name: string;
  region: Region;
  impact: Impact;
  schedule: string;
  releaseAt: number | null;
};

type PolicyRate = {
  bank: string;
  region: string;
  rate: string;
  stance: "HOLD" | "CUTTING" | "HAWKISH" | "UNAVAILABLE";
};

const filters: CalendarFilter[] = ["ALL", "HIGH IMPACT", "USD", "ASIA/IDR"];

function nextMonthlyRelease(day: number, hour: number, minute: number, now: number) {
  const current = new Date(now);
  for (let monthOffset = 0; monthOffset < 14; monthOffset += 1) {
    const candidate = Date.UTC(
      current.getUTCFullYear(),
      current.getUTCMonth() + monthOffset,
      day,
      hour,
      minute,
    );
    if (candidate > now) return candidate;
  }
  return null;
}

function nextMonthEndRelease(hour: number, minute: number, now: number) {
  const current = new Date(now);
  for (let monthOffset = 0; monthOffset < 14; monthOffset += 1) {
    const monthStart = Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + monthOffset, 1);
    const candidate = Date.UTC(
      new Date(monthStart).getUTCFullYear(),
      new Date(monthStart).getUTCMonth() + 1,
      0,
      hour,
      minute,
    );
    if (candidate > now) return candidate;
  }
  return null;
}

function nextFirstFriday(now: number) {
  const current = new Date(now);
  for (let monthOffset = 0; monthOffset < 14; monthOffset += 1) {
    const year = current.getUTCFullYear();
    const month = current.getUTCMonth() + monthOffset;
    const first = new Date(Date.UTC(year, month, 1, 13, 30));
    const firstFriday = 1 + ((5 - first.getUTCDay() + 7) % 7);
    const candidate = Date.UTC(year, month, firstFriday, 13, 30);
    if (candidate > now) return candidate;
  }
  return null;
}

function makeEvents(now: number): CalendarEvent[] {
  return [
    {
      id: "us-cpi",
      name: "US CPI Inflation",
      region: "USD",
      impact: "HIGH IMPACT",
      schedule: "Approx. 12th–14th monthly · 13:30 UTC",
      releaseAt: nextMonthlyRelease(13, 13, 30, now),
    },
    {
      id: "us-ppi",
      name: "US PPI",
      region: "USD",
      impact: "MEDIUM",
      schedule: "Approx. mid-month · 13:30 UTC",
      releaseAt: nextMonthlyRelease(15, 13, 30, now),
    },
    {
      id: "fomc",
      name: "FOMC Interest Rate Decision",
      region: "USD",
      impact: "HIGH IMPACT",
      schedule: "By official FOMC meeting calendar",
      releaseAt: null,
    },
    {
      id: "us-nfp",
      name: "US Non-Farm Payrolls",
      region: "USD",
      impact: "HIGH IMPACT",
      schedule: "First Friday monthly · 13:30 UTC",
      releaseAt: nextFirstFriday(now),
    },
    {
      id: "us-gdp",
      name: "US GDP Growth",
      region: "USD",
      impact: "HIGH IMPACT",
      schedule: "Quarterly · official release calendar",
      releaseAt: null,
    },
    {
      id: "bi-rate",
      name: "Bank Indonesia BI-Rate",
      region: "ASIA/IDR",
      impact: "HIGH IMPACT",
      schedule: "Monthly · Bank Indonesia calendar",
      releaseAt: null,
    },
    {
      id: "china-pmi",
      name: "China PMI",
      region: "ASIA/IDR",
      impact: "MEDIUM",
      schedule: "Approx. month-end · 01:30 UTC",
      releaseAt: nextMonthEndRelease(1, 30, now),
    },
  ];
}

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

const policyRates: PolicyRate[] = [
  { bank: "Federal Reserve", region: "UNITED STATES", rate: "—", stance: "UNAVAILABLE" },
  { bank: "European Central Bank", region: "EURO AREA", rate: "—", stance: "UNAVAILABLE" },
  { bank: "Bank of England", region: "UNITED KINGDOM", rate: "—", stance: "UNAVAILABLE" },
  { bank: "Bank of Japan", region: "JAPAN", rate: "—", stance: "UNAVAILABLE" },
  { bank: "People's Bank of China", region: "CHINA", rate: "—", stance: "UNAVAILABLE" },
  { bank: "Bank Indonesia", region: "INDONESIA", rate: "—", stance: "UNAVAILABLE" },
];

export default function EconomicCalendarView() {
  const [filter, setFilter] = useState<CalendarFilter>("ALL");
  const events = useMemo(() => makeEvents(Date.now()), []);
  const visibleEvents = events
    .filter((event) => filter === "ALL" || (filter === "HIGH IMPACT"
      ? event.impact === "HIGH IMPACT"
      : event.region === filter))
    .sort((left, right) => {
      if (left.releaseAt === null) return right.releaseAt === null ? 0 : 1;
      if (right.releaseAt === null) return -1;
      return left.releaseAt - right.releaseAt;
    });

  return (
    <section aria-label="Economic calendar dashboard" className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-8 pt-4 sm:px-5 lg:px-7">
      <div className="grid grid-cols-12 items-start gap-3">
        <section className="col-span-12 min-w-0 border border-[#1F1F1F] lg:col-span-8">
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <div>
              <p className="font-mono text-[8px] tracking-[0.15em] text-sky-300">GLOBAL MACRO // UPCOMING RELEASES</p>
              <h1 className="mt-1 text-[14px] font-medium text-slate-100">GLOBAL MACRO ECONOMIC CALENDAR</h1>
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

          <div className="custom-scrollbar overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-[minmax(160px,1.3fr)_110px_145px_90px_90px] gap-2 border-b border-[#1F1F1F] px-3 py-2 font-mono text-[7px] tracking-[0.08em] text-slate-600">
                <span>RELEASE</span><span>IMPACT</span><span>SCHEDULE / UTC · WIB</span><span className="text-right">PREVIOUS</span><span className="text-right">FORECAST</span>
              </div>
              {visibleEvents.map((event) => (
                <article key={event.id} className="grid grid-cols-[minmax(160px,1.3fr)_110px_145px_90px_90px] items-center gap-2 border-b border-[#1F1F1F]/70 px-3 py-3 last:border-0">
                  <div className="min-w-0">
                    <h2 className="truncate text-[10px] text-slate-200">{event.name}</h2>
                    <span className="mt-1 block font-mono text-[7px] text-slate-600">{event.region}</span>
                  </div>
                  <span className={`w-fit border px-1.5 py-1 font-mono text-[7px] ${
                    event.impact === "HIGH IMPACT"
                      ? "border-rose-400/25 text-rose-300"
                      : "border-amber-400/25 text-amber-200"
                  }`}>
                    {event.impact}
                  </span>
                  <div className="font-mono text-[7px] leading-relaxed text-slate-400">
                    {event.releaseAt === null
                      ? event.schedule
                      : <>{formatTime(event.releaseAt, "UTC")} UTC<br />{formatTime(event.releaseAt, "Asia/Jakarta")} WIB</>}
                  </div>
                  <span className="text-right font-mono text-[9px] tabular-nums text-slate-500">—</span>
                  <span className="text-right font-mono text-[9px] tabular-nums text-slate-500">—</span>
                </article>
              ))}
            </div>
          </div>
          <p className="border-t border-[#1F1F1F] px-3 py-2 font-mono text-[7px] leading-relaxed text-amber-200/70">
            Dates marked approximate are rule-based estimates, not official release notices. Previous/forecast figures and variable meeting dates require a verified live calendar provider and are not fabricated here.
          </p>
        </section>

        <aside className="col-span-12 min-w-0 border border-[#1F1F1F] lg:col-span-4">
          <header className="border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <p className="font-mono text-[8px] tracking-[0.15em] text-violet-300">POLICY WATCH // REFERENCE REQUIRED</p>
            <h2 className="mt-1 text-[13px] font-medium text-slate-100">CENTRAL BANK POLICY RATES</h2>
          </header>
          <div className="divide-y divide-[#1F1F1F]">
            {policyRates.map((item) => (
              <div key={item.bank} className="grid grid-cols-[minmax(0,1fr)_65px] items-center gap-2 px-3 py-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[10px] text-slate-200">{item.bank}</h3>
                  <p className="mt-1 font-mono text-[7px] text-slate-600">{item.region}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px] tabular-nums text-slate-400">{item.rate}</p>
                  <span className="font-mono text-[6px] text-amber-200/70">{item.stance}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="border-t border-[#1F1F1F] px-3 py-2 font-mono text-[7px] leading-relaxed text-amber-200/70">
            Live policy-rate source is not configured. Values and HOLD/CUTTING/HAWKISH states remain unavailable until verified.
          </p>
        </aside>
      </div>
    </section>
  );
}
