"use client";

import { useEffect, useMemo, useState } from "react";
import { getEconomicCalendar } from "@/services/clientFeeds";
import type { EconomicCalendarEvent } from "@/types/intelligence";

function countdownLabel(timestamp: number, now: number) {
  const remainingHours = Math.max(0, Math.floor((timestamp - now) / 3_600_000));
  const days = Math.floor(remainingHours / 24);
  const hours = remainingHours % 24;
  return `${days}D ${hours}H`;
}

function catalystLabel(title: string) {
  return title
    .replace(/^U\.?S\.?\s+/i, "US ")
    .replace(/\s+(y\/y|m\/m|q\/q)$/i, "")
    .trim()
    .toUpperCase();
}

export default function MacroCatalystStrip() {
  const [events, setEvents] = useState<EconomicCalendarEvent[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<string>();

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const data = await getEconomicCalendar(request.signal);
        if (!active) return;
        setEvents(data.events);
        setNotice(data.notice);
      } catch (error) {
        if (!active || request.signal.aborted) return;
        setNotice(error instanceof Error ? error.message : "Economic catalyst data unavailable.");
      }
    };
    void refresh();
    const refreshTimer = window.setInterval(() => void refresh(), 5 * 60_000);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
      window.clearInterval(clockTimer);
      controller?.abort();
    };
  }, []);

  const nextCatalysts = useMemo(
    () => events
      .filter((event) =>
        event.country === "USD" &&
        event.impact === "HIGH IMPACT" &&
        event.timestamp > now,
      )
      .sort((left, right) => left.timestamp - right.timestamp)
      .slice(0, 3),
    [events, now],
  );

  return (
    <div className="flex min-w-0 items-center justify-between gap-2 overflow-x-auto border border-[#1F1F1F] bg-[#050505] px-3 py-2 font-mono text-[8px] tracking-[0.06em]">
      <span className="shrink-0 text-slate-600">NEXT CATALYSTS</span>
      {nextCatalysts.length > 0
        ? nextCatalysts.map((event) => (
            <span key={event.id} title={new Date(event.timestamp).toISOString()} className="shrink-0 text-amber-200/90">
              {catalystLabel(event.title)} IN {countdownLabel(event.timestamp, now)}
            </span>
          ))
        : (
          <span className="shrink-0 text-slate-500">
            {notice ? "LIVE CALENDAR UNAVAILABLE" : "NO UPCOMING HIGH-IMPACT USD RELEASES"}
          </span>
        )}
    </div>
  );
}
