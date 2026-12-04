import type {
  CountryProfile,
  NewsFeedCategory,
  NewsItem,
} from "@/types/intelligence";

const categoryRules: Array<{
  category: NewsItem["category"];
  pattern: RegExp;
}> = [
  { category: "TRADE", pattern: /tariff|trade|export|import|sanction|supply chain/i },
  { category: "SECURITY", pattern: /military|security|conflict|defense|naval|attack/i },
  { category: "ENERGY", pattern: /oil|gas|energy|crude|lng|opec|pipeline/i },
  { category: "MONETARY", pattern: /central bank|rate|inflation|currency|fed |ecb|macro/i },
];

const negativeSignals =
  /\b(escalat|attack|strike|crisis|sanction|risk|threat|clash|disrupt|decline|fall|loss|war|shortage)\w*/i;
const positiveSignals =
  /\b(agreement|deal|growth|surge|advance|rebound|ease|reopen|cooperation|record high)\w*/i;

const headlineLocations: Array<{
  pattern: RegExp;
  name: string;
  iso2: string;
  coordinates: [number, number];
}> = [
  { pattern: /\b(united states|u\.s\.|washington|white house)\b/i, name: "United States", iso2: "US", coordinates: [-98.5, 39.8] },
  { pattern: /\b(china|beijing)\b/i, name: "China", iso2: "CN", coordinates: [104.2, 35.9] },
  { pattern: /\b(iran|tehran)\b/i, name: "Iran", iso2: "IR", coordinates: [53.7, 32.4] },
  { pattern: /\b(israel|jerusalem|gaza)\b/i, name: "Israel", iso2: "IL", coordinates: [34.8, 31.0] },
  { pattern: /\b(ukraine|kyiv)\b/i, name: "Ukraine", iso2: "UA", coordinates: [31.2, 48.4] },
  { pattern: /\b(russia|moscow)\b/i, name: "Russia", iso2: "RU", coordinates: [105.3, 61.5] },
  { pattern: /\b(singapore|malacca)\b/i, name: "Singapore", iso2: "SG", coordinates: [103.8, 1.35] },
  { pattern: /\b(germany|berlin|frankfurt|ecb)\b/i, name: "Germany", iso2: "DE", coordinates: [10.45, 51.16] },
  { pattern: /\b(egypt|suez|cairo)\b/i, name: "Egypt", iso2: "EG", coordinates: [30.8, 26.8] },
  { pattern: /\b(taiwan|taipei)\b/i, name: "Taiwan", iso2: "TW", coordinates: [121, 23.7] },
];

export function getCountryProfile(
  name: string,
  iso2: string,
  iso3 = "",
): CountryProfile {
  return {
    name,
    iso2: iso2 || "—",
    iso3: iso3 || iso2 || "—",
    capital: "LOADING",
    region: "LOADING",
    population: "LOADING",
    gdp: "Not provided",
    risk: "UNASSESSED",
    summary:
      "Loading country metadata from REST Countries. Country intelligence below is sourced from current news feeds.",
  };
}

export function classifyHeadline(
  headline: string,
): Pick<NewsItem, "category" | "classification" | "sentiment"> {
  const matchedCategory = categoryRules.find(({ pattern }) =>
    pattern.test(headline),
  );
  const classification: NonNullable<NewsItem["classification"]> =
    /tariff|dut(y|ies)|trade restriction/i.test(headline)
      ? "TARIFFS"
      : /maritime|shipping|ship|strait|port|vessel|canal/i.test(headline)
        ? "MARITIME"
        : /oil|gas|energy|crude|lng|opec|pipeline/i.test(headline)
          ? "ENERGY"
          : /central bank|rate|inflation|currency|fed |ecb|macro/i.test(headline)
            ? "MACRO"
            : "DIPLOMACY";
  return {
    category: matchedCategory?.category ?? "DIPLOMACY",
    classification,
    sentiment: negativeSignals.test(headline)
      ? "NEGATIVE"
      : positiveSignals.test(headline)
        ? "POSITIVE"
        : "NEUTRAL",
  };
}

type LiveNewsRequest = {
  country?: string;
  topic?: string;
  category?: NewsFeedCategory;
  refresh?: boolean;
};

type LiveNewsResult = {
  items: NewsItem[];
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

type RssProvider = {
  name: string;
  url: string;
};

type NewsCacheEntry = {
  expiresAt: number;
  result: LiveNewsResult;
};

const NEWS_CACHE_TTL_MS = 120_000;
const BBC_WORLD_RSS: RssProvider = {
  name: "BBC WORLD RSS",
  url: "https://feeds.bbci.co.uk/news/world/rss.xml",
};
const AL_JAZEERA_RSS: RssProvider = {
  name: "AL JAZEERA RSS",
  url: "https://www.aljazeera.com/xml/rss/all.xml",
};
type NewsPillar = "GEOPOLITICS" | "COMMODITIES" | "MACRO" | "MARITIME";
const globalNewsStreams: Array<{
  pillar: NewsPillar;
  query: string;
}> = [
  {
    pillar: "GEOPOLITICS",
    query:
      "geopolitics OR sanctions OR tariffs OR military conflict OR Strait of Hormuz OR Red Sea OR shipping when:1d",
  },
  {
    pillar: "COMMODITIES",
    query:
      "(Brent crude OR WTI oil OR gold price OR silver OR Bitcoin OR crypto OR S&P 500 OR Nasdaq OR dollar OR yen) when:1d",
  },
  {
    pillar: "MACRO",
    query:
      "(CPI OR PPI OR inflation OR GDP OR Federal Reserve OR interest rates OR payrolls OR jobs report OR central bank OR Treasury) when:2d",
  },
  {
    pillar: "MARITIME",
    query:
      "(shipping OR supply chain OR Strait of Malacca OR Red Sea OR Suez Canal) when:2d",
  },
];
const categoryQueries: Record<NewsFeedCategory, string> = {
  GEOPOLITICS: "(geopolitics OR sanctions OR tariffs OR conflict OR war) when:1d",
  "CENTRAL BANKS": "(FOMC OR central bank OR Federal Reserve OR Powell OR interest rates OR Treasury) when:2d",
  "CPI & INFLATION": "(CPI OR PPI OR inflation OR consumer prices) when:2d",
  "GDP & LABOR": "(GDP OR payrolls OR jobs report OR unemployment OR labor market) when:2d",
  "OIL & ENERGY": "(Brent OR WTI OR OPEC OR crude oil OR energy) when:1d",
  "GOLD & METALS": "(gold OR silver OR bullion OR precious metals) when:1d",
  EQUITIES: "(Nasdaq OR S&P 500 OR Dow Jones OR equities OR stocks) when:1d",
  "FX & CURRENCIES": "(foreign exchange OR dollar OR euro OR yen OR currency markets) when:1d",
  CRYPTO: "(Bitcoin OR cryptocurrency OR Ethereum OR crypto markets) when:1d",
  MARITIME: "(shipping OR tanker OR Strait of Hormuz OR Malacca OR Suez OR Red Sea) when:2d",
};
const countryAliases: Record<string, string[]> = {
  "united states": ["u s", "usa", "america", "washington", "white house"],
  "united kingdom": ["uk", "britain", "british", "london"],
  "south korea": ["korea", "seoul"],
  "north korea": ["pyongyang"],
  "united arab emirates": ["uae", "emirates", "dubai", "abu dhabi"],
  "saudi arabia": ["saudi", "riyadh"],
  "russia": ["moscow", "kremlin"],
  "china": ["beijing", "chinese"],
  "iran": ["tehran", "iranian"],
  "israel": ["jerusalem", "israeli", "gaza"],
  "ukraine": ["kyiv", "ukrainian"],
  "egypt": ["cairo", "egyptian"],
  "taiwan": ["taipei"],
  "japan": ["tokyo", "japanese"],
  "india": ["new delhi", "indian"],
};

const newsCacheRoot = globalThis as typeof globalThis & {
  __aetherLiveNewsCache?: Map<string, NewsCacheEntry>;
};

function getNewsCache() {
  if (!newsCacheRoot.__aetherLiveNewsCache) {
    newsCacheRoot.__aetherLiveNewsCache = new Map();
  }
  return newsCacheRoot.__aetherLiveNewsCache;
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => {
      const point = Number.parseInt(code, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/&#(\d+);/g, (_, code: string) => {
      const point = Number.parseInt(code, 10);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'");
}

function cleanXmlText(value: string) {
  return decodeXml(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classifyFeedCategory(text: string): NewsFeedCategory {
  if (/shipping|maritime|tanker|strait|suez|malacca|red sea|port|vessel/i.test(text)) return "MARITIME";
  if (/cpi|ppi|inflation|consumer prices|producer prices/i.test(text)) return "CPI & INFLATION";
  if (/gdp|payroll|employment|unemployment|jobs report|labor market|labour market/i.test(text)) return "GDP & LABOR";
  if (/opec|brent|wti|crude|oil|natural gas|lng|energy/i.test(text)) return "OIL & ENERGY";
  if (/gold|silver|bullion|precious metals/i.test(text)) return "GOLD & METALS";
  if (/bitcoin|crypto|cryptocurrency|ethereum/i.test(text)) return "CRYPTO";
  if (/fx|forex|currency|currencies|dollar|euro|yen|exchange rate/i.test(text)) return "FX & CURRENCIES";
  if (/nasdaq|s&p|dow|equities|stocks|shares|wall street/i.test(text)) return "EQUITIES";
  if (/fomc|federal reserve|central bank|powell|interest rates|treasury|ecb|bank of japan/i.test(text)) return "CENTRAL BANKS";
  return "GEOPOLITICS";
}

function detectImpactAssets(text: string) {
  const assets: string[] = [];
  if (/\b(hormuz|opec|tanker|brent|wti|oil)\b/i.test(text)) assets.push("BRENT / WTI");
  if (/\b(fomc|cpi|ppi|powell|fed|rates|treasury)\b/i.test(text)) assets.push("DXY / UST10Y / BTC");
  if (/\b(gold|silver|bullion)\b/i.test(text)) assets.push("XAU / XAG");
  if (/\b(tariff|china|nasdaq|s&p|dow)\b/i.test(text)) assets.push("SPX / NDX");
  if (/\b(malacca|suez|shipping|red sea)\b/i.test(text)) assets.push("FREIGHT / BDRY");
  return assets;
}

const headlineStopWords = new Set([
  "about", "after", "amid", "among", "and", "are", "for", "from", "has",
  "have", "into", "its", "over", "says", "that", "the", "their", "this",
  "under", "was", "with", "will",
]);

function headlineKeywords(headline: string) {
  return new Set(
    normalizeText(headline)
      .split(" ")
      .filter((word) => word.length > 2 && !headlineStopWords.has(word)),
  );
}

function clusterNewsStories(items: NewsItem[]): NewsItem[] {
  const clusters: NewsItem[][] = [];
  for (const item of items) {
    const keywords = headlineKeywords(item.headline);
    const cluster = clusters.find((candidate) => {
      const otherKeywords = headlineKeywords(candidate[0].headline);
      const union = new Set([...keywords, ...otherKeywords]);
      if (union.size === 0) return false;
      const intersection = [...keywords].filter((word) => otherKeywords.has(word)).length;
      return intersection / union.size >= 0.6;
    });
    if (cluster) cluster.push(item);
    else clusters.push([item]);
  }
  return clusters.map(([primary, ...related]) => ({
    ...primary,
    relatedCount: related.length,
    relatedSources: related.map((item) => ({
      headline: item.headline,
      source: item.source,
      url: item.url,
    })),
  }));
}

function xmlTag(block: string, tag: string) {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(
    new RegExp(`<${escapedTag}\\b[^>]*>([\\s\\S]*?)<\\/${escapedTag}\\s*>`, "i"),
  );
  return match?.[1] ? cleanXmlText(match[1]) : "";
}

function mentionsCountry(text: string, countryName: string) {
  const normalizedText = ` ${normalizeText(text)} `;
  const normalizedCountry = normalizeText(countryName);
  const terms = [normalizedCountry, ...(countryAliases[normalizedCountry] ?? [])];
  const headlineLocation = headlineLocations.find(
    (location) => normalizeText(location.name) === normalizedCountry,
  );
  return terms.some((term) => normalizedText.includes(` ${normalizeText(term)} `)) ||
    (headlineLocation?.pattern.test(text) ?? false);
}

function formatPublishedAt(value: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value || "DATE NOT PROVIDED";
  return `${new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp))} UTC`;
}

function parseRss(
  xml: string,
  source: string,
  request: LiveNewsRequest,
  filterForRequest: boolean,
): NewsItem[] {
  const blocks = xml.match(/<item\b[^>]*>[\s\S]*?<\/item\s*>/gi) ?? [];
  return blocks.flatMap((block, index) => {
    const headline = xmlTag(block, "title");
    const rawUrl = xmlTag(block, "link");
    if (!headline || !rawUrl) return [];
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return [];
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return [];

    const excerpt = xmlTag(block, "description");
    const text = `${headline} ${excerpt}`;
    if (
      filterForRequest &&
      request.country &&
      !mentionsCountry(text, request.country)
    ) {
      return [];
    }
    if (
      filterForRequest &&
      request.topic &&
      !normalizeText(text).includes(normalizeText(request.topic))
    ) {
      return [];
    }

    const rawPublishedAt = xmlTag(block, "pubDate");
    const publishedTimestamp = Date.parse(rawPublishedAt);
    const classification = classifyHeadline(headline);
    const feedCategory = classifyFeedCategory(`${headline} ${excerpt}`);
    const impactAssets = detectImpactAssets(`${headline} ${excerpt}`);
    const matchedLocation = request.country
      ? undefined
      : headlineLocations.find(({ pattern }) => pattern.test(headline));
    const sourceName = xmlTag(block, "source") || source;
    const articleText = excerpt
      ? `RSS excerpt: ${excerpt}`
      : "This live RSS item contains headline metadata only. Open the publisher source for the full article.";
    return [{
      id: `rss-${source.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index}-${url.toString()}`,
      headline,
      countryName:
        request.country ??
        matchedLocation?.name ??
        "Global Intelligence",
      iso2: matchedLocation?.iso2 ?? "",
      ...classification,
      feedCategory,
      impactAssets,
      relatedCount: 0,
      relatedSources: [],
      publishedAt: formatPublishedAt(rawPublishedAt),
      publishedTimestamp: Number.isFinite(publishedTimestamp)
        ? publishedTimestamp
        : undefined,
      location: matchedLocation?.coordinates ?? null,
      summary: excerpt || `Live report from ${sourceName}.`,
      article: articleText,
      url: url.toString(),
      impact: `Automated headline classification: ${classification.category}; sentiment: ${classification.sentiment}. Analyst validation is required.`,
      source: sourceName,
    }];
  }).sort(
    (left, right) =>
      (right.publishedTimestamp ?? 0) - (left.publishedTimestamp ?? 0),
  );
}

function googleNewsUrl(request: LiveNewsRequest) {
  const country = request.country?.replace(/["\r\n]/g, " ").trim();
  const topic = request.topic?.replace(/["\r\n]/g, " ").trim();
  const query = topic
    ? `"${topic}" (shipping OR maritime OR port OR vessel)`
    : country
      ? `"${country}"`
      : "(geopolitics OR trade OR tariffs OR maritime OR sanctions OR energy OR central banks OR conflict)";
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", query);
  url.searchParams.set("hl", "en-US");
  url.searchParams.set("gl", "US");
  url.searchParams.set("ceid", "US:en");
  return url.toString();
}

function googleNewsSearchUrl(query: string) {
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", query);
  url.searchParams.set("hl", "en-US");
  url.searchParams.set("gl", "US");
  url.searchParams.set("ceid", "US:en");
  return url.toString();
}

function classifyNewsPillar(
  headline: string,
  fallback: NewsPillar,
): NewsPillar {
  if (/shipping|supply chain|strait|red sea|suez canal|maritime|port|vessel/i.test(headline)) {
    return "MARITIME";
  }
  if (/brent|wti|crude|oil|gold|bitcoin|\bS&P 500\b|commodity|commodities/i.test(headline)) {
    return "COMMODITIES";
  }
  if (/cpi|ppi|inflation|\bgdp\b|federal reserve|interest rate|payroll|employment|central bank/i.test(headline)) {
    return "MACRO";
  }
  if (/geopolit|sanction|tariff|military conflict|war|ceasefire|diplomac/i.test(headline)) {
    return "GEOPOLITICS";
  }
  return fallback;
}

async function fetchRss(
  provider: RssProvider,
  request: LiveNewsRequest,
  filterForRequest: boolean,
) {
  const response = await fetch(provider.url, {
    cache: "no-store",
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) {
    throw new Error(`${provider.name} returned HTTP ${response.status}`);
  }
  const xml = await response.text();
  if (!/<item\b/i.test(xml)) {
    throw new Error(`${provider.name} returned an invalid RSS feed`);
  }
  return parseRss(xml, provider.name, request, filterForRequest);
}

function rememberLiveResult(
  key: string,
  items: NewsItem[],
  source: string,
  limit = 12,
): LiveNewsResult {
  const clusteredItems = clusterNewsStories([...items].sort(
    (left, right) =>
      (right.publishedTimestamp ?? 0) - (left.publishedTimestamp ?? 0),
  ));
  const result: LiveNewsResult = {
    items: clusteredItems.slice(0, limit),
    source,
    live: items.length > 0,
    updatedAt: new Date().toISOString(),
  };
  if (result.live) {
    getNewsCache().set(key, {
      expiresAt: Date.now() + NEWS_CACHE_TTL_MS,
      result,
    });
  }
  return result;
}

export async function searchLiveNews(
  request: LiveNewsRequest,
): Promise<LiveNewsResult> {
  const normalizedRequest = {
    country: request.country?.trim().slice(0, 100),
    topic: request.topic?.trim().slice(0, 100),
    category: request.category,
  };
  const key = normalizedRequest.country
    ? `country:${normalizedRequest.country.toLowerCase()}`
    : normalizedRequest.topic
      ? `topic:${normalizedRequest.topic.toLowerCase()}`
      : normalizedRequest.category
        ? `category:${normalizedRequest.category}`
      : "global";
  const cached = getNewsCache().get(key);
  if (!request.refresh && cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }
  if (cached) getNewsCache().delete(key);

  if (!normalizedRequest.country && !normalizedRequest.topic && normalizedRequest.category) {
    const provider: RssProvider = {
      name: `GOOGLE NEWS // ${normalizedRequest.category}`,
      url: googleNewsSearchUrl(categoryQueries[normalizedRequest.category]),
    };
    try {
      const items = await fetchRss(provider, normalizedRequest, false);
      return rememberLiveResult(
        key,
        items.filter((item) => item.feedCategory === normalizedRequest.category),
        provider.name,
        30,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Category news stream is unavailable.";
      console.warn(`Google News ${normalizedRequest.category} stream failed.`, error);
      return {
        items: [],
        source: provider.name,
        live: false,
        notice: message,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  if (!normalizedRequest.country && !normalizedRequest.topic) {
    const streamResults = await Promise.allSettled(
      globalNewsStreams.map(async (stream) => {
        const provider: RssProvider = {
          name: `GOOGLE NEWS // ${stream.pillar}`,
          url: googleNewsSearchUrl(stream.query),
        };
        const items = await fetchRss(provider, normalizedRequest, false);
        return items.map((item) => ({
          ...item,
          classification: classifyNewsPillar(item.headline, stream.pillar),
          feedCategory: classifyFeedCategory(`${item.headline} ${item.summary}`),
          impactAssets: detectImpactAssets(`${item.headline} ${item.summary}`),
        }));
      }),
    );
    const errors: string[] = [];
    const uniqueItems = new Map<string, NewsItem>();
    for (const [index, result] of streamResults.entries()) {
      if (result.status === "rejected") {
        const message =
          result.reason instanceof Error
            ? result.reason.message
            : `${globalNewsStreams[index].pillar} news stream failed.`;
        errors.push(`${globalNewsStreams[index].pillar}: ${message}`);
        console.warn(
          `Google News ${globalNewsStreams[index].pillar} stream failed.`,
          result.reason,
        );
        continue;
      }
      for (const item of result.value) {
        const key = normalizeText(item.headline);
        if (key && !uniqueItems.has(key)) uniqueItems.set(key, item);
      }
    }

    const items = [...uniqueItems.values()].sort(
      (left, right) =>
        (right.publishedTimestamp ?? 0) - (left.publishedTimestamp ?? 0),
    );
    if (items.length > 0) {
      const liveStreamCount = streamResults.filter(
        (result) => result.status === "fulfilled" && result.value.length > 0,
      ).length;
      return rememberLiveResult(
        key,
        items,
        `GOOGLE NEWS // ${liveStreamCount}/4 STREAMS`,
        30,
      );
    }

    return {
      items: [],
      source: "GOOGLE NEWS STREAMS UNAVAILABLE",
      live: false,
      notice: errors.join(" ") || "Google News streams returned no articles.",
      updatedAt: new Date().toISOString(),
    };
  }

  const googleProvider = {
    name: "GOOGLE NEWS RSS",
    url: googleNewsUrl(normalizedRequest),
  };
  const errors: string[] = [];
  try {
    const items = await fetchRss(googleProvider, normalizedRequest, false);
    if (items.length > 0) {
      return rememberLiveResult(key, items, googleProvider.name);
    }
    errors.push("Google News RSS returned no matching articles.");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Google News RSS is unavailable.";
    errors.push(message);
    console.warn("Primary live news provider unavailable.", message);
  }

  const fallbackResults = await Promise.all(
    [BBC_WORLD_RSS, AL_JAZEERA_RSS].map(async (provider) => {
      try {
        return {
          provider,
          items: await fetchRss(provider, normalizedRequest, true),
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : `${provider.name} unavailable.`;
        errors.push(message);
        console.warn("Fallback live news provider unavailable.", message);
        return { provider, items: [] as NewsItem[] };
      }
    }),
  );
  const availableItems = fallbackResults.flatMap((result) => result.items);
  const sources = [...new Set(
    fallbackResults
      .filter((result) => result.items.length > 0)
      .map((result) => result.provider.name),
  )];
  if (availableItems.length > 0) {
    return rememberLiveResult(key, availableItems, sources.join(" + "));
  }

  return {
    items: [],
    source: "LIVE RSS PROVIDERS UNAVAILABLE",
    live: false,
    notice: errors.join(" "),
    updatedAt: new Date().toISOString(),
  };
}
