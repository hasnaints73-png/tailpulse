import { NextResponse } from "next/server";
import { getNarratives } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getNarratives();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=240",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load narrative rotation data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
