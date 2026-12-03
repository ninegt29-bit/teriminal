"use client";

import { Plane, Radio, RefreshCw, X } from "lucide-react";
import type { FlightTelemetry } from "@/types/intelligence";

type Props = {
  flights: FlightTelemetry[];
  live: boolean;
  stale: boolean;
  simulated: boolean;
  source: string;
  notice?: string;
  onClose: () => void;
};

function formatAltitude(meters: number | null) {
  return meters === null ? "—" : `${Math.round(meters * 3.28084).toLocaleString()} FT`;
}

export default function AirTrafficPanel({
  flights,
  live,
  stale,
  simulated,
  source,
  notice,
  onClose,
}: Props) {
  const airborne = flights.filter((flight) => !flight.onGround);

  return (
    <aside className="hud-panel absolute bottom-[50px] right-3 top-[62px] z-20 flex w-[min(390px,calc(100vw-24px))] flex-col md:bottom-[52px] md:right-5 md:top-[68px] md:w-[370px]">
      <div className="flex items-start justify-between border-b border-slate-800/80 px-4 py-3.5">
        <div>
          <div className="flex items-center gap-1.5 font-mono text-[8px] tracking-[0.15em] text-sky-300">
            <Plane size={11} />
            ASIA — MIDDLE EAST CORRIDOR
          </div>
          <h2 className="mt-1.5 text-[17px] font-medium text-slate-100">
            Air Traffic Radar
          </h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Close air traffic panel"
          className="grid h-7 w-7 place-items-center border border-slate-700 text-slate-400 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>
      <div className="flex items-center justify-between border-b border-slate-800/70 px-4 py-2 font-mono text-[8px]">
        <span className={live ? "text-emerald-300" : stale || simulated ? "text-amber-300" : "text-rose-300"}>
          {live
            ? "● LIVE ADSB.LOL FEED"
            : stale
              ? "STALE LIVE SNAPSHOT"
              : simulated
                ? "SIMULATED // NOT LIVE"
                : "LIVE FEED UNAVAILABLE"}
        </span>
        <span className="flex items-center gap-1 text-slate-500">
          <RefreshCw size={9} />
          60 SEC
        </span>
      </div>
      <div className="grid grid-cols-2 gap-px border-b border-slate-800 bg-slate-800">
        <div className="bg-[#0a0f1c] px-4 py-3">
          <div className="font-mono text-[8px] text-slate-500">AIRCRAFT TRACKED</div>
          <div className="mt-1 font-mono text-[20px] tabular-nums text-slate-100">
            {flights.length}
          </div>
        </div>
        <div className="bg-[#0a0f1c] px-4 py-3">
          <div className="font-mono text-[8px] text-slate-500">AIRBORNE</div>
          <div className="mt-1 font-mono text-[20px] tabular-nums text-sky-300">
            {airborne.length}
          </div>
        </div>
      </div>
      {notice && (
        <div className={`border-b px-4 py-2 font-mono text-[8px] leading-relaxed ${
          live ? "border-slate-800 text-slate-500" : "border-amber-400/20 bg-amber-400/[0.04] text-amber-200/80"
        }`}>
          {notice}
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-slate-800/70 px-4 py-2 font-mono text-[7px] tracking-[0.12em] text-slate-600">
        <span>CALLSIGN / ORIGIN</span>
        <span>ALTITUDE</span>
        <span>HDG</span>
      </div>
      <div className="custom-scrollbar flex-1 overflow-y-auto">
        {flights.slice(0, 80).map((flight) => (
          <div
            key={flight.id}
            className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-slate-800/50 px-4 py-2.5"
          >
            <div className="min-w-0">
              <div className={`truncate font-mono text-[9px] ${simulated ? "text-amber-200" : "text-slate-200"}`}>
                {flight.callsign || flight.id.toUpperCase()}
              </div>
              <div className="mt-0.5 truncate font-mono text-[7px] text-slate-600">
                {simulated ? "SYNTHETIC ROUTE" : flight.originCountry}
              </div>
            </div>
            <span className="font-mono text-[8px] tabular-nums text-slate-400">
              {formatAltitude(flight.altitudeMeters)}
            </span>
            <span className="font-mono text-[8px] tabular-nums text-sky-300">
              {flight.heading === null ? "—" : `${Math.round(flight.heading)}°`}
            </span>
          </div>
        ))}
        {flights.length === 0 && (
          <div className="grid h-36 place-items-center px-6 text-center">
            <div>
              <Radio size={16} className="mx-auto mb-2 text-slate-600" />
              <div className="font-mono text-[9px] text-slate-500">
                {simulated
                  ? "NO LIVE POSITIONS OR SIMULATION AVAILABLE"
                  : "WAITING FOR LIVE ADSB.LOL POSITIONS"}
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="border-t border-slate-800/80 px-4 py-2.5 font-mono text-[8px] text-slate-600">
        SOURCE // {source}
      </div>
    </aside>
  );
}
