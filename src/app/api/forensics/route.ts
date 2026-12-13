import { NextRequest, NextResponse } from "next/server";
import { getWashTradeForensics } from "@/lib/forensics";
import { checkRateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(req, "forensics", 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const report = await getWashTradeForensics();
    return NextResponse.json(report, {
      headers: {
        "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to compute wash-trade forensics" }, { status: 502 });
  }
}
