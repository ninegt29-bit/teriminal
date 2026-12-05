import { NextResponse } from "next/server";
import { searchLiveNews } from "@/services/intelligence";
import type { NewsFeedCategory } from "@/types/intelligence";

export const dynamic = "force-dynamic";

const feedCategories: NewsFeedCategory[] = [
  "GEOPOLITICS",
  "CENTRAL BANKS",
  "CPI & INFLATION",
  "GDP & LABOR",
  "OIL & ENERGY",
  "GOLD & METALS",
  "EQUITIES",
  "FX & CURRENCIES",
  "CRYPTO",
  "MARITIME",
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country")?.trim().slice(0, 100);
  const topic = searchParams.get("topic")?.trim().slice(0, 100);
  const requestedCategory = searchParams.get("category")?.trim().toUpperCase();
  if (
    requestedCategory &&
    requestedCategory !== "ALL" &&
    !feedCategories.includes(requestedCategory as NewsFeedCategory)
  ) {
    return NextResponse.json({ error: "Unsupported news category." }, { status: 400 });
  }
  const category = requestedCategory && requestedCategory !== "ALL"
    ? requestedCategory as NewsFeedCategory
    : undefined;
  const refresh = searchParams.get("refresh") === "1";
  try {
    const result = await searchLiveNews({ country, topic, category, refresh });
    const publisherItems = result.items.filter((item) => {
      if (!item.url) return true;
      try {
        const hostname = new URL(item.url).hostname.toLowerCase();
        return hostname !== "google.com" &&
          !hostname.endsWith(".google.com") &&
          hostname !== "news.google.com";
      } catch {
        return false;
      }
    });
    const items = category
      ? publisherItems.filter((item) => item.feedCategory === category)
      : publisherItems;
    return NextResponse.json({ ...result, items, live: items.length > 0 }, {
      status: items.length > 0 ? 200 : 503,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Live RSS news aggregation failed.", error);
    return NextResponse.json(
      {
        items: [],
        source: "LIVE RSS PROVIDERS UNAVAILABLE",
        live: false,
        notice:
          error instanceof Error
            ? `Live news providers unavailable: ${error.message}`
            : "Live news providers unavailable.",
        updatedAt: new Date().toISOString(),
      },
      {
        status: 502,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  }
}
