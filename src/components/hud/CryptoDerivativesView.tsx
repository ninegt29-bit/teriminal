"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, RefreshCw, Search } from "lucide-react";
import { getCryptoDerivatives } from "@/services/clientFeeds";
import type { DerivativesResponse } from "@/types/intelligence";

const emptyData: DerivativesResponse = {
  globalMarketCapUsd: null,
  bitcoinDominancePercent: null,
  contracts: [
    { symbol: "BTCUSDT", fundingRate: null, openInterest: null, nextFundingTime: null },
    { symbol: "ETHUSDT", fundingRate: null, openInterest: null, nextFundingTime: null },
  ],
  gainers: [],
  losers: [],
  source: "COINGECKO / OKX SWAPS",
  live: false,
  updatedAt: "",
};

function formatCompactUsd(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatOpenInterest(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatFunding(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(4)}%`;
}

function formatBasis(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(4)}%`;
}

function formatNextFunding(timestamp: number | null) {
  if (timestamp === null || !Number.isFinite(timestamp) || timestamp <= 0) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp)) + " UTC";
}

export default function CryptoDerivativesView() {
  const [data, setData] = useState<DerivativesResponse>(emptyData);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [coinFilter, setCoinFilter] = useState("");

  const visibleContracts = useMemo(() => {
    const query = coinFilter.trim().toUpperCase();
    return data.contracts
      .filter((contract) => !query || contract.symbol.includes(query))
      .sort((left, right) => (right.volume24hUsd ?? 0) - (left.volume24hUsd ?? 0));
  }, [coinFilter, data.contracts]);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    const refresh = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const response = await getCryptoDerivatives(request.signal);
        if (active) setData(response);
      } catch (error) {
        if (!active || request.signal.aborted) return;
        setData((current) => ({
          ...current,
          live: false,
          notice: error instanceof Error ? error.message : "Crypto derivatives data is unavailable.",
        }));
      } finally {
        if (active && controller === request) setLoading(false);
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, [refreshKey]);

  return (
    <section aria-label="Crypto derivatives dashboard" className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-8 pt-4 sm:px-5 lg:px-7">
      <div className="mx-auto max-w-[1600px]">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1F1F1F] pb-4">
          <div>
            <p className="font-mono text-[8px] tracking-[0.16em] text-violet-300">DIGITAL ASSET MARKETS // PERPETUALS</p>
            <h1 className="mt-1 text-[16px] font-medium text-slate-100">CRYPTO DERIVATIVES</h1>
          </div>
          <div className={`flex items-center gap-2 font-mono text-[8px] ${data.live ? "text-emerald-300" : "text-amber-300"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${data.live ? "bg-emerald-400" : "bg-amber-400"}`} />
            {loading ? "CONNECTING" : data.live ? "LIVE / PARTIAL" : "STALE / UNAVAILABLE"}
            <button type="button" onClick={() => setRefreshKey((key) => key + 1)} title="Refresh derivatives data" className="ml-1 text-slate-500 hover:text-slate-200">
              <RefreshCw size={10} />
            </button>
          </div>
        </header>

        {data.notice && (
          <p className="mt-3 border border-amber-400/20 bg-[#050505] px-3 py-2 font-mono text-[8px] leading-relaxed text-amber-200/80">
            {data.notice}
          </p>
        )}

        <section aria-label="Global crypto market summary" className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatCard label="GLOBAL MARKET CAP" value={formatCompactUsd(data.globalMarketCapUsd)} source="COINGECKO" />
          <StatCard
            label="BTC DOMINANCE"
            value={data.bitcoinDominancePercent === null ? "—" : `${data.bitcoinDominancePercent.toFixed(2)}%`}
            source="COINGECKO"
          />
          {(["BTCUSDT", "ETHUSDT"] as const).map((symbol) => {
            const contract = data.contracts.find((item) => item.symbol === symbol);
            return (
              <StatCard
                key={symbol}
                label={`${symbol.slice(0, -4)} FUNDING`}
                value={formatFunding(contract?.fundingRate ?? null)}
                source="OKX SWAP"
              />
            );
          })}
        </section>

        <div className="mt-4 grid grid-cols-12 items-start gap-3">
          <section className="col-span-12 min-w-0 border border-[#1F1F1F] lg:col-span-8">
            <header className="border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
              <p className="font-mono text-[8px] tracking-[0.14em] text-sky-300">OKX // USDT PERPETUAL SWAPS</p>
              <h2 className="mt-1 text-[12px] font-medium text-slate-100">FUNDING RATE &amp; OPEN INTEREST</h2>
            </header>
            <div className="border-b border-[#1F1F1F] px-3 py-2">
              <label className="flex items-center gap-2 border border-[#1F1F1F] bg-black px-2 py-1.5">
                <Search size={11} className="shrink-0 text-slate-600" />
                <input
                  type="search"
                  value={coinFilter}
                  onChange={(event) => setCoinFilter(event.target.value)}
                  placeholder="Filter coin..."
                  aria-label="Filter perpetual contracts by coin"
                  className="w-full bg-transparent font-mono text-[8px] text-slate-200 outline-none placeholder:text-slate-600"
                />
              </label>
            </div>
            <div className="custom-scrollbar max-h-[560px] overflow-y-auto overflow-x-auto">
              <div className="min-w-[430px]">
                <div className="grid grid-cols-[minmax(90px,1fr)_84px_90px_95px_100px] gap-2 border-b border-[#1F1F1F] px-3 py-2 font-mono text-[7px] tracking-[0.08em] text-slate-600">
                  <span>CONTRACT</span><span className="text-right">FUNDING / BASIS</span><span className="text-right">OPEN INTEREST</span><span className="text-right">24H VOLUME</span><span className="text-right">NEXT UTC</span>
                </div>
                {visibleContracts.map((contract) => {
                  const fundingRate = contract.fundingRate;
                  return (
                    <div key={contract.symbol} className="grid grid-cols-[minmax(90px,1fr)_84px_90px_95px_100px] items-center gap-2 border-b border-[#1F1F1F]/70 px-3 py-3 last:border-0">
                      <div>
                        <p className="font-mono text-[10px] text-slate-200">{contract.symbol.replace(/USDT$/, "-USDT-SWAP")}</p>
                        <p className="mt-1 font-mono text-[7px] text-slate-600">{contract.lastPriceUsd ? formatCompactUsd(contract.lastPriceUsd) : "USDT PERPETUAL"}</p>
                      </div>
                      <div className="text-right">
                        <span className={`font-mono text-[9px] tabular-nums ${
                          fundingRate === null
                            ? contract.basisPercent === null || contract.basisPercent === undefined ? "text-slate-500" : "text-sky-300"
                            : fundingRate > 0 ? "text-emerald-300" : fundingRate < 0 ? "text-rose-300" : "text-slate-300"
                        }`}>
                          {fundingRate === null ? formatBasis(contract.basisPercent) : formatFunding(fundingRate)}
                        </span>
                        <span className="block font-mono text-[6px] text-slate-600">
                          {fundingRate === null
                            ? contract.basisPercent === null || contract.basisPercent === undefined ? "NO DATA" : "BASIS EST."
                            : "FUNDING"}
                        </span>
                      </div>
                      <span className="text-right font-mono text-[9px] tabular-nums text-slate-200">
                        {formatOpenInterest(contract.openInterest)}
                      </span>
                      <span className="text-right font-mono text-[8px] tabular-nums text-slate-300">
                        {formatCompactUsd(contract.volume24hUsd ?? null)}
                      </span>
                      <span className="text-right font-mono text-[8px] tabular-nums text-slate-500">
                        {formatNextFunding(contract.nextFundingTime)}
                      </span>
                    </div>
                  );
                })}
                {visibleContracts.length === 0 && (
                  <p className="px-3 py-6 text-center font-mono text-[8px] text-slate-600">
                    {data.contracts.length === 0 ? "PERPETUAL TICKERS UNAVAILABLE" : "NO CONTRACTS MATCH THIS FILTER"}
                  </p>
                )}
              </div>
            </div>
            <p className="border-t border-[#1F1F1F] px-3 py-2 font-mono text-[7px] leading-relaxed text-slate-600">
              Live funding is requested for the 15 highest-turnover swaps. Remaining rows show the mark-to-index basis estimate where available; basis is not a funding-rate forecast. Open interest uses OKX-reported swap contract units.
            </p>
          </section>

          <aside className="col-span-12 min-w-0 border border-[#1F1F1F] lg:col-span-4">
            <header className="border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
              <p className="font-mono text-[8px] tracking-[0.14em] text-violet-300">COINGECKO // TOP 100 BY MARKET CAP</p>
              <h2 className="mt-1 text-[12px] font-medium text-slate-100">TOP MOVERS 24H</h2>
            </header>
            <div className="grid grid-cols-2 divide-x divide-[#1F1F1F]">
              <MoverList title="GAINERS" movers={data.gainers} positive />
              <MoverList title="LOSERS" movers={data.losers} positive={false} />
            </div>
          </aside>
        </div>

        <p className="mt-3 text-right font-mono text-[7px] text-slate-600">
          SOURCE: {data.source}{data.updatedAt ? ` // UPDATED ${new Date(data.updatedAt).toLocaleTimeString("en-GB", { timeZone: "UTC", hour12: false })} UTC` : ""}
        </p>
      </div>
    </section>
  );
}

function StatCard({ label, value, source }: { label: string; value: string; source: string }) {
  return (
    <article className="min-w-0 border border-[#1F1F1F] bg-[#050505] px-3 py-3">
      <p className="truncate font-mono text-[7px] tracking-[0.12em] text-slate-500">{label}</p>
      <p className="mt-2 truncate font-mono text-[15px] tabular-nums text-slate-100">{value}</p>
      <p className="mt-1 font-mono text-[7px] text-slate-700">{source}</p>
    </article>
  );
}

function MoverList({
  title,
  movers,
  positive,
}: {
  title: string;
  movers: DerivativesResponse["gainers"];
  positive: boolean;
}) {
  return (
    <section className="min-w-0">
      <h3 className={`border-b border-[#1F1F1F] px-2.5 py-2 font-mono text-[7px] tracking-[0.12em] ${positive ? "text-emerald-300" : "text-rose-300"}`}>
        {title}
      </h3>
      <div className="divide-y divide-[#1F1F1F]">
        {movers.map((mover) => (
          <div key={mover.id} className="flex min-w-0 items-center justify-between gap-1 px-2.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[9px] text-slate-200">{mover.name}</p>
              <p className="mt-0.5 font-mono text-[7px] text-slate-600">{mover.symbol} · {formatCompactUsd(mover.priceUsd)}</p>
            </div>
            <span className={`flex shrink-0 items-center font-mono text-[8px] tabular-nums ${mover.changePercent24h >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
              {mover.changePercent24h >= 0 ? <ArrowUpRight size={9} /> : <ArrowDownRight size={9} />}
              {mover.changePercent24h > 0 ? "+" : ""}{mover.changePercent24h.toFixed(2)}%
            </span>
          </div>
        ))}
        {movers.length === 0 && (
          <p className="px-2.5 py-5 font-mono text-[7px] leading-relaxed text-slate-600">PROVIDER DATA UNAVAILABLE</p>
        )}
      </div>
    </section>
  );
}
