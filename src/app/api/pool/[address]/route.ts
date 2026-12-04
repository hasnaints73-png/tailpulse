import { NextRequest, NextResponse } from "next/server";
import { getPoolDeepDive } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await context.params;
    if (!address || address.length < 20) {
      return NextResponse.json({ error: "Invalid Solana pool address" }, { status: 400 });
    }
    const data = await getPoolDeepDive(address);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=45, stale-while-revalidate=90",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to inspect Solana pool";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
