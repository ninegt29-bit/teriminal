import { NextResponse } from "next/server";

export const revalidate = 900;

type FearGreedResult = {
  value: number | null;
  classification: string | null;
  timestamp: string | null;
  source: string;
  notice?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function GET() {
  try {
    const response = await fetch("https://api.alternative.me/fng/?limit=1&format=json", {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(6_000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`Fear & Greed provider returned HTTP ${response.status}.`);
    }

    const payload: unknown = await response.json();
    const item = isRecord(payload) && Array.isArray(payload.data)
      ? payload.data[0]
      : null;
    if (!isRecord(item) || typeof item.value !== "string" || !/^\d{1,3}$/.test(item.value)) {
      throw new Error("Fear & Greed provider returned an invalid response.");
    }

    const value = Number(item.value);
    if (value < 0 || value > 100) {
      throw new Error("Fear & Greed provider returned an out-of-range value.");
    }

    const result: FearGreedResult = {
      value,
      classification: typeof item.value_classification === "string"
        ? item.value_classification
        : null,
      timestamp: typeof item.timestamp === "string" ? item.timestamp : null,
      source: "ALTERNATIVE.ME",
    };
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" },
    });
  } catch (error) {
    const result: FearGreedResult = {
      value: null,
      classification: null,
      timestamp: null,
      source: "ALTERNATIVE.ME",
      notice: error instanceof Error ? error.message : "Fear & Greed data is unavailable.",
    };
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}
