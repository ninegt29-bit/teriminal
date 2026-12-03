import { NextResponse } from "next/server";
import type { MarketQuote } from "@/types/intelligence";

export const dynamic = "force-dynamic";

const instruments = [
  { symbol: "CL=F", name: "WTI CRUDE", currency: "USD" },
  { symbol: "BZ=F", name: "BRENT CRUDE", currency: "USD" },
  { symbol: "GC=F", name: "GOLD", currency: "USD" },
  { symbol: "^GSPC", name: "S&P 500", currency: "USD" },
  { symbol: "DX-Y.NYB", name: "DOLLAR INDEX", currency: "USD" },
] as const;

const bitcoinInstrument = {
  symbol: "BTC-USD",
  name: "BITCOIN",
  currency: "USD",
} as const;

type CoinGeckoPrice = {
  bitcoin?: {
    usd?: number;
    usd_24h_change?: number;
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
        price,
        change,
        changePercent: (change / previousClose) * 100,
        currency: meta?.currency ?? instrument.currency,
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

async function getBitcoinQuote(): Promise<{
  quote?: MarketQuote;
  error?: string;
}> {
  try {
    const response = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true",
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
    const payload = (await response.json()) as CoinGeckoPrice;
    const price = payload.bitcoin?.usd;
    const changePercent = payload.bitcoin?.usd_24h_change;
    if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      typeof changePercent !== "number" ||
      !Number.isFinite(changePercent) ||
      1 + changePercent / 100 <= 0
    ) {
      throw new Error("CoinGecko response did not contain usable Bitcoin prices.");
    }
    const previousPrice = price / (1 + changePercent / 100);
    const change = price - previousPrice;
    return {
      quote: {
        symbol: bitcoinInstrument.symbol,
        name: bitcoinInstrument.name,
        price,
        change,
        changePercent,
        currency: bitcoinInstrument.currency,
        history: [previousPrice, price],
        timestamp: Date.now(),
        source: "COINGECKO",
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown CoinGecko provider error.";
    console.error("CoinGecko Bitcoin quote failed.", error);
    return { error: `${bitcoinInstrument.symbol}: ${message}` };
  }
}

export async function GET() {
  const results = await Promise.all([
    ...instruments.map(getQuote),
    getBitcoinQuote(),
  ]);
  const quotes = results.flatMap((result) =>
    result.quote ? [result.quote] : [],
  );
  const errors = results.flatMap((result) =>
    result.error ? [result.error] : [],
  );
  const live = quotes.length === instruments.length + 1;
  return NextResponse.json(
    {
      quotes,
      source: live ? "YAHOO FINANCE + COINGECKO" : "LIVE MARKETS // PARTIAL",
      live,
      notice: live
        ? undefined
        : `Only provider-confirmed live quotes are shown. Unavailable: ${errors.join("; ")}`,
      updatedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
