"use client";

import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type {
  MarketQuote,
  PredictionMarket,
} from "@/types/intelligence";
import { formatPrice, Sparkline } from "@/components/hud/MarketsPanel";
import EventProbabilityPanel from "@/components/hud/EventProbabilityPanel";

type Props = {
  quotes: MarketQuote[];
  source: string;
  live: boolean;
  notice?: string;
  predictions: PredictionMarket[];
  predictionSource: string;
  predictionNotice?: string;
};

type FearGreedData = {
  value: number | null;
  classification: string | null;
  source: string;
  notice?: string;
};

function isFearGreedData(value: unknown): value is FearGreedData {
  return (
    typeof value === "object" &&
    value !== null &&
    "value" in value &&
    (typeof value.value === "number" || value.value === null) &&
    (value.value === null || (value.value >= 0 && value.value <= 100)) &&
    "classification" in value &&
    (typeof value.classification === "string" || value.classification === null) &&
    "source" in value &&
    typeof value.source === "string" &&
    (!("notice" in value) || typeof value.notice === "string")
  );
}

function formatCurrency(value: number, currency: "USD" | "IDR") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "IDR" ? 0 : 2,
  }).format(value);
}

function convertInput(input: string, quotes: MarketQuote[]) {
  const parsed = input.trim().match(/^([\d,.]+)\s*(.*?)$/);
  if (!parsed) return { error: "Use a value such as 1 BTC, 1000 USD, or 10 oz Gold." };

  const amount = Number(parsed[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "Enter a positive amount." };
  }

  const asset = parsed[2].trim().toLowerCase().replace(/\s+/g, " ");
  const fxRate = quotes.find((quote) => quote.symbol === "IDR=X")?.price;
  let usdValue: number;
  let idrValue: number | null = null;

  if (["usd", "us dollar", "us dollars", "$"].includes(asset)) {
    usdValue = amount;
  } else if (["idr", "rupiah", "rp"].includes(asset)) {
    if (!fxRate || fxRate <= 0) {
      return { error: "USD/IDR quote is unavailable; IDR conversion cannot be calculated." };
    }
    idrValue = amount;
    usdValue = amount / fxRate;
  } else {
    const unitPrice = asset === "btc" || asset === "bitcoin"
      ? quotes.find((quote) => quote.symbol === "BTC-USD")?.price
      : ["oz gold", "gold", "gold oz", "oz", "troy oz", "oz t gold"].includes(asset)
        ? quotes.find((quote) => quote.symbol === "GC=F")?.price
        : null;
    if (!unitPrice || unitPrice <= 0) {
      return {
        error: asset
          ? "Supported units: BTC, USD, IDR, and oz Gold. Required live quotes may be unavailable."
          : "Include an asset unit, for example 1 BTC or 1000 USD.",
      };
    }
    usdValue = amount * unitPrice;
  }

  return {
    usdValue,
    idrValue: idrValue ?? (fxRate && fxRate > 0 ? usdValue * fxRate : null),
  };
}

const marketGroups: {
  title: string;
  category: MarketQuote["category"];
  instruments: Array<{ symbol: string; name: string }>;
}[] = [
  {
    title: "ENERGY",
    category: "ENERGY",
    instruments: [
      { symbol: "CL=F", name: "WTI Crude Oil" },
      { symbol: "BZ=F", name: "Brent Crude" },
      { symbol: "NG=F", name: "Natural Gas" },
    ],
  },
  {
    title: "METALS",
    category: "METALS",
    instruments: [
      { symbol: "GC=F", name: "Gold" },
      { symbol: "SI=F", name: "Silver" },
      { symbol: "HG=F", name: "Copper" },
    ],
  },
  {
    title: "US EQUITIES & RATES",
    category: "EQUITIES & RATES",
    instruments: [
      { symbol: "^GSPC", name: "S&P 500" },
      { symbol: "^NDX", name: "Nasdaq 100" },
      { symbol: "^TNX", name: "US 10Y Yield" },
      { symbol: "^VIX", name: "VIX" },
    ],
  },
  {
    title: "FX & CRYPTO",
    category: "FX & DIGITAL ASSETS",
    instruments: [
      { symbol: "DX-Y.NYB", name: "US Dollar Index" },
      { symbol: "IDR=X", name: "USD/IDR" },
      { symbol: "BTC-USD", name: "Bitcoin" },
      { symbol: "ETH-USD", name: "Ethereum" },
    ],
  },
];

function formatVolume(prediction: PredictionMarket) {
  if (prediction.volumeUnit === "UNAVAILABLE") return "VOL OFFLINE";
  if (prediction.volumeUnit === "MANA") {
    return `${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} MANA VOL`;
  }
  if (prediction.volume >= 1_000_000) return `$${(prediction.volume / 1_000_000).toFixed(2)}M VOL`;
  if (prediction.volume >= 1_000) return `$${(prediction.volume / 1_000).toFixed(1)}K VOL`;
  return `$${prediction.volume.toLocaleString("en-US", { maximumFractionDigits: 0 })} VOL`;
}

export default function MarketsMacroView({
  quotes,
  source,
  live,
  notice,
  predictions,
  predictionSource,
  predictionNotice,
}: Props) {
  const polymarketAvailable = predictionSource.includes("POLYMARKET");
  const polymarketPredictions = polymarketAvailable
    ? predictions.filter((prediction) => prediction.volumeUnit !== "CONTRACTS")
    : [];
  const [fearGreed, setFearGreed] = useState<FearGreedData | null>(null);
  const [converterInput, setConverterInput] = useState("1 BTC");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void fetch("/api/fear-greed", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Fear & Greed request failed (${response.status}).`);
        const data: unknown = await response.json();
        if (!isFearGreedData(data)) {
          throw new Error("Fear & Greed response was invalid.");
        }
        if (active) setFearGreed(data);
      })
      .catch((error: unknown) => {
        if (active && !(error instanceof Error && error.name === "AbortError")) {
          setFearGreed({
            value: null,
            classification: null,
            source: "ALTERNATIVE.ME",
            notice: error instanceof Error ? error.message : "Fear & Greed data is unavailable.",
          });
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const conversion = convertInput(converterInput, quotes);
  const fearValue = fearGreed?.value ?? null;
  const fearLabel = fearGreed?.classification ??
    (fearValue === null ? "DATA UNAVAILABLE" : "UNCLASSIFIED");

  return (
    <div className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-20 pt-3 md:px-6">
      <div className="markets-macro-grid grid grid-cols-12 items-start gap-4">
        <section className="markets-macro-main col-span-12 min-w-0 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-[#1F1F1F] pb-3">
            <div>
              <p className="font-mono text-[8px] tracking-[0.16em] text-sky-300">CROSS-ASSET MONITOR</p>
              <h1 className="mt-1 text-[16px] font-medium text-slate-100">ALL MARKETS &amp; COMMODITIES</h1>
            </div>
            <span className={`font-mono text-[8px] ${live ? "text-emerald-300" : "text-amber-300"}`}>
              {live ? `LIVE / ${source}` : quotes.length > 0 ? `PARTIAL / ${source}` : `UNAVAILABLE / ${source}`}
            </span>
          </div>
          {notice && <p className="mb-3 border border-amber-400/20 bg-[#050505] px-3 py-2 font-mono text-[8px] text-amber-200/80">{notice}</p>}

          <div className="mb-4 grid grid-cols-1 gap-2 xl:grid-cols-2">
            <section className="border border-[#1F1F1F] bg-[#050505] p-3" aria-label="Crypto Fear and Greed Index">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[8px] tracking-[0.12em] text-slate-500">CRYPTO SENTIMENT // ALTERNATIVE.ME</p>
                  <p className="mt-1 text-[10px] text-slate-200">FEAR &amp; GREED INDEX</p>
                </div>
                <span className="font-mono text-[7px] text-slate-600">{fearGreed?.source ?? "LOADING"}</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-[#1F1F1F]">
                  <div className="absolute inset-0 bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 opacity-75" />
                  {fearValue !== null && (
                    <span
                      className="absolute top-1/2 h-4 w-1 -translate-y-1/2 border border-white bg-black shadow"
                      style={{ left: `calc(${fearValue}% - 2px)` }}
                      aria-label={`Index value ${fearValue}`}
                    />
                  )}
                </div>
                <span className="w-8 text-right font-mono text-[12px] tabular-nums text-slate-100">{fearValue ?? "—"}</span>
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[8px]">
                <span className={fearValue === null ? "text-amber-300" : fearValue < 25 ? "text-rose-300" : fearValue < 50 ? "text-amber-300" : fearValue < 75 ? "text-emerald-200" : "text-emerald-300"}>
                  {fearLabel.toUpperCase()}
                </span>
                {fearGreed?.notice && <span className="max-w-[65%] truncate text-right text-amber-200/70" title={fearGreed.notice}>{fearGreed.notice}</span>}
              </div>
            </section>

            <section className="border border-[#1F1F1F] bg-[#050505] p-3" aria-label="Quick Asset and FX Converter">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[8px] tracking-[0.12em] text-slate-500">LIVE QUOTE CONVERSION</p>
                  <h2 className="mt-1 text-[10px] text-slate-200">QUICK ASSET &amp; FX CONVERTER</h2>
                </div>
                <span className="font-mono text-[7px] text-slate-600">BTC / GOLD / USD / IDR</span>
              </div>
              <input
                aria-label="Amount and asset to convert"
                value={converterInput}
                onChange={(event) => setConverterInput(event.target.value)}
                placeholder="1 BTC, 1000 USD, 10 oz Gold"
                className="mt-3 h-8 w-full border border-[#1F1F1F] bg-black px-2 font-mono text-[9px] text-slate-100 outline-none placeholder:text-slate-700 focus:border-sky-400/40"
              />
              {"error" in conversion ? (
                <p className="mt-2 min-h-4 font-mono text-[8px] text-amber-200/80">{conversion.error}</p>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <p className="font-mono text-[7px] text-slate-600">USD EQUIVALENT</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-slate-100">{formatCurrency(conversion.usdValue, "USD")}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[7px] text-slate-600">IDR EQUIVALENT</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-slate-100">{conversion.idrValue === null ? "QUOTE OFFLINE" : formatCurrency(conversion.idrValue, "IDR")}</p>
                  </div>
                </div>
              )}
            </section>
          </div>

          <EventProbabilityPanel />

          <div className="space-y-4">
            {marketGroups.map((group) => (
              <section key={group.title} className="overflow-hidden border border-[#1F1F1F]">
                <header className="flex items-center justify-between border-b border-[#1F1F1F] bg-[#050505] px-3 py-2">
                  <h2 className="font-mono text-[9px] font-semibold tracking-[0.14em] text-sky-200">{group.title}</h2>
                  <span className="font-mono text-[7px] text-slate-600">{group.instruments.length} INSTRUMENTS</span>
                </header>
                <div className="grid grid-cols-[minmax(0,1fr)_48px_auto_48px] items-center gap-x-2 border-b border-[#1F1F1F] px-3 py-1.5 font-mono text-[7px] tracking-[0.1em] text-slate-600 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:gap-x-3">
                  <span>ASSET</span><span>INTRADAY</span><span className="text-right">LAST PRICE</span><span className="text-right">24H</span>
                </div>
                {group.instruments.map((instrument) => {
                  const quote = quotes.find((item) => item.symbol === instrument.symbol && item.category === group.category);
                  const positive = (quote?.changePercent ?? 0) >= 0;
                  return (
                    <div key={instrument.symbol} className="grid grid-cols-[minmax(0,1fr)_48px_auto_48px] items-center gap-x-2 border-b border-[#1F1F1F]/70 px-3 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:gap-x-3">
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-medium text-slate-200">{instrument.name}</div>
                        <div className="mt-1 font-mono text-[8px] text-slate-600">{instrument.symbol}</div>
                      </div>
                      <div>
                        <Sparkline values={quote?.history ?? []} positive={positive} compact />
                      </div>
                      <div className="text-right font-mono text-[10px] tabular-nums text-slate-100">
                        {quote ? formatPrice(quote) : "—"}
                      </div>
                      <div className={`min-w-[58px] text-right font-mono text-[9px] tabular-nums ${quote?.changePercent === null || !quote ? "text-slate-600" : positive ? "text-emerald-300" : "text-rose-300"}`}>
                        {!quote || quote.changePercent === null ? "—" : (
                          <span className="inline-flex items-center justify-end">
                            {positive ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                            {positive ? "+" : ""}{quote.changePercent.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>

        </section>

        <aside className="markets-macro-aside col-span-12 min-w-0 border border-[#1F1F1F] lg:sticky lg:top-0 lg:col-span-4 lg:flex lg:max-h-[calc(100vh-8rem)] lg:flex-col lg:overflow-hidden">
          <header className="border-b border-[#1F1F1F] bg-[#050505] px-3 py-3">
            <p className="font-mono text-[8px] tracking-[0.15em] text-violet-300">POLYMARKET // ACTIVE EVENTS</p>
            <h2 className="mt-1 text-[14px] font-medium text-slate-100">PREDICTION MARKETS</h2>
            <p className="mt-1 font-mono text-[7px] text-slate-600">{predictionSource}</p>
          </header>
          {predictionNotice && <p className="border-b border-amber-400/20 px-3 py-2 font-mono text-[8px] text-amber-200/80">{predictionNotice}</p>}
          <div className="divide-y divide-[#1F1F1F] lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {polymarketPredictions.map((prediction) => {
              const yesPercent = prediction.yes === null ? null : Math.max(0, Math.min(100, prediction.yes * 100));
              return (
                <a key={prediction.id} href={prediction.url} target="_blank" rel="noreferrer" className="block px-3 py-3 transition hover:bg-[#050505]">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] leading-[1.55] text-slate-200">{prediction.question}</p>
                    <span className="shrink-0 font-mono text-[9px] tabular-nums text-emerald-300">{yesPercent === null ? "—" : `YES ${yesPercent.toFixed(0)}%`}</span>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden bg-[#1F1F1F]">
                    {yesPercent !== null && <div className="h-full bg-emerald-400" style={{ width: `${yesPercent}%` }} />}
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[7px] text-slate-500">
                    <span>{prediction.category}</span><span>{formatVolume(prediction)}</span>
                  </div>
                </a>
              );
            })}
            {polymarketPredictions.length === 0 && (
              <p className="px-3 py-6 font-mono text-[8px] leading-relaxed text-slate-500">
                {polymarketAvailable ? "NO ACTIVE POLYMARKET EVENTS RETURNED." : "POLYMARKET LIVE EVENTS UNAVAILABLE."}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
