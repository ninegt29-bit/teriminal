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

type KalshiEvent = {
  event_ticker?: string;
  title?: string;
  sub_title?: string;
  category?: string;
  markets?: KalshiMarket[];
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
const sportsPattern =
  /\b(sport|sports|nfl|nba|mlb|nhl|soccer|football|baseball|basketball|hockey|tennis|golf|ufc|mma|formula ?1|f1|nascar|cricket|rugby|olympic|world cup|super bowl|premier league|champions league)\b/i;

function classifyPrediction(question: string): PredictionMarket["category"] {
  if (
    /war|geopolit|president|election|tariff|sanction|ceasefire|iran|ukraine|china|israel|gaza|nato|strait|hormuz|military|diplomac/i.test(
      question,
    )
  ) {
    return "GEOPOLITICS";
  }
  if (
    /fed|federal reserve|interest rate|inflation|recession|gdp|unemployment|jobs report|central bank|rate cut|rate hike|treasury yield/i.test(
      question,
    )
  ) {
    return "MACRO";
  }
  return "MARKETS";
}

function cleanQuestion(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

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

function toEventPrediction(event: GammaEvent): PredictionMarket | null {
  const eventTitle = cleanQuestion(event.title ?? "");
  const candidates = (event.markets ?? [])
    .filter(
      (market) =>
        market.active !== false &&
        market.closed !== true &&
        !sportsPattern.test(market.question ?? ""),
    )
    .flatMap((market) => {
      const outcomes = parseArray(market.outcomes);
      const probabilities = parseArray(market.outcomePrices)
        .map(Number)
        .map((probability) =>
          Number.isFinite(probability)
            ? Math.max(0, Math.min(1, probability))
            : null,
        );
      const topOutcomeIndex = probabilities.reduce<number>(
        (topIndex, probability, index, values) =>
          probability !== null &&
          (topIndex < 0 || probability > (values[topIndex] ?? -1))
            ? index
            : topIndex,
        -1,
      );
      if (topOutcomeIndex < 0) return [];

      const yesIndex = outcomes.findIndex((outcome) => outcome.toLowerCase() === "yes");
      const noIndex = outcomes.findIndex((outcome) => outcome.toLowerCase() === "no");
      const yesProbability = probabilities[yesIndex >= 0 ? yesIndex : 0];
      if (yesProbability === null || yesProbability === undefined) return [];
      const noProbability =
        probabilities[noIndex >= 0 ? noIndex : 1] ?? 1 - yesProbability;
      const outcome = cleanQuestion(
        outcomes[topOutcomeIndex] ?? market.question ?? "",
      );
      const questionBase = eventTitle || cleanQuestion(market.question ?? "");
      const question = cleanQuestion(
        outcome ? `${questionBase} — ${outcome}` : questionBase,
      );
      if (!question || sportsPattern.test(`${eventTitle} ${question}`)) return [];

      const eventSlug =
        event.slug ??
        event.eventSlug ??
        market.eventSlug ??
        market.event_slug ??
        market.slug ??
        event.id ??
        market.id ??
        "";
      return [{
        topProbability: probabilities[topOutcomeIndex] ?? 0,
        prediction: {
          id: event.id ?? event.slug ?? `${eventTitle}-${market.id ?? question}`,
          question,
          category: classifyPrediction(`${eventTitle} ${market.question ?? ""} ${outcome}`),
          yes: yesProbability,
          no: noProbability,
          volume: Number(market.volume24hr ?? market.volume ?? 0) || 0,
          volumeUnit: "USD" as const,
          url: `https://polymarket.com/event/${eventSlug}`,
          endDate: market.endDate,
        },
      }];
    });

  return candidates.sort((left, right) => right.topProbability - left.topProbability)[0]?.prediction ?? null;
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
  const question = cleanQuestion(
    [market.title, market.subtitle].filter(Boolean).join(" — "),
  );
  if (
    !market.ticker ||
    !question ||
    sportsPattern.test(question) ||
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
    category: classifyPrediction(question),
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
  category: classifyPrediction(question),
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
          event.closed !== true &&
          !sportsPattern.test(event.title ?? ""),
      )
      .map(toEventPrediction)
      .filter((market): market is PredictionMarket => market !== null)
      .filter((market) => topicPattern.test(market.question))
      .sort((left, right) => right.volume - left.volume)
      .filter((market, index, markets) =>
        markets.findIndex((candidate) => candidate.id === market.id) === index,
      )
      .slice(0, 10);

  const notices: string[] = [];
  let polymarketPredictions: PredictionMarket[] = [];
  let kalshiPredictions: PredictionMarket[] = [];
  let polymarketLive = false;
  let kalshiLive = false;

  try {
    const payload = await fetchProvider(
      "https://gamma-api.polymarket.com/events?active=true&closed=false&limit=200&order=volume24hr&ascending=false",
    );
    if (!Array.isArray(payload)) {
      throw new Error("Polymarket events response was not a list.");
    }
    polymarketPredictions = mapEventMarkets(payload as GammaEvent[]);
    polymarketLive = true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Polymarket events endpoint unavailable.";
    notices.push(`Polymarket: ${message}`);
    console.warn("Polymarket prediction request failed.", error);
    try {
      const payload = await fetchProvider(
        "https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=200&order=volume24hr&ascending=false",
      );
      if (!Array.isArray(payload)) {
        throw new Error("Polymarket markets response was not a list.");
      }
      polymarketPredictions = mapEventMarkets(
        (payload as GammaMarket[]).map((market) => {
          const eventSlug =
            market.eventSlug ?? market.event_slug ?? market.slug;
          return {
            id: eventSlug ?? market.id,
            title: market.question,
            slug: eventSlug,
            active: true,
            closed: false,
            markets: [market],
          };
        }),
      );
      polymarketLive = true;
    } catch (marketsError) {
      const marketsMessage =
        marketsError instanceof Error
          ? marketsError.message
          : "Polymarket markets endpoint unavailable.";
      notices.push(`Polymarket markets: ${marketsMessage}`);
      console.warn("Polymarket markets fallback failed.", marketsError);
    }
  }

  try {
    const payload = await fetchProvider(
      "https://api.elections.kalshi.com/trade-api/v2/events?status=open&limit=200&with_nested_markets=true",
    );
    const events =
      payload &&
      typeof payload === "object" &&
      "events" in payload &&
      Array.isArray(payload.events)
        ? (payload.events as KalshiEvent[])
        : null;
    if (!events) {
      throw new Error("Kalshi events response did not contain an event list.");
    }
    kalshiPredictions = events
      .filter(
        (event) =>
          !sportsPattern.test(
            `${event.title ?? ""} ${event.sub_title ?? ""} ${event.category ?? ""}`,
          ),
      )
      .flatMap((event) =>
        (event.markets ?? []).map((market) =>
          toKalshiPrediction({
            ...market,
            title: market.title ?? event.title,
            subtitle: market.subtitle ?? event.sub_title,
          }),
        ),
      )
      .filter((market): market is PredictionMarket => market !== null)
      .filter((market) => topicPattern.test(market.question))
      .sort((a, b) => b.volume - a.volume);
    kalshiLive = true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Kalshi events endpoint unavailable.";
    notices.push(`Kalshi: ${message}`);
    console.warn("Kalshi events request failed.", error);
  }

  const seenQuestions = new Set(
    polymarketPredictions.map((market) => market.question.toLowerCase()),
  );
  const predictions = [
    ...polymarketPredictions,
    ...kalshiPredictions.filter((market) => {
      const key = market.question.toLowerCase();
      if (seenQuestions.has(key)) return false;
      seenQuestions.add(key);
      return true;
    }),
  ];
  if (predictions.length > 0) {
    return NextResponse.json(
      {
        predictions,
        source:
          polymarketLive && kalshiLive
            ? "POLYMARKET GAMMA + KALSHI EVENTS"
            : polymarketLive
              ? "POLYMARKET GAMMA API"
              : "KALSHI EVENTS API",
        live: true,
        notice: notices.length > 0 ? notices.join(" ") : undefined,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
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
