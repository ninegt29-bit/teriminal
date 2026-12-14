export type HorizonSpec = { value: number; unit: "MONTHS" | "YEARS" };

export type QuantileSet = {
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
};

export type PortfolioAnalysisInput = {
  symbols: string[];
  weights: number[];
  alignedPrices: number[][];
  horizon: HorizonSpec;
  riskFreeRateAnnual: number;
  paths?: number;
  seed?: number;
};

export type PortfolioAnalysisResult = {
  annualizedMeanReturns: number[];
  annualizedCovariance: number[][];
  driftP: number;
  sigmaP: number;
  sharpe: number;
  sortino: number;
  historicalMaxDrawdown: number;
  var95Daily: number;
  cvar95Daily: number;
  terminalQuantiles: QuantileSet;
  drawdownQuantiles: { p50: number; p95: number };
  jitterApplied: number;
  sampleDays: number;
  horizonExceedsSample: boolean;
};

export class QuantEngineError extends Error {
  readonly code: "INSUFFICIENT_OVERLAP";

  constructor(code: "INSUFFICIENT_OVERLAP", message: string) {
    super(message);
    this.name = "QuantEngineError";
    this.code = code;
  }
}

const ANN = 252;
const MIN_SAMPLE_DAYS = 61;

export function toHorizonYears(horizon: HorizonSpec): number {
  if (!Number.isFinite(horizon.value)) {
    throw new RangeError("Horizon value must be finite.");
  }
  const years = horizon.unit === "MONTHS"
    ? horizon.value / 12
    : horizon.unit === "YEARS"
      ? horizon.value
      : Number.NaN;
  if (!Number.isFinite(years) || years < 1 / 12 || years > 30) {
    throw new RangeError("Horizon must be between 1 month and 30 years.");
  }
  return years;
}

function isValidDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function utcDateKey(value: string): string | null {
  const plainDate = value.slice(0, 10);
  if (isValidDateKey(value)) return value;
  if (!isValidDateKey(plainDate) ||
    !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return null;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? new Date(timestamp).toISOString().slice(0, 10)
    : null;
}

export function alignPriceSeriesByUtcDate(
  series: Record<string, Array<{ date: string; close: number }>>,
): { dates: string[]; alignedPrices: number[][]; droppedDatesCount: number } {
  const symbols = Object.keys(series);
  if (symbols.length === 0) {
    throw new RangeError("At least one price series is required.");
  }

  const indexed = symbols.map((symbol) => {
    const prices = new Map<string, number>();
    for (const bar of series[symbol] ?? []) {
      const date = utcDateKey(bar.date);
      if (!date) continue;
      if (Number.isFinite(bar.close) && bar.close > 0) {
        prices.set(date, bar.close);
      }
    }
    return prices;
  });
  const allDates = new Set<string>();
  for (const bars of Object.values(series)) {
    for (const bar of bars) {
      const date = utcDateKey(bar.date);
      if (date) allDates.add(date);
    }
  }
  const dates = [...allDates]
    .filter((date) => indexed.every((prices) => prices.has(date)))
    .sort();
  if (dates.length < MIN_SAMPLE_DAYS) {
    throw new QuantEngineError(
      "INSUFFICIENT_OVERLAP",
      `At least ${MIN_SAMPLE_DAYS} shared UTC dates are required; received ${dates.length}.`,
    );
  }
  return {
    dates,
    alignedPrices: indexed.map((prices) => dates.map((date) => {
      const price = prices.get(date);
      if (price === undefined) {
        throw new Error("Aligned price date disappeared during inner join.");
      }
      return price;
    })),
    droppedDatesCount: allDates.size - dates.length,
  };
}

function choleskyFactor(matrix: number[][], jitter: number): number[][] | null {
  const size = matrix.length;
  const lower = Array.from({ length: size }, () => Array<number>(size).fill(0));
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      let value = matrix[row][column];
      if (row === column) value = (Number.isNaN(value) ? 0 : value) + jitter;
      for (let inner = 0; inner < column; inner += 1) {
        value -= lower[row][inner] * lower[column][inner];
      }
      if (!Number.isFinite(value)) return null;
      if (row === column) {
        if (value <= 0) return null;
        lower[row][column] = Math.sqrt(value);
      } else {
        const pivot = lower[column][column];
        if (pivot <= 0 || !Number.isFinite(pivot)) return null;
        lower[row][column] = value / pivot;
      }
    }
  }
  return lower;
}

export function choleskyWithJitter(
  matrix: number[][],
): { L: number[][]; jitterApplied: number } {
  const size = matrix.length;
  if (size === 0 || matrix.some((row) => row.length !== size)) {
    throw new RangeError("Cholesky input must be a non-empty square matrix.");
  }
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (row === column && Number.isNaN(matrix[row][column])) continue;
      if (!Number.isFinite(matrix[row][column])) {
        throw new RangeError("Cholesky input must contain only finite values.");
      }
      if (Math.abs(matrix[row][column] - matrix[column][row]) > 1e-10) {
        throw new RangeError("Cholesky input must be symmetric.");
      }
    }
  }
  const standard = choleskyFactor(matrix, 0);
  if (standard) return { L: standard, jitterApplied: 0 };

  for (const jitter of [1e-10, 1e-8, 1e-6, 1e-4]) {
    const lower = choleskyFactor(matrix, jitter);
    if (lower) return { L: lower, jitterApplied: jitter };
  }
  throw new RangeError("Matrix is not positive-definite after diagonal jitter.");
}

function mean(values: number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function quantile(values: number[], probability: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  const position = (sorted.length - 1) * probability;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const fraction = position - lower;
  return (sorted[lower] ?? 0) * (1 - fraction) +
    (sorted[upper] ?? 0) * fraction;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function standardNormal(random: () => number): number {
  const u1 = Math.max(random(), 1e-12);
  const u2 = random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function historicalMaxDrawdown(logReturns: number[]): number {
  let equity = 1;
  let peak = 1;
  let maxDrawdown = 0;
  for (const value of logReturns) {
    equity *= Math.exp(value);
    if (!Number.isFinite(equity)) {
      throw new RangeError("Historical equity curve became non-finite.");
    }
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, 1 - equity / peak);
  }
  return maxDrawdown;
}

export function runPortfolioAnalysis(
  input: PortfolioAnalysisInput,
): PortfolioAnalysisResult {
  const { symbols, weights, alignedPrices, riskFreeRateAnnual } = input;
  const horizonYears = toHorizonYears(input.horizon);
  if (symbols.length === 0 || symbols.length !== weights.length ||
    symbols.length !== alignedPrices.length) {
    throw new RangeError("Symbols, weights, and price series must have matching lengths.");
  }
  if (!weights.every((weight) => Number.isFinite(weight) && weight >= 0) ||
    Math.abs(weights.reduce((total, weight) => total + weight, 0) - 1) > 1e-4) {
    throw new RangeError("Weights must be finite, non-negative, and sum to 1.");
  }
  if (!Number.isFinite(riskFreeRateAnnual)) {
    throw new RangeError("Risk-free rate must be finite.");
  }
  const sampleDays = alignedPrices[0]?.length ?? 0;
  if (sampleDays < MIN_SAMPLE_DAYS) {
    throw new QuantEngineError(
      "INSUFFICIENT_OVERLAP",
      `At least ${MIN_SAMPLE_DAYS} shared price observations are required; received ${sampleDays}.`,
    );
  }
  if (alignedPrices.some((prices) =>
    prices.length !== sampleDays ||
    prices.some((price) => !Number.isFinite(price) || price <= 0),
  )) {
    throw new RangeError("Aligned prices must be equal-length positive finite series.");
  }

  const assetReturns = alignedPrices.map((prices) =>
    prices.slice(1).map((price, index) => {
      const previous = prices[index];
      if (previous === undefined) {
        throw new RangeError("Price series lost an observation during return calculation.");
      }
      const result = Math.log(price / previous);
      if (!Number.isFinite(result)) {
        throw new RangeError("Price series produced a non-finite log return.");
      }
      return result;
    }),
  );
  const observationCount = sampleDays - 1;
  const means = assetReturns.map(mean);
  const annualizedMeanReturns = means.map((value) => value * ANN);
  if (!annualizedMeanReturns.every(Number.isFinite)) {
    throw new RangeError("Price series produced a non-finite annualized mean.");
  }
  const covariance: number[][] = assetReturns.map((returns, row) =>
    assetReturns.map((otherReturns, column) => {
      let sum = 0;
      for (let index = 0; index < observationCount; index += 1) {
        sum += (returns[index] - means[row]) *
          (otherReturns[index] - means[column]);
      }
      const value = (sum / (observationCount - 1)) * ANN;
      if (!Number.isFinite(value)) {
        throw new RangeError("Price series produced a non-finite covariance.");
      }
      return value;
    }),
  );
  const driftP = weights.reduce(
    (total, weight, index) => total + weight * annualizedMeanReturns[index],
    0,
  );
  const varianceP = weights.reduce((sum, leftWeight, row) =>
    sum + weights.reduce(
      (innerSum, rightWeight, column) =>
        innerSum + leftWeight * rightWeight * covariance[row][column],
      0,
    ),
  0);
  if (!Number.isFinite(driftP) || !Number.isFinite(varianceP)) {
    throw new RangeError("Portfolio statistics are non-finite.");
  }
  const sigmaP = Math.sqrt(Math.max(0, varianceP));
  const sharpe = sigmaP > 0 ? (driftP - riskFreeRateAnnual) / sigmaP : 0;

  const portfolioReturns = Array.from({ length: observationCount }, (_, time) =>
    weights.reduce(
      (total, weight, asset) => total + weight * assetReturns[asset][time],
      0,
    ),
  );
  const dailyTarget = riskFreeRateAnnual / ANN;
  const downsideDeviation = Math.sqrt(
    mean(portfolioReturns.map((value) => Math.min(value - dailyTarget, 0) ** 2)) * ANN,
  );
  const sortino = downsideDeviation > 0
    ? (driftP - riskFreeRateAnnual) / downsideDeviation
    : 0;
  const fifthPercentile = quantile(portfolioReturns, 0.05);
  const tailReturns = portfolioReturns.filter((value) => value <= fifthPercentile);
  const cvar95Daily = tailReturns.length > 0
    ? -mean(tailReturns)
    : -fifthPercentile;

  const { L, jitterApplied } = choleskyWithJitter(covariance);
  const paths = input.paths ?? 1000;
  if (!Number.isInteger(paths) || paths < 1) {
    throw new RangeError("Monte Carlo paths must be a positive integer.");
  }
  const seed = input.seed ?? 20261213;
  if (!Number.isInteger(seed) || !Number.isFinite(seed)) {
    throw new RangeError("Monte Carlo seed must be a finite integer.");
  }
  const random = mulberry32(seed);
  const stepsPerYear = horizonYears <= 5 ? ANN : 52;
  const totalSteps = Math.max(21, Math.round(horizonYears * stepsPerYear));
  const dt = horizonYears / totalSteps;
  const terminalValues: number[] = [];
  const maxDrawdowns: number[] = [];

  for (let path = 0; path < paths; path += 1) {
    const assetValues = Array<number>(symbols.length).fill(1);
    let portfolioValue = 1;
    let peak = 1;
    let maxDrawdown = 0;
    for (let step = 0; step < totalSteps; step += 1) {
      const z = Array.from({ length: symbols.length }, () => standardNormal(random));
      const correlated = L.map((row) =>
        row.reduce((sum, coefficient, index) => sum + coefficient * z[index], 0),
      );
      for (let asset = 0; asset < symbols.length; asset += 1) {
        const variance = covariance[asset][asset];
        assetValues[asset] = assetValues[asset] * Math.exp(
          (annualizedMeanReturns[asset] - 0.5 * variance) * dt +
          Math.sqrt(dt) * correlated[asset],
        );
        if (!Number.isFinite(assetValues[asset])) {
          throw new RangeError("Monte Carlo path produced a non-finite asset value.");
        }
      }
      portfolioValue = weights.reduce(
        (total, weight, asset) => total + weight * assetValues[asset],
        0,
      );
      if (!Number.isFinite(portfolioValue)) {
        throw new RangeError("Monte Carlo path produced a non-finite portfolio value.");
      }
      peak = Math.max(peak, portfolioValue);
      maxDrawdown = Math.max(maxDrawdown, 1 - portfolioValue / peak);
    }
    terminalValues.push(portfolioValue);
    maxDrawdowns.push(maxDrawdown);
  }

  return {
    annualizedMeanReturns,
    annualizedCovariance: covariance,
    driftP,
    sigmaP,
    sharpe,
    sortino,
    historicalMaxDrawdown: historicalMaxDrawdown(portfolioReturns),
    var95Daily: -fifthPercentile,
    cvar95Daily,
    terminalQuantiles: {
      p10: quantile(terminalValues, 0.1),
      p25: quantile(terminalValues, 0.25),
      p50: quantile(terminalValues, 0.5),
      p75: quantile(terminalValues, 0.75),
      p90: quantile(terminalValues, 0.9),
    },
    drawdownQuantiles: {
      p50: quantile(maxDrawdowns, 0.5),
      p95: quantile(maxDrawdowns, 0.95),
    },
    jitterApplied,
    sampleDays,
    horizonExceedsSample: horizonYears > sampleDays / ANN,
  };
}
