import { NextResponse } from "next/server";
import { captureLongitudinalSnapshot, readLongitudinalStore } from "@/lib/snapshots";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    let store = await readLongitudinalStore();
    if (!store) {
      store = await captureLongitudinalSnapshot();
    }
    return NextResponse.json(store);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read longitudinal snapshots";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const store = await captureLongitudinalSnapshot(undefined, true);
    return NextResponse.json(store);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to capture snapshot";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
