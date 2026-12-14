"use client";

import { useState } from "react";
import type { HorizonSpec } from "@/lib/quantEngine";
import type { PortfolioApiResponse } from "@/lib/quantTypes";

function isPortfolioResponse(value: unknown): value is PortfolioApiResponse {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  const isNumber = (item: unknown) => typeof item === "number" && Number.isFinite(item);
  const symbols: unknown[] = Array.isArray(record.symbols) ? record.symbols : [];
  const means: unknown[] = Array.isArray(record.annualizedMeanReturns)
    ? record.annualizedMeanReturns
    : [];
  const covariance: unknown[] = Array.isArray(record.annualizedCovariance)
    ? record.annualizedCovariance
    : [];
  const dateRange = typeof record.dateRange === "object" && record.dateRange !== null
    ? record.dateRange as Record<string, unknown>
    : null;
  const terminal = typeof record.terminalQuantiles === "object" && record.terminalQuantiles !== null
    ? record.terminalQuantiles as Record<string, unknown>
    : null;
  const drawdown = typeof record.drawdownQuantiles === "object" && record.drawdownQuantiles !== null
    ? record.drawdownQuantiles as Record<string, unknown>
    : null;
  return symbols.length > 0 &&
    symbols.every((symbol) => typeof symbol === "string") &&
    means.length === symbols.length && means.every(isNumber) &&
    covariance.length === symbols.length &&
    covariance.every((row) => Array.isArray(row) && row.length === symbols.length && row.every(isNumber)) &&
    dateRange !== null && typeof dateRange.start === "string" && typeof dateRange.end === "string" &&
    isNumber(record.driftP) && isNumber(record.sigmaP) &&
    isNumber(record.sharpe) && isNumber(record.sortino) &&
    isNumber(record.historicalMaxDrawdown) && isNumber(record.var95Daily) &&
    isNumber(record.cvar95Daily) && isNumber(record.jitterApplied) &&
    isNumber(record.sampleDays) && typeof record.horizonExceedsSample === "boolean" &&
    terminal !== null &&
    ["p10", "p25", "p50", "p75", "p90"].every((key) => isNumber(terminal[key])) &&
    drawdown !== null && isNumber(drawdown.p50) && isNumber(drawdown.p95);
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

export default function QuantLabView() {
  const [symbolsInput, setSymbolsInput] = useState("");
  const [weightsInput, setWeightsInput] = useState("");
  const [horizonValue, setHorizonValue] = useState("1");
  const [horizonUnit, setHorizonUnit] = useState<HorizonSpec["unit"]>("MONTHS");
  const [riskFreeInput, setRiskFreeInput] = useState("");
  const [result, setResult] = useState<PortfolioApiResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const runAnalysis = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setResult(null);
    const symbols = symbolsInput.split(",").map((symbol) => symbol.trim()).filter(Boolean);
    const rawWeights = weightsInput.split(",").map((weight) => weight.trim());
    const weights = rawWeights.map(Number);
    const value = Number(horizonValue);
    const riskFreeRateAnnual = Number(riskFreeInput);
    if (symbols.length === 0 || rawWeights.some((weight) => weight === "") ||
      symbols.length !== weights.length ||
      !weights.every((weight) => Number.isFinite(weight) && weight >= 0) ||
      Math.abs(weights.reduce((sum, weight) => sum + weight, 0) - 1) > 1e-4) {
      setError("Enter unique symbols and matching non-negative weights that sum to 1.");
      return;
    }
    if (!Number.isFinite(value) ||
      (horizonUnit === "MONTHS" ? value < 1 || value > 360 : value < 1 / 12 || value > 30)) {
      setError("Horizon must be between 1 month and 30 years.");
      return;
    }
    if (riskFreeInput.trim() === "" || !Number.isFinite(riskFreeRateAnnual)) {
      setError("Enter a finite annual risk-free rate as a decimal.");
      return;
    }

    setLoading(true);
    try {
      const horizon: HorizonSpec = { value, unit: horizonUnit };
      const response = await fetch("/api/quant/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbols, weights, horizon, riskFreeRateAnnual }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = typeof payload === "object" && payload !== null &&
          "error" in payload && typeof payload.error === "string"
          ? payload.error
          : `Portfolio analysis failed (${response.status}).`;
        throw new Error(message);
      }
      if (!isPortfolioResponse(payload)) {
        throw new Error("Portfolio analysis response was invalid.");
      }
      setResult(payload);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Portfolio analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-20 pt-4 md:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-4 border-b border-[#1F1F1F] pb-3">
          <p className="font-mono text-[8px] tracking-[0.16em] text-sky-300">DETERMINISTIC MONTE CARLO // 252 TRADING DAYS</p>
          <h1 className="mt-1 text-[16px] font-medium text-slate-100">QUANT LAB</h1>
          <p className="mt-1 max-w-3xl font-mono text-[8px] leading-relaxed text-slate-500">
            Historical Yahoo Finance closes, inner-joined on UTC dates. Results are statistical estimates, not forecasts.
          </p>
        </header>

        <form onSubmit={(event) => void runAnalysis(event)} className="grid gap-3 border border-[#1F1F1F] bg-[#050505] p-3 md:grid-cols-2">
          <label className="font-mono text-[8px] text-slate-500">
            TICKERS // COMMA SEPARATED
            <input
              value={symbolsInput}
              onChange={(event) => setSymbolsInput(event.target.value)}
              placeholder="BTC-USD, ^GSPC"
              className="mt-1 h-9 w-full border border-[#1F1F1F] bg-black px-2 text-[10px] text-slate-100 outline-none focus:border-sky-400/40"
            />
          </label>
          <label className="font-mono text-[8px] text-slate-500">
            WEIGHTS // SAME ORDER, SUM TO 1
            <input
              value={weightsInput}
              onChange={(event) => setWeightsInput(event.target.value)}
              placeholder="Enter one decimal weight per ticker"
              className="mt-1 h-9 w-full border border-[#1F1F1F] bg-black px-2 text-[10px] text-slate-100 outline-none focus:border-sky-400/40"
            />
          </label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <label className="font-mono text-[8px] text-slate-500">
              HORIZON VALUE
              <input
                type="text"
                inputMode="decimal"
                value={horizonValue}
                onChange={(event) => setHorizonValue(event.target.value)}
                className="mt-1 h-9 w-full border border-[#1F1F1F] bg-black px-2 font-mono text-[10px] text-slate-100 outline-none focus:border-sky-400/40"
              />
            </label>
            <fieldset>
              <legend className="font-mono text-[8px] text-slate-500">UNIT</legend>
              <div className="mt-1 flex h-9 border border-[#1F1F1F]">
                {(["MONTHS", "YEARS"] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    aria-pressed={horizonUnit === unit}
                    onClick={() => {
                      const current = Number(horizonValue);
                      if (Number.isFinite(current)) {
                        const years = horizonUnit === "MONTHS" ? current / 12 : current;
                        setHorizonValue(String(unit === "MONTHS" ? years * 12 : years));
                      }
                      setHorizonUnit(unit);
                    }}
                    className={`px-2 font-mono text-[8px] ${horizonUnit === unit ? "bg-sky-400/10 text-sky-200" : "text-slate-500"}`}
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <label className="font-mono text-[8px] text-slate-500">
            ANNUAL RISK-FREE RATE // DECIMAL
            <input
              type="text"
              inputMode="decimal"
              value={riskFreeInput}
              onChange={(event) => setRiskFreeInput(event.target.value)}
              placeholder="Enter rate"
              className="mt-1 h-9 w-full border border-[#1F1F1F] bg-black px-2 font-mono text-[10px] text-slate-100 outline-none focus:border-sky-400/40"
            />
          </label>
          <button type="submit" disabled={loading} className="h-9 border border-sky-400/30 bg-sky-400/5 font-mono text-[9px] tracking-[0.1em] text-sky-200 disabled:opacity-50 md:col-span-2">
            {loading ? "FETCHING HISTORICAL PRICES…" : "RUN PORTFOLIO ANALYSIS"}
          </button>
        </form>

        {error && <p role="alert" className="mt-3 border border-rose-400/20 bg-[#050505] px-3 py-2 font-mono text-[9px] text-rose-200">{error}</p>}
        {result && (
          <section aria-label="Portfolio analysis results" className="mt-4 border border-[#1F1F1F] bg-[#050505] p-3">
            <div className="flex flex-wrap justify-between gap-2 border-b border-[#1F1F1F] pb-2 font-mono text-[8px] text-slate-500">
              <span>{result.symbols.join(" / ")}</span>
              <span>{result.dateRange.start} — {result.dateRange.end} // {result.sampleDays} SHARED SESSIONS</span>
            </div>
            {result.horizonExceedsSample && (
              <p className="mt-2 font-mono text-[8px] text-amber-200">HORIZON EXCEEDS THE OBSERVED HISTORY.</p>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {[
                ["ANNUAL DRIFT", formatPercent(result.driftP)],
                ["ANNUAL VOLATILITY", formatPercent(result.sigmaP)],
                ["SHARPE", result.sharpe.toFixed(3)],
                ["SORTINO", result.sortino.toFixed(3)],
                ["HISTORICAL MAX DRAWDOWN", formatPercent(result.historicalMaxDrawdown)],
                ["DAILY VAR 95%", formatPercent(result.var95Daily)],
                ["DAILY CVAR 95%", formatPercent(result.cvar95Daily)],
                ["COVARIANCE JITTER", String(result.jitterApplied)],
              ].map(([label, value]) => (
                <div key={label} className="border border-[#1F1F1F] p-2">
                  <dt className="font-mono text-[7px] text-slate-600">{label}</dt>
                  <dd className="mt-1 font-mono text-[11px] tabular-nums text-slate-100">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 font-mono text-[8px] text-slate-500">TERMINAL VALUE QUANTILES // INITIAL VALUE = 1</p>
                <div className="flex flex-wrap gap-2 font-mono text-[8px] text-slate-300">
                  {Object.entries(result.terminalQuantiles).map(([label, value]) => <span key={label}>{label.toUpperCase()} {value.toFixed(3)}</span>)}
                </div>
              </div>
              <div>
                <p className="mb-1 font-mono text-[8px] text-slate-500">MAX DRAWDOWN QUANTILES</p>
                <div className="flex gap-3 font-mono text-[8px] text-slate-300">
                  <span>P50 {formatPercent(result.drawdownQuantiles.p50)}</span>
                  <span>P95 {formatPercent(result.drawdownQuantiles.p95)}</span>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
