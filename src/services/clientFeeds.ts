import type {
  FeedResponse,
  FlightResponse,
  CountryProfile,
  DerivativesResponse,
  EconomicCalendarResponse,
  MaritimeResponse,
  MarketsResponse,
  NewsFeedCategory,
  PredictionsResponse,
  SearchLocation,
  WhalesResponse,
  VesselsResponse,
} from "@/types/intelligence";

async function getJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  const data = (await response.json()) as {
    error?: string;
    notice?: string;
  } & T;
  if (!response.ok) {
    throw new Error(
      data.notice ?? data.error ?? `Request failed (${response.status}) for ${url}`,
    );
  }
  return data;
}

export function getNewsFeed(
  country?: string,
  signal?: AbortSignal,
  topic?: string,
  refresh = false,
  category?: NewsFeedCategory,
): Promise<FeedResponse> {
  const url = new URL("/api/news", window.location.origin);
  if (country) url.searchParams.set("country", country);
  if (topic) url.searchParams.set("topic", topic);
  if (refresh) url.searchParams.set("refresh", "1");
  if (category) url.searchParams.set("category", category);
  return getJSON<FeedResponse>(url.toString(), signal);
}

export function getCountryProfileLive(
  name: string,
  iso2: string,
  iso3: string,
  signal?: AbortSignal,
): Promise<CountryProfile> {
  const url = new URL("/api/country-profile", window.location.origin);
  if (name) url.searchParams.set("name", name);
  if (iso2) url.searchParams.set("iso2", iso2);
  if (iso3) url.searchParams.set("iso3", iso3);
  return getJSON<CountryProfile>(url.toString(), signal);
}

export function getMarketQuotes(signal?: AbortSignal): Promise<MarketsResponse> {
  return getJSON("/api/markets", signal);
}

export function getCryptoDerivatives(signal?: AbortSignal): Promise<DerivativesResponse> {
  return getJSON("/api/derivatives", signal);
}

export function getEconomicCalendar(signal?: AbortSignal): Promise<EconomicCalendarResponse> {
  return getJSON("/api/economic-calendar", signal);
}

export function getPredictionMarkets(
  signal?: AbortSignal,
): Promise<PredictionsResponse> {
  return getJSON("/api/predictions", signal);
}

export function getMaritimeSnapshot(
  signal?: AbortSignal,
): Promise<MaritimeResponse> {
  return getJSON("/api/maritime", signal);
}

export function getDigitrafficVessels(signal?: AbortSignal): Promise<VesselsResponse> {
  return getJSON("/api/vessels", signal);
}

export function getLiveFlights(signal?: AbortSignal): Promise<FlightResponse> {
  return getJSON("/api/flights", signal);
}

export function getWhaleTransactions(
  signal?: AbortSignal,
): Promise<WhalesResponse> {
  return getJSON("/api/whales", signal);
}

export async function searchLocation(
  query: string,
  signal?: AbortSignal,
): Promise<SearchLocation> {
  const url = new URL("/api/geocode", window.location.origin);
  url.searchParams.set("q", query);
  const result = await getJSON<{ location: SearchLocation; error?: string }>(
    url.toString(),
    signal,
  );
  if (!result.location) {
    throw new Error(result.error ?? `No matching place for "${query}".`);
  }
  return result.location;
}
