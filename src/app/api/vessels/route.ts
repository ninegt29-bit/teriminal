import { NextResponse } from "next/server";
import type { VesselTelemetry, VesselsResponse } from "@/types/intelligence";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX_DIGITRAFFIC_VESSELS = 500;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function numberValue(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function vesselType(value: unknown, name: string): VesselTelemetry["type"] {
  const type = typeof value === "number" ? String(value) : typeof value === "string" ? value : "";
  const descriptor = `${type} ${name}`.toLowerCase();
  if (/lng|gas carrier/.test(descriptor)) return "LNG";
  if (/tanker|crude|oil|chemical/.test(descriptor)) return "TANKER";
  if (/container/.test(descriptor)) return "CONTAINER";
  if (/bulk|ore carrier/.test(descriptor)) return "BULK";
  if (/^8[0-9]$/.test(type)) return "TANKER";
  if (/^7[0-9]$/.test(type)) return "CARGO";
  return "OTHER";
}

function parseDigitrafficFeature(value: unknown): VesselTelemetry | null {
  if (!isRecord(value) || !isRecord(value.geometry) || !Array.isArray(value.geometry.coordinates)) {
    return null;
  }
  const [longitude, latitude] = value.geometry.coordinates;
  if (
    typeof longitude !== "number" ||
    typeof latitude !== "number" ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  ) {
    return null;
  }
  const properties = isRecord(value.properties) ? value.properties : {};
  const mmsi = properties.mmsi;
  if (typeof mmsi !== "string" && typeof mmsi !== "number") return null;
  const name = typeof properties.name === "string" && properties.name.trim()
    ? properties.name.trim()
    : `AIS ${mmsi}`;
  const sog = numberValue(properties.sog) ?? 0;
  const course = numberValue(properties.cog) ?? numberValue(properties.heading) ?? 0;
  const rawTimestamp = typeof properties.timestamp === "string"
    ? Date.parse(properties.timestamp)
    : numberValue(properties.timestamp);
  const timestamp = rawTimestamp !== null && Number.isFinite(rawTimestamp)
    ? rawTimestamp < 10_000_000_000 ? rawTimestamp * 1000 : rawTimestamp
    : Date.now();

  return {
    id: `DIGITRAFFIC-${mmsi}`,
    name,
    type: vesselType(properties.shipType, name),
    chokepointId: null,
    coordinates: [longitude, latitude],
    speedKnots: sog,
    course,
    timestamp,
    mode: "AIS LIVE",
  };
}

export async function GET() {
  try {
    const response = await fetch("https://meri.digitraffic.fi/api/ais/v1/locations", {
      cache: "no-store",
      headers: {
        Accept: "application/geo+json, application/json",
        "Digitraffic-User": "AetherTerminal/1.1",
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      throw new Error(`Digitraffic returned HTTP ${response.status}.`);
    }
    const payload: unknown = await response.json();
    if (!isRecord(payload) || !Array.isArray(payload.features)) {
      throw new Error("Digitraffic AIS response did not contain GeoJSON features.");
    }
    const vessels = payload.features
      .map(parseDigitrafficFeature)
      .filter((vessel): vessel is VesselTelemetry => vessel !== null)
      .sort((left, right) => right.timestamp - left.timestamp)
      .slice(0, MAX_DIGITRAFFIC_VESSELS);
    const data: VesselsResponse = {
      vessels,
      source: "DIGITRAFFIC MARINE AIS",
      live: true,
      notice: "Live AIS observations cover Finnish waters; they are shown separately from strategic-corridor counts.",
      updatedAt: new Date().toISOString(),
    };
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=180" },
    });
  } catch (error) {
    const data: VesselsResponse = {
      vessels: [],
      source: "DIGITRAFFIC MARINE AIS",
      live: false,
      notice: error instanceof Error ? error.message : "Digitraffic AIS is unavailable.",
      updatedAt: new Date().toISOString(),
    };
    return NextResponse.json(data, {
      status: 502,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}
