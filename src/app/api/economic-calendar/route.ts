import { NextResponse } from "next/server";
import type {
  CentralBankRate,
  EconomicCalendarEvent,
  EconomicCalendarResponse,
} from "@/types/intelligence";
import { referenceCentralBankRates } from "@/services/economicCalendar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const currencies = new Set(["USD", "EUR", "GBP", "JPY", "CNY", "AUD"]);
const yahooSeries = [
  { id: "us-13w", institution: "US 13-Week T-Bill", region: "UNITED STATES", symbol: "^IRX", divisor: 1 },
  { id: "us-10y", institution: "US 10-Year Treasury Yield", region: "UNITED STATES", symbol: "^TNX", divisor: 10 },
  { id: "us-30y", institution: "US 30-Year Treasury Yield", region: "UNITED STATES", symbol: "^TYX", divisor: 10 },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function fetchProvider(url: string, userAgent?: string) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: url.endsWith(".csv") ? "text/csv,text/plain" : "application/json",
      ...(userAgent ? { "User-Agent": userAgent } : {}),
    },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`Provider returned HTTP ${response.status}.`);
  }
  return response;
}

function parseForexFactoryEvent(value: unknown): EconomicCalendarEvent | null {
  if (!isRecord(value)) return null;
  const title = typeof value.title === "string" ? value.title.trim() : "";
  const country = typeof value.country === "string" ? value.country.trim().toUpperCase() : "";
  const rawDate = typeof value.date === "string" ? value.date : "";
  const timestamp = Date.parse(rawDate);
  const rawImpact = typeof value.impact === "string" ? value.impact.toLowerCase() : "";
  if (!title || !currencies.has(country) || !Number.isFinite(timestamp)) return null;
  if (!["high", "medium", "low"].includes(rawImpact)) return null;

  const getValue = (field: string) =>
    typeof value[field] === "string" || typeof value[field] === "number"
      ? String(value[field])
      : null;

  return {
    id: `${country}-${timestamp}-${title}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
    title,
    country,
    impact: rawImpact === "high" ? "HIGH IMPACT" : rawImpact === "medium" ? "MEDIUM" : "LOW",
    date: new Date(timestamp).toISOString(),
    timestamp,
    previous: getValue("previous"),
    forecast: getValue("forecast"),
    actual: getValue("actual"),
  };
}

async function loadForexFactoryEvents(): Promise<EconomicCalendarEvent[]> {
  const response = await fetchProvider(
    "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
    "Mozilla/5.0",
  );
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error("Forex Factory calendar response was invalid.");
  }
  const now = new Date();
  const weekStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - now.getUTCDay(),
  );
  const weekLimit = weekStart + 7 * 24 * 60 * 60 * 1000;
  return payload
    .map(parseForexFactoryEvent)
    .filter((event): event is EconomicCalendarEvent =>
      event !== null && event.timestamp >= weekStart && event.timestamp < weekLimit,
    )
    .sort((left, right) => left.timestamp - right.timestamp);
}

async function loadYahooYield(config: (typeof yahooSeries)[number]): Promise<CentralBankRate> {
  const response = await fetchProvider(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(config.symbol)}?range=5d&interval=1d`,
  );
  const payload: unknown = await response.json();
  if (!isRecord(payload) || !isRecord(payload.chart) || !Array.isArray(payload.chart.result)) {
    throw new Error(`Yahoo Finance returned an invalid ${config.symbol} chart.`);
  }
  const chart = payload.chart.result[0];
  if (!isRecord(chart)) throw new Error(`Yahoo Finance has no ${config.symbol} observations.`);
  const meta = isRecord(chart.meta) ? chart.meta : {};
  const quote = isRecord(chart.indicators) && Array.isArray(chart.indicators.quote)
    ? chart.indicators.quote[0]
    : null;
  const closes = isRecord(quote) && Array.isArray(quote.close) ? quote.close : [];
  const lastClose = [...closes].reverse().find((value) =>
    typeof value === "number" && Number.isFinite(value),
  );
  const rawValue = typeof meta.regularMarketPrice === "number"
    ? meta.regularMarketPrice
    : lastClose;
  if (typeof rawValue !== "number" || !Number.isFinite(rawValue)) {
    throw new Error(`Yahoo Finance has no valid ${config.symbol} yield.`);
  }
  const ratePercent = rawValue / config.divisor;
  const timestamp = typeof meta.regularMarketTime === "number"
    ? meta.regularMarketTime * 1000
    : Date.now();
  return {
    id: config.id,
    institution: config.institution,
    region: config.region,
    series: config.symbol,
    kind: "TREASURY YIELD",
    ratePercent,
    displayRate: `${ratePercent.toFixed(2)}%`,
    observationDate: new Date(timestamp).toISOString().slice(0, 10),
  };
}

export async function GET() {
  const [calendarResult, yieldResults] = await Promise.all([
    Promise.allSettled([loadForexFactoryEvents()]).then((results) => results[0]),
    Promise.allSettled(yahooSeries.map(loadYahooYield)),
  ]);
  const notices: string[] = [];
  const events = calendarResult.status === "fulfilled" ? calendarResult.value : [];
  if (calendarResult.status === "rejected") {
    notices.push(calendarResult.reason instanceof Error
      ? `Forex Factory: ${calendarResult.reason.message}`
      : "Forex Factory calendar is unavailable.");
  }

  const rates = [...referenceCentralBankRates];
  for (let index = 0; index < yieldResults.length; index += 1) {
    const result = yieldResults[index];
    if (result.status === "fulfilled") {
      rates.push(result.value);
    } else {
      notices.push(result.reason instanceof Error
        ? `Yahoo Finance ${yahooSeries[index].symbol}: ${result.reason.message}`
        : `Yahoo Finance ${yahooSeries[index].symbol} is unavailable.`);
    }
  }

  const result: EconomicCalendarResponse = {
    events,
    rates,
    source: "FOREXFACTORY PUBLIC CALENDAR / YAHOO FINANCE CHART / POLICY-RATE REFERENCE SNAPSHOT",
    live: calendarResult.status === "fulfilled" && yieldResults.every((item) => item.status === "fulfilled"),
    notice: [
      ...notices,
      "Central-bank policy rates are the supplied reference snapshot, not live API observations.",
    ].join(" "),
    updatedAt: new Date().toISOString(),
  };
  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
    },
  });
}
