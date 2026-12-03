import { NextResponse } from "next/server";
import type { PredictionMarket } from "@/types/intelligence";

export const dynamic = "force-dynamic";

type GammaMarket = {
  id?: string;
  slug?: string;
  eventSlug?: string;
  event_slug?: string;
  question?: string;
  outcomes?: string | string[];
  outcomePrices?: string | string[];
  volume?: string | number;
  volume24hr?: string | number;
  active?: boolean;
  closed?: boolean;
  endDate?: string;
};

type GammaEvent = {
  id?: string;
  title?: string;
  slug?: string;
  eventSlug?: string;
  active?: boolean;
  closed?: boolean;
  markets?: GammaMarket[];
};

type KalshiMarket = {
  ticker?: string;
  title?: string;
  subtitle?: string;
  status?: string;
  yes_bid?: number;
  yes_ask?: number;
  last_price?: number;
  yes_bid_dollars?: string;
  yes_ask_dollars?: string;
  last_price_dollars?: string;
  volume?: number | string;
  volume_24h?: number | string;
  volume_24h_fp?: string;
  close_time?: string;
};

const topicPattern =
  /geopolit|election|president|tariff|trade|sanction|war|ceasefire|oil|energy|fed(?:eral)?|interest rate|inflation|iran|ukraine|china|israel|gaza|nato|strait|hormuz|maritime|shipping|recession|crude|rate cut|rate hike/i;

function parseArray(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function toPrediction(
  event: GammaEvent,
  market: GammaMarket,
): PredictionMarket | null {
  if (!market.question) return null;
  const outcomes = parseArray(market.outcomes);
  const prices = parseArray(market.outcomePrices).map(Number);
  const yesIndex = outcomes.findIndex((outcome) => outcome.toLowerCase() === "yes");
  const noIndex = outcomes.findIndex((outcome) => outcome.toLowerCase() === "no");
  const yes = prices[yesIndex >= 0 ? yesIndex : 0];
  const no = prices[noIndex >= 0 ? noIndex : 1];
  if (!Number.isFinite(yes) || !Number.isFinite(no)) return null;
  return {
    id: market.id ?? `${event.id ?? "event"}-${market.question}`,
    question: market.question,
    yes: Math.max(0, Math.min(1, yes)),
    no: Math.max(0, Math.min(1, no)),
    volume: Number(market.volume24hr ?? market.volume ?? 0) || 0,
    url: `https://polymarket.com/event/${event.slug ?? event.eventSlug ?? market.eventSlug ?? market.event_slug ?? market.slug ?? event.id ?? market.id ?? ""}`,
    endDate: market.endDate,
  };
}

function asNumber(value: number | string | undefined) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function priceProbability(
  dollarValue: string | undefined,
  centValue: number | undefined,
) {
  const dollars = asNumber(dollarValue);
  if (dollars !== null) return Math.max(0, Math.min(1, dollars));
  const cents = asNumber(centValue);
  return cents === null ? null : Math.max(0, Math.min(1, cents / 100));
}

function toKalshiPrediction(market: KalshiMarket): PredictionMarket | null {
  const question = [market.title, market.subtitle].filter(Boolean).join(" — ");
  if (
    !market.ticker ||
    !question ||
    (market.status && !["active", "open"].includes(market.status.toLowerCase())) ||
    !topicPattern.test(question)
  ) {
    return null;
  }
  const bid = priceProbability(market.yes_bid_dollars, market.yes_bid);
  const ask = priceProbability(market.yes_ask_dollars, market.yes_ask);
  const last = priceProbability(market.last_price_dollars, market.last_price);
  const yes =
    bid !== null && ask !== null
      ? (bid + ask) / 2
      : last ?? bid ?? ask;
  if (yes === null) return null;

  const volume =
    asNumber(market.volume_24h_fp) ??
    asNumber(market.volume_24h) ??
    asNumber(market.volume) ??
    0;
  return {
    id: `kalshi-${market.ticker}`,
    question,
    yes,
    no: 1 - yes,
    volume,
    volumeUnit: "CONTRACTS",
    url: `https://kalshi.com/markets/${encodeURIComponent(market.ticker)}`,
    endDate: market.close_time,
  };
}

const curatedEventWatchlist: PredictionMarket[] = [
  "Federal Reserve policy-rate decision",
  "Strait of Hormuz transit and shipping risk",
  "US-China trade and tariff escalation",
  "Brent crude price outlook",
  "Global recession probability",
].map((question, index) => ({
  id: `watch-event-${index + 1}`,
  question,
  yes: null,
  no: null,
  volume: 0,
  volumeUnit: "UNAVAILABLE" as const,
  url: "https://kalshi.com/markets",
}));

export async function GET() {
  const headers = {
    Accept: "application/json",
    "User-Agent": "Mozilla/5.0",
  };
  const fetchProvider = async (url: string) => {
    const response = await fetch(url, {
      cache: "no-store",
      headers,
      signal: AbortSignal.timeout(7_000),
    });
    if (!response.ok) {
      throw new Error(`Prediction provider returned HTTP ${response.status}`);
    }
    return response.json() as Promise<unknown>;
  };
  const mapEventMarkets = (events: GammaEvent[]) =>
    events
      .filter(
        (event) =>
          event.active !== false &&
          event.closed !== true,
      )
      .flatMap((event) =>
        (event.markets ?? [])
          .filter((market) => market.active !== false && market.closed !== true)
          .map((market) => toPrediction(event, market))
          .filter((market): market is PredictionMarket => market !== null),
      )
      .filter((market) => topicPattern.test(market.question))
      .slice(0, 12);

  const notices: string[] = [];
  try {
    const payload = await fetchProvider(
      "https://api.elections.kalshi.com/trade-api/v2/markets?status=open&limit=1000",
    );
    const markets = Array.isArray(payload)
      ? payload
      : payload &&
          typeof payload === "object" &&
          "markets" in payload &&
          Array.isArray(payload.markets)
        ? payload.markets
        : null;
    if (!markets) {
      throw new Error("Kalshi markets response did not contain a market list.");
    }
    const predictions = (markets as KalshiMarket[])
      .map(toKalshiPrediction)
      .filter((market): market is PredictionMarket => market !== null)
      .slice(0, 12);
    if (predictions.length === 0) {
      throw new Error("Kalshi returned no active matching markets.");
    }
    return NextResponse.json(
      {
        predictions,
        source: "KALSHI PUBLIC MARKETS API",
        live: true,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Kalshi markets endpoint unavailable.";
    notices.push(message);
    console.warn("Kalshi prediction endpoint failed; trying Polymarket Gamma.", message);
  }

  try {
    const payload = await fetchProvider(
      "https://gamma-api.polymarket.com/events?active=true&closed=false&limit=100&order=volume24hr&ascending=false",
    );
    if (!Array.isArray(payload)) {
      throw new Error("Polymarket events response was not a list.");
    }
    const predictions = mapEventMarkets(payload as GammaEvent[]);
    if (predictions.length === 0) {
      throw new Error("Polymarket returned no active matching geopolitical or macro markets.");
    }
    return NextResponse.json(
      {
        predictions,
        source: "POLYMARKET GAMMA API",
        live: true,
        notice: notices.join(" ") || undefined,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gamma events endpoint unavailable.";
    notices.push(message);
    console.warn("Polymarket events endpoint failed; trying markets endpoint.", message);
  }

  try {
    const payload = await fetchProvider(
      "https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=100&order=volume24hr&ascending=false",
    );
    if (!Array.isArray(payload)) {
      throw new Error("Polymarket markets response was not a list.");
    }
    const predictions = mapEventMarkets([
      {
        active: true,
        closed: false,
        markets: payload as GammaMarket[],
      },
    ]);
    if (predictions.length === 0) {
      throw new Error("Gamma has no active matching geopolitical or macro markets.");
    }
    return NextResponse.json(
      {
        predictions,
        source: "POLYMARKET GAMMA MARKETS API",
        live: true,
        notice: notices.join(" ") || undefined,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gamma markets endpoint unavailable.";
    notices.push(message);
    console.warn("Polymarket Gamma markets endpoint failed.", message);
  }

  console.warn("Prediction APIs unavailable; returning unpriced event watchlist.", notices);
  return NextResponse.json(
    {
      predictions: curatedEventWatchlist,
      source: "CURATED EVENT WATCH // LIVE QUOTES OFFLINE",
      live: false,
      notice:
        `Kalshi and Polymarket are unreachable. Watch items contain no live odds or volume. ${notices.join(" ")}`.trim(),
      updatedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
