import { NextResponse } from "next/server";
import type { SearchLocation } from "@/types/intelligence";

export const revalidate = 3600;

type OpenMeteoResult = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  feature_code?: string;
  population?: number;
};

const localLocations: Array<{
  aliases: string[];
  location: SearchLocation;
}> = [
  { aliases: ["malacca", "malacca strait", "strait of malacca"], location: { label: "Strait of Malacca", longitude: 103.5, latitude: 2.2, kind: "CHOKEPOINT" } },
  { aliases: ["hormuz", "strait of hormuz"], location: { label: "Strait of Hormuz", longitude: 56.5, latitude: 26.6, kind: "CHOKEPOINT" } },
  { aliases: ["suez", "suez canal"], location: { label: "Suez Canal", longitude: 32.3, latitude: 30.5, kind: "CHOKEPOINT" } },
  { aliases: ["bab el mandeb", "bab-el-mandeb"], location: { label: "Bab el-Mandeb", longitude: 43.3, latitude: 12.6, kind: "CHOKEPOINT" } },
  { aliases: ["panama", "panama canal"], location: { label: "Panama Canal", longitude: -79.7, latitude: 9.1, kind: "CHOKEPOINT" } },
];

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length < 2 || query.length > 100) {
    return NextResponse.json(
      { error: "Search query must be between 2 and 100 characters." },
      { status: 400 },
    );
  }

  const normalized = query.toLowerCase().replace(/[.,]/g, "").trim();
  const chokepoint = localLocations.find(({ aliases }) =>
    aliases.includes(normalized),
  );
  if (chokepoint) {
    return NextResponse.json({ location: chokepoint.location, source: "LOCAL GAZETTEER" });
  }

  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", query);
    url.searchParams.set("count", "10");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");
    const response = await fetch(url, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      throw new Error(`Geocoding provider returned HTTP ${response.status}`);
    }
    const data = (await response.json()) as { results?: OpenMeteoResult[] };
    const results = data.results ?? [];
    const exact = results.find(
      (result) =>
        result.name.toLowerCase() === normalized &&
        result.feature_code === "PCLI",
    );
    const country = exact ?? results.find((result) => result.feature_code === "PCLI");
    const result = country ?? results[0];
    if (!result) {
      return NextResponse.json({ error: `No location found for "${query}".` }, { status: 404 });
    }
    return NextResponse.json({
      location: {
        label: result.name,
        longitude: result.longitude,
        latitude: result.latitude,
        kind: result.feature_code === "PCLI" ? "COUNTRY" : "CITY",
        iso2: result.country_code,
      } satisfies SearchLocation,
      source: "OPEN-METEO GEOCODING",
    });
  } catch (error) {
    console.error("Location geocoding failed.", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Location search unavailable: ${error.message}`
            : "Location search unavailable.",
      },
      { status: 502 },
    );
  }
}
