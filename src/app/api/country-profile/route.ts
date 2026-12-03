import { NextResponse } from "next/server";
import type { CountryProfile } from "@/types/intelligence";

export const dynamic = "force-dynamic";

type RestCountry = {
  name?: string | { common?: string; official?: string };
  capital?: string[] | string;
  region?: string;
  subregion?: string;
  population?: number;
  cca2?: string;
  cca3?: string;
};

type CountryReference = {
  iso2: string;
  iso3: string;
  name: string;
  capital: string;
  region: string;
  population: number;
  gdpBillions: number;
};

const countryReferences: CountryReference[] = [
  { iso2: "US", iso3: "USA", name: "United States", capital: "Washington, D.C.", region: "Americas / North America", population: 340_110_988, gdpBillions: 29_185 },
  { iso2: "CA", iso3: "CAN", name: "Canada", capital: "Ottawa", region: "Americas / North America", population: 41_528_680, gdpBillions: 2_240 },
  { iso2: "MX", iso3: "MEX", name: "Mexico", capital: "Mexico City", region: "Americas / Central America", population: 130_861_007, gdpBillions: 1_856 },
  { iso2: "BR", iso3: "BRA", name: "Brazil", capital: "Brasilia", region: "Americas / South America", population: 212_583_750, gdpBillions: 2_179 },
  { iso2: "AR", iso3: "ARG", name: "Argentina", capital: "Buenos Aires", region: "Americas / South America", population: 45_696_159, gdpBillions: 633 },
  { iso2: "CL", iso3: "CHL", name: "Chile", capital: "Santiago", region: "Americas / South America", population: 19_764_771, gdpBillions: 330 },
  { iso2: "CO", iso3: "COL", name: "Colombia", capital: "Bogota", region: "Americas / South America", population: 52_886_363, gdpBillions: 418 },
  { iso2: "GB", iso3: "GBR", name: "United Kingdom", capital: "London", region: "Europe / Northern Europe", population: 69_138_192, gdpBillions: 3_644 },
  { iso2: "FR", iso3: "FRA", name: "France", capital: "Paris", region: "Europe / Western Europe", population: 68_373_433, gdpBillions: 3_160 },
  { iso2: "DE", iso3: "DEU", name: "Germany", capital: "Berlin", region: "Europe / Western Europe", population: 83_516_593, gdpBillions: 4_659 },
  { iso2: "IT", iso3: "ITA", name: "Italy", capital: "Rome", region: "Europe / Southern Europe", population: 58_989_749, gdpBillions: 2_373 },
  { iso2: "ES", iso3: "ESP", name: "Spain", capital: "Madrid", region: "Europe / Southern Europe", population: 48_619_695, gdpBillions: 1_725 },
  { iso2: "PT", iso3: "PRT", name: "Portugal", capital: "Lisbon", region: "Europe / Southern Europe", population: 10_639_726, gdpBillions: 307 },
  { iso2: "NL", iso3: "NLD", name: "Netherlands", capital: "Amsterdam", region: "Europe / Western Europe", population: 18_228_742, gdpBillions: 1_227 },
  { iso2: "BE", iso3: "BEL", name: "Belgium", capital: "Brussels", region: "Europe / Western Europe", population: 11_763_650, gdpBillions: 665 },
  { iso2: "CH", iso3: "CHE", name: "Switzerland", capital: "Bern", region: "Europe / Western Europe", population: 9_003_000, gdpBillions: 938 },
  { iso2: "AT", iso3: "AUT", name: "Austria", capital: "Vienna", region: "Europe / Central Europe", population: 9_180_000, gdpBillions: 521 },
  { iso2: "SE", iso3: "SWE", name: "Sweden", capital: "Stockholm", region: "Europe / Northern Europe", population: 10_588_000, gdpBillions: 593 },
  { iso2: "NO", iso3: "NOR", name: "Norway", capital: "Oslo", region: "Europe / Northern Europe", population: 5_572_000, gdpBillions: 483 },
  { iso2: "DK", iso3: "DNK", name: "Denmark", capital: "Copenhagen", region: "Europe / Northern Europe", population: 5_992_000, gdpBillions: 410 },
  { iso2: "FI", iso3: "FIN", name: "Finland", capital: "Helsinki", region: "Europe / Northern Europe", population: 5_620_000, gdpBillions: 300 },
  { iso2: "PL", iso3: "POL", name: "Poland", capital: "Warsaw", region: "Europe / Central Europe", population: 36_620_970, gdpBillions: 845 },
  { iso2: "CZ", iso3: "CZE", name: "Czechia", capital: "Prague", region: "Europe / Central Europe", population: 10_909_500, gdpBillions: 343 },
  { iso2: "GR", iso3: "GRC", name: "Greece", capital: "Athens", region: "Europe / Southern Europe", population: 10_400_720, gdpBillions: 252 },
  { iso2: "IE", iso3: "IRL", name: "Ireland", capital: "Dublin", region: "Europe / Northern Europe", population: 5_380_300, gdpBillions: 560 },
  { iso2: "RO", iso3: "ROU", name: "Romania", capital: "Bucharest", region: "Europe / Eastern Europe", population: 19_064_409, gdpBillions: 382 },
  { iso2: "UA", iso3: "UKR", name: "Ukraine", capital: "Kyiv", region: "Europe / Eastern Europe", population: 37_860_221, gdpBillions: 190 },
  { iso2: "RU", iso3: "RUS", name: "Russia", capital: "Moscow", region: "Europe / Eastern Europe", population: 144_820_423, gdpBillions: 2_184 },
  { iso2: "TR", iso3: "TUR", name: "Türkiye", capital: "Ankara", region: "Asia / Western Asia", population: 85_326_000, gdpBillions: 1_323 },
  { iso2: "CN", iso3: "CHN", name: "China", capital: "Beijing", region: "Asia / Eastern Asia", population: 1_408_280_000, gdpBillions: 18_748 },
  { iso2: "JP", iso3: "JPN", name: "Japan", capital: "Tokyo", region: "Asia / Eastern Asia", population: 123_800_000, gdpBillions: 4_026 },
  { iso2: "KR", iso3: "KOR", name: "South Korea", capital: "Seoul", region: "Asia / Eastern Asia", population: 51_700_000, gdpBillions: 1_870 },
  { iso2: "IN", iso3: "IND", name: "India", capital: "New Delhi", region: "Asia / Southern Asia", population: 1_450_935_791, gdpBillions: 3_912 },
  { iso2: "ID", iso3: "IDN", name: "Indonesia", capital: "Jakarta", region: "Asia / South-Eastern Asia", population: 283_487_931, gdpBillions: 1_396 },
  { iso2: "MY", iso3: "MYS", name: "Malaysia", capital: "Kuala Lumpur", region: "Asia / South-Eastern Asia", population: 35_557_673, gdpBillions: 445 },
  { iso2: "SG", iso3: "SGP", name: "Singapore", capital: "Singapore", region: "Asia / South-Eastern Asia", population: 6_036_860, gdpBillions: 530 },
  { iso2: "TH", iso3: "THA", name: "Thailand", capital: "Bangkok", region: "Asia / South-Eastern Asia", population: 71_668_011, gdpBillions: 526 },
  { iso2: "VN", iso3: "VNM", name: "Vietnam", capital: "Hanoi", region: "Asia / South-Eastern Asia", population: 100_987_686, gdpBillions: 476 },
  { iso2: "PH", iso3: "PHL", name: "Philippines", capital: "Manila", region: "Asia / South-Eastern Asia", population: 115_843_670, gdpBillions: 462 },
  { iso2: "KH", iso3: "KHM", name: "Cambodia", capital: "Phnom Penh", region: "Asia / South-Eastern Asia", population: 17_638_801, gdpBillions: 46 },
  { iso2: "LA", iso3: "LAO", name: "Laos", capital: "Vientiane", region: "Asia / South-Eastern Asia", population: 7_769_819, gdpBillions: 16 },
  { iso2: "MM", iso3: "MMR", name: "Myanmar", capital: "Naypyidaw", region: "Asia / South-Eastern Asia", population: 54_500_091, gdpBillions: 64 },
  { iso2: "BN", iso3: "BRN", name: "Brunei", capital: "Bandar Seri Begawan", region: "Asia / South-Eastern Asia", population: 462_721, gdpBillions: 15 },
  { iso2: "AU", iso3: "AUS", name: "Australia", capital: "Canberra", region: "Oceania / Australia and New Zealand", population: 27_122_411, gdpBillions: 1_802 },
  { iso2: "NZ", iso3: "NZL", name: "New Zealand", capital: "Wellington", region: "Oceania / Australia and New Zealand", population: 5_287_479, gdpBillions: 253 },
  { iso2: "SA", iso3: "SAU", name: "Saudi Arabia", capital: "Riyadh", region: "Asia / Western Asia", population: 35_300_280, gdpBillions: 1_080 },
  { iso2: "AE", iso3: "ARE", name: "United Arab Emirates", capital: "Abu Dhabi", region: "Asia / Western Asia", population: 11_027_129, gdpBillions: 537 },
  { iso2: "IR", iso3: "IRN", name: "Iran", capital: "Tehran", region: "Asia / Southern Asia", population: 91_567_738, gdpBillions: 401 },
  { iso2: "IQ", iso3: "IRQ", name: "Iraq", capital: "Baghdad", region: "Asia / Western Asia", population: 46_042_015, gdpBillions: 265 },
  { iso2: "IL", iso3: "ISR", name: "Israel", capital: "Jerusalem", region: "Asia / Western Asia", population: 10_027_000, gdpBillions: 530 },
  { iso2: "JO", iso3: "JOR", name: "Jordan", capital: "Amman", region: "Asia / Western Asia", population: 11_552_876, gdpBillions: 53 },
  { iso2: "KW", iso3: "KWT", name: "Kuwait", capital: "Kuwait City", region: "Asia / Western Asia", population: 4_934_507, gdpBillions: 160 },
  { iso2: "QA", iso3: "QAT", name: "Qatar", capital: "Doha", region: "Asia / Western Asia", population: 3_048_423, gdpBillions: 218 },
  { iso2: "OM", iso3: "OMN", name: "Oman", capital: "Muscat", region: "Asia / Western Asia", population: 5_281_538, gdpBillions: 108 },
  { iso2: "BH", iso3: "BHR", name: "Bahrain", capital: "Manama", region: "Asia / Western Asia", population: 1_607_049, gdpBillions: 47 },
  { iso2: "EG", iso3: "EGY", name: "Egypt", capital: "Cairo", region: "Africa / Northern Africa", population: 116_538_258, gdpBillions: 389 },
  { iso2: "ZA", iso3: "ZAF", name: "South Africa", capital: "Pretoria", region: "Africa / Southern Africa", population: 64_007_187, gdpBillions: 400 },
  { iso2: "NG", iso3: "NGA", name: "Nigeria", capital: "Abuja", region: "Africa / Western Africa", population: 232_679_478, gdpBillions: 253 },
  { iso2: "KE", iso3: "KEN", name: "Kenya", capital: "Nairobi", region: "Africa / Eastern Africa", population: 56_432_944, gdpBillions: 116 },
  { iso2: "ET", iso3: "ETH", name: "Ethiopia", capital: "Addis Ababa", region: "Africa / Eastern Africa", population: 132_059_767, gdpBillions: 205 },
  { iso2: "MA", iso3: "MAR", name: "Morocco", capital: "Rabat", region: "Africa / Northern Africa", population: 38_081_173, gdpBillions: 157 },
  { iso2: "PK", iso3: "PAK", name: "Pakistan", capital: "Islamabad", region: "Asia / Southern Asia", population: 251_269_164, gdpBillions: 373 },
  { iso2: "BD", iso3: "BGD", name: "Bangladesh", capital: "Dhaka", region: "Asia / Southern Asia", population: 173_562_364, gdpBillions: 450 },
  { iso2: "LK", iso3: "LKA", name: "Sri Lanka", capital: "Sri Jayawardenepura Kotte", region: "Asia / Southern Asia", population: 22_037_000, gdpBillions: 99 },
  { iso2: "NP", iso3: "NPL", name: "Nepal", capital: "Kathmandu", region: "Asia / Southern Asia", population: 29_651_054, gdpBillions: 42 },
  { iso2: "KZ", iso3: "KAZ", name: "Kazakhstan", capital: "Astana", region: "Asia / Central Asia", population: 20_592_571, gdpBillions: 291 },
  { iso2: "UZ", iso3: "UZB", name: "Uzbekistan", capital: "Tashkent", region: "Asia / Central Asia", population: 36_361_859, gdpBillions: 115 },
  { iso2: "AZ", iso3: "AZE", name: "Azerbaijan", capital: "Baku", region: "Asia / Western Asia", population: 10_224_000, gdpBillions: 75 },
  { iso2: "GE", iso3: "GEO", name: "Georgia", capital: "Tbilisi", region: "Asia / Western Asia", population: 3_694_608, gdpBillions: 34 },
  { iso2: "TL", iso3: "TLS", name: "Timor-Leste", capital: "Dili", region: "Asia / South-Eastern Asia", population: 1_400_638, gdpBillions: 20 },
  { iso2: "LB", iso3: "LBN", name: "Lebanon", capital: "Beirut", region: "Asia / Western Asia", population: 5_805_962, gdpBillions: 20 },
  { iso2: "SY", iso3: "SYR", name: "Syria", capital: "Damascus", region: "Asia / Western Asia", population: 24_672_760, gdpBillions: 9 },
  { iso2: "YE", iso3: "YEM", name: "Yemen", capital: "Sanaa", region: "Asia / Western Asia", population: 40_583_164, gdpBillions: 17 },
  { iso2: "DZ", iso3: "DZA", name: "Algeria", capital: "Algiers", region: "Africa / Northern Africa", population: 46_814_308, gdpBillions: 267 },
  { iso2: "TN", iso3: "TUN", name: "Tunisia", capital: "Tunis", region: "Africa / Northern Africa", population: 12_277_109, gdpBillions: 53 },
  { iso2: "IS", iso3: "ISL", name: "Iceland", capital: "Reykjavik", region: "Europe / Northern Europe", population: 393_349, gdpBillions: 33 },
  { iso2: "HU", iso3: "HUN", name: "Hungary", capital: "Budapest", region: "Europe / Central Europe", population: 9_584_627, gdpBillions: 223 },
  { iso2: "BG", iso3: "BGR", name: "Bulgaria", capital: "Sofia", region: "Europe / Eastern Europe", population: 6_437_360, gdpBillions: 107 },
  { iso2: "RS", iso3: "SRB", name: "Serbia", capital: "Belgrade", region: "Europe / Southern Europe", population: 6_586_476, gdpBillions: 82 },
  { iso2: "SK", iso3: "SVK", name: "Slovakia", capital: "Bratislava", region: "Europe / Central Europe", population: 5_419_451, gdpBillions: 141 },
  { iso2: "HR", iso3: "HRV", name: "Croatia", capital: "Zagreb", region: "Europe / Southern Europe", population: 3_866_233, gdpBillions: 88 },
  { iso2: "BY", iso3: "BLR", name: "Belarus", capital: "Minsk", region: "Europe / Eastern Europe", population: 9_056_696, gdpBillions: 72 },
];

const fields = "name,capital,region,subregion,population,cca3,cca2";

function firstCountry(payload: unknown): RestCountry | undefined {
  const outer = Array.isArray(payload) ? payload[0] : payload;
  if (!outer || typeof outer !== "object") return undefined;
  const nested = "data" in outer ? outer.data : outer;
  const candidate = Array.isArray(nested) ? nested[0] : nested;
  if (!candidate || typeof candidate !== "object") return undefined;
  return candidate as RestCountry;
}

function countryCommonName(value: RestCountry["name"]) {
  if (typeof value === "string") return value;
  return value?.common ?? value?.official;
}

function countryCapital(value: RestCountry["capital"]) {
  if (typeof value === "string") return value;
  return value?.filter(Boolean).join(", ");
}

function formatPopulation(population: number) {
  if (population >= 1_000_000_000) {
    return `~${(population / 1_000_000_000).toFixed(2)}B`;
  }
  if (population >= 1_000_000) {
    return `~${(population / 1_000_000).toFixed(1)}M`;
  }
  return `~${new Intl.NumberFormat("en-US").format(population)}`;
}

function formatGdp(gdpBillions: number) {
  return gdpBillions >= 1_000
    ? `~$${(gdpBillions / 1_000).toFixed(2)}T`
    : `~$${gdpBillions.toFixed(0)}B`;
}

function normalizeCountryName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function toCountryProfile(
  country: RestCountry,
  requestedName: string,
  requestedIso2: string,
  requestedIso3: string,
): CountryProfile {
  const reference = localProfile(requestedName, requestedIso2, requestedIso3);
  const region = [country.region, country.subregion]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(" / ");
  const population = country.population;
  const name =
    countryCommonName(country.name) ?? reference?.name ?? requestedName;

  return {
    name,
    iso2: country.cca2 || requestedIso2 || "—",
    iso3: country.cca3 || requestedIso3 || "—",
    capital: countryCapital(country.capital) || reference?.capital || "No capital listed",
    region: region || reference?.region || "Not classified",
    population:
      typeof population === "number" && Number.isFinite(population)
        ? `${new Intl.NumberFormat("en-US").format(population)} people`
        : reference?.population ?? "Not reported",
    gdp: reference?.gdp ?? "Not provided",
    risk: "UNASSESSED",
    summary:
      reference
        ? "Country metadata is sourced from REST Countries; nominal GDP is a rounded 2024 offline reference estimate. Geopolitical risk is not provided by either source."
        : "Country metadata is sourced from REST Countries. GDP and geopolitical risk assessments are not provided by this source.",
    source: reference
      ? "REST COUNTRIES API // GDP 2024 REFERENCE"
      : "REST COUNTRIES API",
  };
}

function localProfile(
  name: string,
  iso2: string,
  iso3: string,
): CountryProfile | undefined {
  const normalizedName = normalizeCountryName(name);
  const reference = countryReferences.find(
    (entry) =>
      (iso2 && entry.iso2 === iso2) ||
      (iso3 && entry.iso3 === iso3) ||
      (normalizedName &&
        (normalizeCountryName(entry.name) === normalizedName ||
          (normalizedName === "unitedstatesofamerica" &&
            entry.iso2 === "US") ||
          (normalizedName === "turkey" && entry.iso2 === "TR"))),
  );
  if (!reference) return undefined;

  return {
    name: reference.name,
    iso2: reference.iso2,
    iso3: reference.iso3,
    capital: reference.capital,
    region: reference.region,
    population: `${formatPopulation(reference.population)} (2024 ref.)`,
    gdp: `${formatGdp(reference.gdpBillions)} nominal (2024 ref.)`,
    risk: "UNASSESSED",
    summary:
      "Offline reference profile for major economies. Population and nominal GDP are rounded 2024 estimates, not live measurements.",
    source: "LOCAL REFERENCE // 2024 ESTIMATES",
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const name = searchParams.get("name")?.trim().slice(0, 100);
  const iso2 = searchParams.get("iso2")?.trim().toUpperCase();
  const iso3 = searchParams.get("iso3")?.trim().toUpperCase();

  if (!name && !iso2 && !iso3) {
    return NextResponse.json(
      { error: "Provide a country name or ISO-2 code." },
      { status: 400 },
    );
  }

  const isoCode =
    iso2 && /^[A-Z]{2}$/.test(iso2)
      ? iso2
      : iso3 && /^[A-Z]{3}$/.test(iso3)
        ? iso3
        : "";
  const urls = isoCode
    ? [
        `https://restcountries.com/v3.1/alpha/${encodeURIComponent(isoCode)}?fields=${fields}`,
      ]
    : [];
  if (name) {
    urls.push(
      `https://restcountries.com/v3.1/name/${encodeURIComponent(name)}?fields=${fields}`,
    );
  }

  const errors: string[] = [];
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0",
        },
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        throw new Error(`REST Countries returned HTTP ${response.status}`);
      }
      const country = firstCountry(await response.json());
      if (!country) {
        throw new Error("REST Countries returned no country record.");
      }
      return NextResponse.json(
        toCountryProfile(
          country,
          name ?? countryCommonName(country.name) ?? "",
          iso2 ?? "",
          iso3 ?? "",
        ),
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    } catch (error) {
      errors.push(
        error instanceof Error ? error.message : "REST Countries request failed.",
      );
    }
  }

  const fallback = localProfile(name ?? "", iso2 ?? "", iso3 ?? "");
  if (fallback) {
    return NextResponse.json(fallback, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }

  console.error("REST Countries failed and no local reference matched.", errors);
  return NextResponse.json(
    {
      name: name ?? "Unknown country",
      iso2: iso2 || "—",
      iso3: iso3 || "—",
      capital: "Not in offline reference",
      region: "Not in offline reference",
      population: "Not in offline reference",
      gdp: "Not in offline reference",
      risk: "UNASSESSED",
      summary:
        `Live country metadata could not be reached and this country is outside the local reference set. ${errors.join(" ")}`.trim(),
      source: "PROFILE DATA GAP",
    } satisfies CountryProfile,
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
