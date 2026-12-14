import { NextResponse } from "next/server";
import {
  alignPriceSeriesByUtcDate,
  QuantEngineError,
  runPortfolioAnalysis,
  toHorizonYears,
} from "@/lib/quantEngine";
import type { HorizonSpec } from "@/lib/quantEngine";
import type { PortfolioApiRequest } from "@/lib/quantTypes";
import { fetchYahooDailyPrices } from "@/lib/yahooDailyPrices";

export const dynamic = "force-dynamic";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRequest(value: unknown): PortfolioApiRequest {
  if (!isRecord(value) || !Array.isArray(value.symbols) ||
    !Array.isArray(value.weights) || !isRecord(value.horizon)) {
    throw new TypeError("Payload must contain symbols, weights, and horizon.");
  }
  const rawSymbols: unknown[] = value.symbols;
  const rawWeights: unknown[] = value.weights;
  const symbols: string[] = [];
  const weights: number[] = [];
  for (const symbol of rawSymbols) {
    if (typeof symbol !== "string" || !/^[A-Za-z0-9.^=_-]{1,24}$/.test(symbol)) {
      throw new TypeError("Provide 1 to 20 valid market symbols.");
    }
    symbols.push(symbol);
  }
  for (const weight of rawWeights) {
    if (typeof weight !== "number" || !Number.isFinite(weight) || weight < 0) {
      throw new TypeError("Weights must be finite, non-negative, and sum to 1.");
    }
    weights.push(weight);
  }
  const horizonValue = value.horizon.value;
  const horizonUnit = value.horizon.unit;
  const riskFreeRateAnnual = value.riskFreeRateAnnual;
  if (symbols.length === 0 || symbols.length > 20) {
    throw new TypeError("Provide 1 to 20 valid market symbols.");
  }
  if (new Set(symbols).size !== symbols.length) {
    throw new TypeError("Symbols must be unique.");
  }
  if (weights.length !== symbols.length ||
    Math.abs(weights.reduce((total, weight) => total + weight, 0) - 1) > 1e-4) {
    throw new TypeError("Weights must be finite, non-negative, and sum to 1.");
  }
  if (typeof horizonValue !== "number" || !Number.isFinite(horizonValue) ||
    (horizonUnit !== "MONTHS" && horizonUnit !== "YEARS")) {
    throw new TypeError("Horizon must include a finite value and MONTHS or YEARS unit.");
  }
  const horizon: HorizonSpec = {
    value: horizonValue,
    unit: horizonUnit,
  };
  toHorizonYears(horizon);
  if (typeof riskFreeRateAnnual !== "number" || !Number.isFinite(riskFreeRateAnnual)) {
    throw new TypeError("riskFreeRateAnnual must be a finite number.");
  }
  const paths = value.paths;
  if (paths !== undefined &&
    (typeof paths !== "number" || !Number.isInteger(paths) || paths < 1 || paths > 10_000)) {
    throw new TypeError("paths must be an integer between 1 and 10000.");
  }
  const seed = value.seed;
  if (seed !== undefined &&
    (typeof seed !== "number" || !Number.isSafeInteger(seed))) {
    throw new TypeError("seed must be a safe integer.");
  }
  return {
    symbols,
    weights,
    horizon,
    riskFreeRateAnnual,
    ...(typeof paths === "number" ? { paths } : {}),
    ...(typeof seed === "number" ? { seed } : {}),
  };
}

export async function POST(request: Request) {
  let input: PortfolioApiRequest;
  try {
    input = parseRequest(await request.json());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid portfolio payload." },
      { status: 400 },
    );
  }

  try {
    const seriesEntries = await Promise.all(input.symbols.map(async (symbol) => [
      symbol,
      await fetchYahooDailyPrices(symbol),
    ] as const));
    const series = Object.fromEntries(seriesEntries);
    const aligned = alignPriceSeriesByUtcDate(series);
    const result = runPortfolioAnalysis({
      ...input,
      alignedPrices: aligned.alignedPrices,
    });
    const response = {
      ...result,
      symbols: input.symbols,
      dateRange: {
        start: aligned.dates[0] ?? "",
        end: aligned.dates.at(-1) ?? "",
      },
    };
    return NextResponse.json(response, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    if (error instanceof QuantEngineError && error.code === "INSUFFICIENT_OVERLAP") {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 422 },
      );
    }
    console.error("Portfolio analysis failed.", error);
    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Market price retrieval failed.",
      },
      { status: 502 },
    );
  }
}
