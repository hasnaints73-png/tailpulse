import { NextResponse } from "next/server";
import { getSurvivalStudy } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getSurvivalStudy();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load Solana survival data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
