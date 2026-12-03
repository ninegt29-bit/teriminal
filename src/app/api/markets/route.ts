import { NextResponse } from "next/server";
import type { MarketQuote } from "@/types/intelligence";

export const dynamic = "force-dynamic";

const instruments = [
  { symbol: "CL=F", name: "WTI CRUDE", currency: "USD", category: "ENERGY" },
  { symbol: "BZ=F", name: "BRENT CRUDE", currency: "USD", category: "ENERGY" },
  { symbol: "NG=F", name: "NATURAL GAS", currency: "USD", category: "ENERGY" },
  { symbol: "GC=F", name: "GOLD", currency: "USD", category: "METALS" },
  { symbol: "SI=F", name: "SILVER", currency: "USD", category: "METALS" },
  { symbol: "HG=F", name: "COPPER", currency: "USD", category: "METALS" },
  { symbol: "^GSPC", name: "S&P 500", currency: "USD", category: "EQUITIES & RATES" },
  { symbol: "^NDX", name: "NASDAQ 100", currency: "USD", category: "EQUITIES & RATES" },
  { symbol: "^TNX", name: "US 10Y YIELD", currency: "%", category: "EQUITIES & RATES" },
  { symbol: "^VIX", name: "CBOE VIX", currency: "USD", category: "EQUITIES & RATES" },
  { symbol: "DX-Y.NYB", name: "US DOLLAR INDEX", currency: "USD", category: "FX & DIGITAL ASSETS" },
  { symbol: "IDR=X", name: "USD / IDR", currency: "IDR", category: "FX & DIGITAL ASSETS" },
] as const;

const digitalInstruments = [
  { symbol: "BTC-USD", name: "BITCOIN", id: "bitcoin" },
  { symbol: "ETH-USD", name: "ETHEREUM", id: "ethereum" },
] as const;

type CoinGeckoMarket = {
  id?: string;
  current_price?: number;
  price_change_percentage_24h?: number;
  sparkline_in_7d?: {
    price?: number[];
  };
};

type YahooChart = {
  chart?: {
    error?: { description?: string };
    result?: Array<{
      meta?: {
        currency?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
      };
      indicators?: {
        quote?: Array<{ close?: Array<number | null> }>;
      };
    }>;
  };
};

async function getQuote(
  instrument: (typeof instruments)[number],
): Promise<{ quote?: MarketQuote; error?: string }> {
  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(instrument.symbol)}`,
  );
  url.searchParams.set("range", "1d");
  url.searchParams.set("interval", "5m");

  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      throw new Error(`Yahoo Finance returned HTTP ${response.status}`);
    }
    const payload = (await response.json()) as YahooChart;
    const result = payload.chart?.result?.[0];
    const meta = result?.meta;
    const history = (result?.indicators?.quote?.[0]?.close ?? []).filter(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value),
    );
    const price = meta?.regularMarketPrice ?? history.at(-1);
    const previousClose = meta?.chartPreviousClose ?? meta?.previousClose;
    if (
      typeof price !== "number" ||
      typeof previousClose !== "number" ||
      previousClose === 0
    ) {
      throw new Error("Yahoo Finance response did not contain usable prices.");
    }
    const change = price - previousClose;
    return {
      quote: {
        symbol: instrument.symbol,
        name: instrument.name,
        category: instrument.category,
        price,
        change,
        changePercent: (change / previousClose) * 100,
        currency:
          instrument.symbol === "^TNX"
            ? "%"
            : meta?.currency ?? instrument.currency,
        history: history.slice(-18),
        timestamp: Date.now(),
        source: "YAHOO FINANCE",
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown quote provider error.";
    console.error(`Yahoo Finance quote failed for ${instrument.symbol}.`, error);
    return { error: `${instrument.symbol}: ${message}` };
  }
}

async function getDigitalAssetQuotes(): Promise<{
  quotes: MarketQuote[];
  errors: string[];
}> {
  try {
    const response = await fetch(
      "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum&price_change_percentage=24h&sparkline=true",
      {
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0",
        },
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!response.ok) {
      throw new Error(`CoinGecko returned HTTP ${response.status}`);
    }
    const payload = (await response.json()) as CoinGeckoMarket[];
    const quotes: MarketQuote[] = [];
    const errors: string[] = [];
    for (const instrument of digitalInstruments) {
      const asset = payload.find((entry) => entry.id === instrument.id);
      const price = asset?.current_price;
      const changePercent = asset?.price_change_percentage_24h;
      if (
        typeof price !== "number" ||
        !Number.isFinite(price) ||
        typeof changePercent !== "number" ||
        !Number.isFinite(changePercent) ||
        1 + changePercent / 100 <= 0
      ) {
        errors.push(`${instrument.symbol}: CoinGecko returned no usable quote.`);
        continue;
      }
      const previousPrice = price / (1 + changePercent / 100);
      const history = (asset?.sparkline_in_7d?.price ?? []).filter(
        (value): value is number =>
          typeof value === "number" && Number.isFinite(value),
      );
      quotes.push({
        symbol: instrument.symbol,
        name: instrument.name,
        category: "FX & DIGITAL ASSETS",
        price,
        change: price - previousPrice,
        changePercent,
        currency: "USD",
        history: history.length > 1 ? history.slice(-36) : [previousPrice, price],
        timestamp: Date.now(),
        source: "COINGECKO",
      });
    }
    return { quotes, errors };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown CoinGecko provider error.";
    console.error("CoinGecko digital asset quotes failed.", error);
    return {
      quotes: [],
      errors: [`CoinGecko digital assets: ${message}`],
    };
  }
}

export async function GET() {
  const [yahooResults, digitalAssets] = await Promise.all([
    Promise.all(instruments.map(getQuote)),
    getDigitalAssetQuotes(),
  ]);
  const quotes = yahooResults.flatMap((result) =>
    result.quote ? [result.quote] : [],
  );
  quotes.push(...digitalAssets.quotes);
  const errors = yahooResults.flatMap((result) =>
    result.error ? [result.error] : [],
  );
  errors.push(...digitalAssets.errors);
  const live = quotes.length === instruments.length + digitalInstruments.length;
  return NextResponse.json(
    {
      quotes,
      source: live
        ? "YAHOO FINANCE + COINGECKO"
        : quotes.length > 0
          ? "CROSS-ASSET LIVE // PARTIAL"
          : "LIVE MARKETS UNAVAILABLE",
      live,
      notice: live
        ? undefined
        : `Only provider-confirmed live quotes are shown. Unavailable: ${errors.join("; ")}`,
      updatedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
