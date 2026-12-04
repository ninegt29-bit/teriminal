"use client";

import { useEffect, useState } from "react";

type Catalyst = { label: string; date: Date };

function firstFridayAt1330Utc(year: number, month: number) {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const day = 1 + ((5 - firstDay.getUTCDay() + 7) % 7);
  return new Date(Date.UTC(year, month, day, 13, 30));
}

function nextNfp(now: Date) {
  let date = firstFridayAt1330Utc(now.getUTCFullYear(), now.getUTCMonth());
  if (date <= now) {
    date = firstFridayAt1330Utc(now.getUTCFullYear(), now.getUTCMonth() + 1);
  }
  return date;
}

function nextCpi(now: Date) {
  const makeDate = (year: number, month: number) => {
    let date = new Date(Date.UTC(year, month, 13, 13, 30));
    if (date.getUTCDay() === 6) {
      date = new Date(Date.UTC(year, month, 12, 13, 30));
    }
    if (date.getUTCDay() === 0) {
      date = new Date(Date.UTC(year, month, 14, 13, 30));
    }
    return date;
  };
  let date = makeDate(now.getUTCFullYear(), now.getUTCMonth());
  if (date <= now) date = makeDate(now.getUTCFullYear(), now.getUTCMonth() + 1);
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
  const remainingHours = Math.max(
    0,
    Math.floor((target.getTime() - now.getTime()) / 3_600_000),
  );
  return `${Math.floor(remainingHours / 24)}D ${remainingHours % 24}H`;
}

function upcomingCatalysts(now: Date): Catalyst[] {
  return [
    { label: "US NFP", date: nextNfp(now) },
    { label: "US CPI", date: nextCpi(now) },
    { label: "EIA OIL", date: nextEia(now) },
  ];
}

export default function MacroCatalystStrip() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex min-w-0 items-center justify-between gap-2 overflow-x-auto border border-[#1F1F1F] bg-[#050505] px-3 py-2 font-mono text-[8px] tracking-[0.06em]">
      <span className="shrink-0 text-slate-600">NEXT CATALYSTS</span>
      {upcomingCatalysts(now).map((catalyst) => (
        <span key={catalyst.label} className="shrink-0 text-amber-200/90">
          {catalyst.label} IN {countdownLabel(catalyst.date, now)}
        </span>
      ))}
    </div>
  );
}
