import { NextResponse } from "next/server";
import type {
  CentralBankRate,
  EconomicCalendarEvent,
  EconomicCalendarResponse,
} from "@/types/intelligence";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type FredSeriesConfig = Pick<
  CentralBankRate,
  "id" | "institution" | "region" | "series" | "kind"
>;

const currencies = new Set(["USD", "EUR", "GBP", "JPY", "CNY", "AUD"]);
const fredSeries: FredSeriesConfig[] = [
  {
    id: "fed-funds",
    institution: "Federal Reserve",
    region: "UNITED STATES",
    series: "DFF",
    kind: "POLICY RATE",
  },
  {
    id: "ecb-deposit",
    institution: "European Central Bank",
    region: "EURO AREA",
    series: "ECBDFR",
    kind: "POLICY RATE",
  },
  {
    id: "boj-discount",
    institution: "Bank of Japan",
    region: "JAPAN",
    series: "INTDSRJPM193N",
    kind: "POLICY RATE",
  },
  {
    id: "us-10y",
    institution: "US Treasury 10Y",
    region: "UNITED STATES",
    series: "DGS10",
    kind: "TREASURY YIELD",
  },
];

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

function latestFredRate(config: FredSeriesConfig, csv: string): CentralBankRate {
  const rows = csv.trim().split(/\r?\n/).slice(1).reverse();
  for (const row of rows) {
    const [date, rawValue] = row.split(",");
    const ratePercent = Number(rawValue?.trim());
    if (
      date &&
      /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) &&
      rawValue?.trim() !== "." &&
      Number.isFinite(ratePercent)
    ) {
      return {
        ...config,
        ratePercent,
        observationDate: date.trim(),
      };
    }
  }
  throw new Error(`FRED series ${config.series} contains no valid observations.`);
}

async function loadFredRate(config: FredSeriesConfig): Promise<CentralBankRate> {
  const response = await fetchProvider(
    `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(config.series)}`,
  );
  return latestFredRate(config, await response.text());
}

export async function GET() {
  const [calendarResult, rateResults] = await Promise.all([
    Promise.allSettled([loadForexFactoryEvents()]).then((results) => results[0]),
    Promise.allSettled(fredSeries.map(loadFredRate)),
  ]);
  const notices: string[] = [];
  const events = calendarResult.status === "fulfilled" ? calendarResult.value : [];
  if (calendarResult.status === "rejected") {
    notices.push(calendarResult.reason instanceof Error
      ? `Forex Factory: ${calendarResult.reason.message}`
      : "Forex Factory calendar is unavailable.");
  }

  const rates: CentralBankRate[] = [];
  for (let index = 0; index < rateResults.length; index += 1) {
    const result = rateResults[index];
    if (result.status === "fulfilled") {
      rates.push(result.value);
    } else {
      const series = fredSeries[index];
      notices.push(result.reason instanceof Error
        ? `FRED ${series.series}: ${result.reason.message}`
        : `FRED ${series.series} is unavailable.`);
    }
  }

  const result: EconomicCalendarResponse = {
    events,
    rates,
    source: "FOREXFACTORY PUBLIC CALENDAR / FRED CSV",
    live: calendarResult.status === "fulfilled" && rates.length === fredSeries.length,
    notice: notices.length > 0 ? notices.join(" ") : undefined,
    updatedAt: new Date().toISOString(),
  };
  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
    },
  });
}
