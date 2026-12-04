import { NextResponse } from "next/server";
import { getWashTradeForensics } from "@/lib/forensics";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const report = await getWashTradeForensics();
    return NextResponse.json(report, {
      headers: {
        "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to compute wash-trade forensics";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
