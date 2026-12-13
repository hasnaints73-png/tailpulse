import { NextRequest, NextResponse } from "next/server";
import { getPoolDeepDive } from "@/lib/coingecko";
import { checkRateLimit, isValidSolanaAddress } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ address: string }> }
) {
  const rl = checkRateLimit(req, "pool-deep-dive", 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment and retry." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const { address } = await context.params;
    const cleanAddr = (address || "").replace(/^solana_/, "").trim();
    if (!isValidSolanaAddress(cleanAddr)) {
      return NextResponse.json({ error: "Invalid Solana pool address" }, { status: 400 });
    }
    const data = await getPoolDeepDive(cleanAddr);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=45, stale-while-revalidate=90",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to inspect Solana pool" }, { status: 502 });
  }
}
