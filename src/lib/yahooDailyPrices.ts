export type DailyPriceBar = { date: string; close: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function fetchYahooDailyPrices(
  symbol: string,
): Promise<DailyPriceBar[]> {
  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`,
  );
  url.searchParams.set("range", "5y");
  url.searchParams.set("interval", "1d");
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`Yahoo Finance returned HTTP ${response.status} for ${symbol}.`);
  }
  const payload: unknown = await response.json();
  if (!isRecord(payload) || !isRecord(payload.chart) || !Array.isArray(payload.chart.result)) {
    throw new Error(`Yahoo Finance returned an invalid chart for ${symbol}.`);
  }
  const result = payload.chart.result[0];
  if (!isRecord(result)) {
    throw new Error(`Yahoo Finance returned no observations for ${symbol}.`);
  }
  const timestamps: unknown[] = Array.isArray(result.timestamp) ? result.timestamp : [];
  const indicators = isRecord(result.indicators) ? result.indicators : null;
  const quotes: unknown[] = indicators && Array.isArray(indicators.quote) ? indicators.quote : [];
  const quote = isRecord(quotes[0]) ? quotes[0] : null;
  const closes: unknown[] = quote && Array.isArray(quote.close) ? quote.close : [];
  const bars: DailyPriceBar[] = [];
  for (let index = 0; index < timestamps.length; index += 1) {
    const timestamp = timestamps[index];
    const close = closes[index];
    if (typeof timestamp !== "number" || !Number.isFinite(timestamp) ||
      typeof close !== "number" || !Number.isFinite(close) || close <= 0) {
      continue;
    }
    bars.push({
      date: new Date(timestamp * 1000).toISOString().slice(0, 10),
      close,
    });
  }
  return bars.sort((left, right) => left.date.localeCompare(right.date));
}
