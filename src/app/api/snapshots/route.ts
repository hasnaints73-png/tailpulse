import { NextRequest, NextResponse } from "next/server";
import { captureLongitudinalSnapshot, readLongitudinalStore } from "@/lib/snapshots";
import { checkRateLimit, hasValidSnapshotWriteToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(req, "snapshots-get", 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    let store = await readLongitudinalStore();
    if (!store) {
      store = await captureLongitudinalSnapshot(undefined, false);
    }
    return NextResponse.json(store);
  } catch {
    return NextResponse.json({ error: "Failed to read longitudinal snapshots" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "snapshots-post", 3, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Snapshot refresh rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const authorizedForce = hasValidSnapshotWriteToken(req);
    const store = await captureLongitudinalSnapshot(undefined, authorizedForce);
    return NextResponse.json(store);
  } catch {
    return NextResponse.json({ error: "Failed to capture snapshot" }, { status: 500 });
  }
}
