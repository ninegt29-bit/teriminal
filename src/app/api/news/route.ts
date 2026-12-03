import { NextResponse } from "next/server";
import { searchLiveNews } from "@/services/intelligence";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country")?.trim().slice(0, 100);
  const topic = searchParams.get("topic")?.trim().slice(0, 100);
  const refresh = searchParams.get("refresh") === "1";
  try {
    const result = await searchLiveNews({ country, topic, refresh });
    return NextResponse.json(result, {
      status: result.live ? 200 : 503,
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
