import { NextResponse } from "next/server";
import { getLiveMaritimeSnapshot } from "@/services/maritime";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = getLiveMaritimeSnapshot();
  return NextResponse.json(
    snapshot,
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
