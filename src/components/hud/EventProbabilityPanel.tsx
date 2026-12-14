"use client";

import { useState } from "react";
import type { EventProbabilityResponse } from "@/lib/quantTypes";

function isEventProbabilityResponse(value: unknown): value is EventProbabilityResponse {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.symbol === "string" &&
    typeof record.targetMovePct === "number" &&
    typeof record.horizonDays === "number" &&
    typeof record.sampleSize === "number" &&
    typeof record.empiricalProbability === "number" &&
    typeof record.studentTProbability === "number" &&
    typeof record.normalProbability === "number" &&
    (typeof record.degreesOfFreedom === "number" || record.degreesOfFreedom === null) &&
    typeof record.skewness === "number" &&
    typeof record.excessKurtosis === "number" &&
    (typeof record.volRegimeRatio === "number" || record.volRegimeRatio === null);
}

function percent(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

export default function EventProbabilityPanel() {
  const [symbol, setSymbol] = useState("");
  const [targetMove, setTargetMove] = useState("");
  const [horizonDays, setHorizonDays] = useState("");
  const [result, setResult] = useState<EventProbabilityResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const calculate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setResult(null);
    if (!symbol.trim() || targetMove.trim() === "" || horizonDays.trim() === "" ||
      Number(targetMove) === 0 || !Number.isFinite(Number(targetMove)) ||
      !Number.isInteger(Number(horizonDays))) {
      setError("Enter a ticker, target percentage, and whole-number horizon in days.");
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        symbol: symbol.trim(),
        targetMovePct: targetMove,
        horizonDays,
      });
      const response = await fetch(`/api/quant/event-probability?${params.toString()}`);
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = typeof payload === "object" && payload !== null &&
          "error" in payload && typeof payload.error === "string"
          ? payload.error
          : `Probability request failed (${response.status}).`;
        throw new Error(message);
      }
      if (!isEventProbabilityResponse(payload)) {
        throw new Error("Event probability response was invalid.");
      }
      setResult(payload);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Probability analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-label="Event probability analysis" className="mb-4 border border-[#1F1F1F] bg-[#050505] p-3">
      <header className="mb-2">
        <p className="font-mono text-[8px] tracking-[0.12em] text-violet-300">DISTRIBUTION COMPARISON</p>
        <h2 className="mt-1 text-[10px] text-slate-200">EVENT PROBABILITY // HISTORICAL TAILS</h2>
      </header>
      <form onSubmit={(event) => void calculate(event)} className="grid gap-2 sm:grid-cols-4">
        <input aria-label="Ticker symbol" value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="Ticker" className="h-8 min-w-0 border border-[#1F1F1F] bg-black px-2 font-mono text-[9px] text-slate-100 outline-none focus:border-violet-400/40" />
        <input aria-label="Target move percentage" type="text" inputMode="decimal" value={targetMove} onChange={(event) => setTargetMove(event.target.value)} placeholder="Absolute move %" className="h-8 min-w-0 border border-[#1F1F1F] bg-black px-2 font-mono text-[9px] text-slate-100 outline-none focus:border-violet-400/40" />
        <input aria-label="Horizon days" type="number" min={1} max={1260} step={1} value={horizonDays} onChange={(event) => setHorizonDays(event.target.value)} placeholder="Horizon days" className="h-8 min-w-0 border border-[#1F1F1F] bg-black px-2 font-mono text-[9px] text-slate-100 outline-none focus:border-violet-400/40" />
        <button type="submit" disabled={loading} className="h-8 border border-violet-400/30 font-mono text-[8px] text-violet-200 disabled:opacity-50">
          {loading ? "CALCULATING…" : "CALCULATE"}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 font-mono text-[8px] text-rose-200">{error}</p>}
      {result && (
        <div className="mt-3 border-t border-[#1F1F1F] pt-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["EMPIRICAL", result.empiricalProbability],
              ["STUDENT-t", result.studentTProbability],
              ["NORMAL", result.normalProbability],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <p className="font-mono text-[7px] text-slate-600">{label}</p>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-slate-100">{percent(Number(value))}</p>
              </div>
            ))}
            <div>
              <p className="font-mono text-[7px] text-slate-600">VOL REGIME // 30D / 252D</p>
              <p className="mt-1 font-mono text-[10px] tabular-nums text-slate-100">{result.volRegimeRatio?.toFixed(2) ?? "—"}</p>
            </div>
          </div>
          <p className="mt-2 font-mono text-[7px] leading-relaxed text-slate-500">
            N={result.sampleSize} // SKEW {result.skewness.toFixed(3)} // EXCESS KURTOSIS {result.excessKurtosis.toFixed(3)} // t DF {result.degreesOfFreedom?.toFixed(2) ?? "NORMAL LIMIT"}
          </p>
        </div>
      )}
    </section>
  );
}
