import { NextResponse } from "next/server";
import { QuantEngineError } from "@/lib/quantEngine";
import type { EventProbabilityResponse } from "@/lib/quantTypes";
import { fetchYahooDailyPrices } from "@/lib/yahooDailyPrices";

export const dynamic = "force-dynamic";

function mean(values: number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function sampleDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const average = mean(values);
  return Math.sqrt(
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
      (values.length - 1),
  );
}

function moments(values: number[]): { skewness: number; excessKurtosis: number } {
  const average = mean(values);
  const deviation = Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
  if (deviation === 0) return { skewness: 0, excessKurtosis: 0 };
  const standardized = values.map((value) => (value - average) / deviation);
  return {
    skewness: mean(standardized.map((value) => value ** 3)),
    excessKurtosis: mean(standardized.map((value) => value ** 4)) - 3,
  };
}

function logGamma(value: number): number {
  const coefficients = [
    676.5203681218851,
    -1259.1392167224028,
    771.3234287776531,
    -176.6150291621406,
    12.507343278686905,
    -0.13857109526572012,
    9.984369578019572e-6,
    1.5056327351493116e-7,
  ];
  if (value < 0.5) {
    return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * value)) -
      logGamma(1 - value);
  }
  const shifted = value - 1;
  let sum = 0.9999999999998099;
  for (let index = 0; index < coefficients.length; index += 1) {
    sum += coefficients[index] / (shifted + index + 1);
  }
  const t = shifted + coefficients.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) +
    (shifted + 0.5) * Math.log(t) - t + Math.log(sum);
}

function betaContinuedFraction(a: number, b: number, x: number): number {
  const maxIterations = 200;
  const epsilon = 3e-14;
  const minimum = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < minimum) d = minimum;
  d = 1 / d;
  let result = d;
  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const even = 2 * iteration;
    let coefficient = (iteration * (b - iteration) * x) /
      ((qam + even) * (a + even));
    d = 1 + coefficient * d;
    if (Math.abs(d) < minimum) d = minimum;
    c = 1 + coefficient / c;
    if (Math.abs(c) < minimum) c = minimum;
    d = 1 / d;
    result *= d * c;
    coefficient = -((a + iteration) * (qab + iteration) * x) /
      ((a + even) * (qap + even));
    d = 1 + coefficient * d;
    if (Math.abs(d) < minimum) d = minimum;
    c = 1 + coefficient / c;
    if (Math.abs(c) < minimum) c = minimum;
    d = 1 / d;
    const delta = d * c;
    result *= delta;
    if (Math.abs(delta - 1) < epsilon) break;
  }
  return result;
}

function regularizedBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const factor = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) +
      a * Math.log(x) + b * Math.log1p(-x),
  );
  if (x < (a + 1) / (a + b + 2)) {
    return factor * betaContinuedFraction(a, b, x) / a;
  }
  return 1 - factor * betaContinuedFraction(b, a, 1 - x) / b;
}

function normalCdf(value: number): number {
  const absolute = Math.abs(value);
  const t = 1 / (1 + 0.2316419 * absolute);
  const density = Math.exp(-0.5 * absolute * absolute) /
    Math.sqrt(2 * Math.PI);
  const tail = density * t * (
    0.319381530 +
    t * (-0.356563782 +
    t * (1.781477937 +
    t * (-1.821255978 + t * 1.330274429)))
  );
  return value >= 0 ? 1 - tail : tail;
}

function studentTCdf(value: number, degreesOfFreedom: number): number {
  if (!Number.isFinite(value)) return value < 0 ? 0 : 1;
  const ratio = degreesOfFreedom /
    (degreesOfFreedom + value * value);
  const tail = regularizedBeta(ratio, degreesOfFreedom / 2, 0.5) / 2;
  return value >= 0 ? 1 - tail : tail;
}

function probability(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol")?.trim() ?? "";
  const rawTargetMovePct = url.searchParams.get("targetMovePct");
  const rawHorizonDays = url.searchParams.get("horizonDays");
  const targetMovePct = Number(rawTargetMovePct);
  const horizonDays = Number(rawHorizonDays);
  if (!/^[A-Za-z0-9.^=_-]{1,24}$/.test(symbol) ||
    rawTargetMovePct === null || rawTargetMovePct.trim() === "" ||
    !Number.isFinite(targetMovePct) || targetMovePct <= -100 || targetMovePct === 0 ||
    rawHorizonDays === null || rawHorizonDays.trim() === "" ||
    !Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > 1260) {
    return NextResponse.json(
      { error: "Provide a symbol, targetMovePct > -100, and horizonDays from 1 to 1260." },
      { status: 400 },
    );
  }

  try {
    const bars = await fetchYahooDailyPrices(symbol);
    const requiredBars = Math.max(61, horizonDays + 2);
    if (bars.length < requiredBars) {
      throw new QuantEngineError(
        "INSUFFICIENT_OVERLAP",
        `At least ${requiredBars} daily prices are required for this horizon; received ${bars.length}.`,
      );
    }
    const dailyReturns = bars.slice(1).map((bar, index) =>
      Math.log(bar.close / (bars[index]?.close ?? bar.close)),
    );
    const rollingReturns = Array.from(
      { length: bars.length - horizonDays },
      (_, index) => {
        const start = bars[index]?.close;
        const end = bars[index + horizonDays]?.close;
        return typeof start === "number" && typeof end === "number"
          ? Math.log(end / start)
          : Number.NaN;
      },
    ).filter(Number.isFinite);
    const { skewness, excessKurtosis } = moments(rollingReturns);
    const targetLogMove = Math.abs(Math.log1p(targetMovePct / 100));
    const empiricalProbability = rollingReturns.filter(
      (value) => Math.abs(value) >= targetLogMove,
    ).length / rollingReturns.length;
    const rollingVolatility = sampleDeviation(rollingReturns);
    const rollingMean = mean(rollingReturns);
    const estimatedDegreesOfFreedom = excessKurtosis > 0
      ? Math.max(4.1, 4 + 6 / excessKurtosis)
      : null;
    const degreesOfFreedom = estimatedDegreesOfFreedom !== null &&
      Number.isFinite(estimatedDegreesOfFreedom)
      ? estimatedDegreesOfFreedom
      : null;
    const normalProbability = rollingVolatility > 0
      ? probability(
        1 - normalCdf((targetLogMove - rollingMean) / rollingVolatility) +
        normalCdf((-targetLogMove - rollingMean) / rollingVolatility),
      )
      : Number(Math.abs(rollingMean) >= targetLogMove);
    const studentTProbability = degreesOfFreedom === null
      ? normalProbability
      : rollingVolatility > 0
        ? probability(
          1 - studentTCdf(
            (targetLogMove - rollingMean) /
              (rollingVolatility * Math.sqrt((degreesOfFreedom - 2) / degreesOfFreedom)),
            degreesOfFreedom,
          ) +
          studentTCdf(
            (-targetLogMove - rollingMean) /
              (rollingVolatility * Math.sqrt((degreesOfFreedom - 2) / degreesOfFreedom)),
            degreesOfFreedom,
          ),
        )
        : Number(Math.abs(rollingMean) >= targetLogMove);
    const recentVolatility = sampleDeviation(dailyReturns.slice(-30));
    const annualWindowVolatility = sampleDeviation(dailyReturns.slice(-252));
    const result: EventProbabilityResponse = {
      symbol,
      targetMovePct,
      horizonDays,
      sampleSize: rollingReturns.length,
      empiricalProbability,
      studentTProbability,
      normalProbability,
      degreesOfFreedom,
      skewness,
      excessKurtosis,
      volRegimeRatio: dailyReturns.length >= 252 && annualWindowVolatility > 0
        ? recentVolatility / annualWindowVolatility
        : null,
    };
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    if (error instanceof QuantEngineError && error.code === "INSUFFICIENT_OVERLAP") {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 422 },
      );
    }
    console.error(`Event probability calculation failed for ${symbol}.`, error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Price history is unavailable." },
      { status: 502 },
    );
  }
}
