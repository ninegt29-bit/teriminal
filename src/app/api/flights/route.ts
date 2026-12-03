import { NextResponse } from "next/server";
import type { FlightTelemetry } from "@/types/intelligence";

export const dynamic = "force-dynamic";

type AdsbAircraft = {
  hex?: string;
  flight?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | "ground";
  alt_geom?: number | "ground";
  gs?: number;
  track?: number;
  seen_pos?: number;
  on_ground?: boolean;
};

type AdsbResponse = { ac?: AdsbAircraft[] };

type FlightCache = {
  flights: FlightTelemetry[];
  capturedAt: number;
};

const aircraftZones: [number, number][] = [
  [1.35, 103.82],
  [26.56, 56.25],
  [28.6, 77.2],
  [31.2, 121.5],
  [35.68, 139.69],
];

const simulatedRoutes: [number, number][][] = [
  [
    [103.99, 1.36],
    [100.5, 6.9],
    [90.4, 22.3],
    [77.1, 28.6],
    [55.3, 25.2],
    [43.1, 12.8],
  ],
  [
    [139.7, 35.7],
    [125.6, 25.0],
    [121.0, 14.6],
    [103.8, 1.35],
    [80.3, 25.2],
    [55.3, 25.2],
  ],
  [
    [77.2, 28.6],
    [72.9, 19.1],
    [64.1, 25.3],
    [55.3, 25.2],
    [43.1, 12.8],
    [31.2, 30.0],
  ],
];

const serverState = globalThis as typeof globalThis & {
  __aetherAirplanesLiveCache?: FlightCache;
};

function simulatedFlights(now: number): FlightTelemetry[] {
  const duration = 12 * 60 * 1000;
  return Array.from({ length: 18 }, (_, index) => {
    const route = simulatedRoutes[index % simulatedRoutes.length];
    const phase = ((now + index * 43_000) % duration) / duration;
    const scaled = phase * (route.length - 1);
    const segment = Math.min(Math.floor(scaled), route.length - 2);
    const fraction = scaled - segment;
    const [longitude, latitude] = route[segment];
    const [nextLongitude, nextLatitude] = route[segment + 1];
    return {
      id: `SIM-${String(index + 1).padStart(2, "0")}`,
      callsign: `SIM-${String(index + 1).padStart(2, "0")}`,
      originCountry: "SIMULATED CORRIDOR",
      coordinates: [
        longitude + (nextLongitude - longitude) * fraction,
        latitude + (nextLatitude - latitude) * fraction,
      ] as [number, number],
      altitudeMeters: 9_000 + (index % 4) * 500,
      speedMetersPerSecond: 220 + (index % 5) * 8,
      heading:
        (Math.atan2(
          nextLongitude - longitude,
          nextLatitude - latitude,
        ) *
          180 /
          Math.PI +
          360) %
        360,
      onGround: false,
      lastContact: now,
    };
  });
}

function mapAircraft(data: AdsbResponse, now: number): FlightTelemetry[] {
  return (data.ac ?? []).flatMap((aircraft) => {
    const longitude = aircraft.lon;
    const latitude = aircraft.lat;
    const id = aircraft.hex?.trim().toLowerCase();
    if (
      typeof id !== "string" ||
      id.length === 0 ||
      typeof longitude !== "number" ||
      typeof latitude !== "number" ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      Math.abs(longitude) > 180 ||
      Math.abs(latitude) > 90
    ) {
      return [];
    }
    const altitudeFeet =
      typeof aircraft.alt_baro === "number"
        ? aircraft.alt_baro
        : typeof aircraft.alt_geom === "number"
          ? aircraft.alt_geom
          : null;
    const callsign = aircraft.flight?.trim() ?? "";
    return [{
      id,
      callsign,
      originCountry: "ADSB.LOL NETWORK",
      lastContact: now - Math.max(0, aircraft.seen_pos ?? 0) * 1000,
      coordinates: [longitude, latitude],
      altitudeMeters:
        altitudeFeet === null ? null : altitudeFeet * 0.3048,
      onGround:
        aircraft.on_ground === true || aircraft.alt_baro === "ground",
      speedMetersPerSecond:
        typeof aircraft.gs === "number" ? aircraft.gs * 0.514444 : null,
      heading:
        typeof aircraft.track === "number" ? aircraft.track : null,
    }];
  });
}

export async function GET() {
  try {
    const batches = await Promise.all(
      aircraftZones.map(async ([latitude, longitude]) => {
        const url = `https://api.adsb.lol/v2/lat/${latitude}/lon/${longitude}/dist/250`;
        try {
          const response = await fetch(url, {
            cache: "no-store",
            headers: {
              Accept: "application/json",
              "User-Agent": "Mozilla/5.0",
            },
            signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok) {
            throw new Error(`ADSB.lol returned HTTP ${response.status}`);
          }
          return {
            payload: (await response.json()) as AdsbResponse,
            error: null as string | null,
          };
        } catch (error) {
          return {
            payload: null,
            error: error instanceof Error ? error.message : "Region request failed.",
          };
        }
      }),
    );
    const now = Date.now();
    const failures = batches
      .map((batch) => batch.error)
      .filter((message): message is string => Boolean(message));
    const flights = Array.from(
      new Map(
        batches
          .flatMap((batch) =>
            batch.payload ? mapAircraft(batch.payload, now) : [],
          )
          .map((flight) => [flight.id, flight] as const),
      ).values(),
    );
    if (flights.length === 0) {
      throw new Error(
        failures.join(" ") || "ADSB.lol returned no aircraft in the requested regions.",
      );
    }
    const capturedAt = now;
    serverState.__aetherAirplanesLiveCache = { flights, capturedAt };
    return NextResponse.json(
      {
        flights,
        live: true,
        stale: false,
        simulated: false,
        source: "ADSB.LOL",
        notice:
          failures.length > 0
            ? `Partial regional coverage; ${failures.length} of ${aircraftZones.length} requests failed.`
            : undefined,
        updatedAt: new Date(capturedAt).toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("ADSB.lol flight request failed.", error);
    const cached = serverState.__aetherAirplanesLiveCache;
    if (cached && Date.now() - cached.capturedAt <= 10 * 60 * 1000) {
      return NextResponse.json({
        flights: cached.flights,
        live: false,
        stale: true,
        simulated: false,
        source: "ADSB.LOL LAST NETWORK SNAPSHOT",
        notice:
          "ADSB.lol is temporarily unavailable; showing the last real network snapshot, clearly marked stale.",
        updatedAt: new Date(cached.capturedAt).toISOString(),
      }, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }
    const now = Date.now();
    return NextResponse.json({
      flights: simulatedFlights(now),
      live: false,
      stale: false,
      simulated: true,
      source: "SIMULATED CORRIDOR TRAFFIC",
      notice:
        `ADSB.lol is unavailable; displaying clearly simulated corridor movement. No positions below are live. ${
          error instanceof Error ? error.message : ""
        }`.trim(),
      updatedAt: new Date(now).toISOString(),
    }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}
