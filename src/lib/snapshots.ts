import fs from "fs/promises";
import path from "path";
import { getSurvivalStudy } from "./coingecko";
import { PoolRecord } from "./types";

export interface SnapshotPoint {
  ts: string;
  reserveUsd: number;
  priceUsd: number;
  volume24hUsd: number;
  uniqueTraders24h: number;
  survivalScore: number;
}

export interface TrackedPoolHistory {
  address: string;
  name: string;
  baseSymbol: string;
  dexName: string;
  firstSeenAt: string;
  lastSeenAt: string;
  initialReserveUsd: number;
  initialPriceUsd: number;
  latestReserveUsd: number;
  latestPriceUsd: number;
  peakReserveUsd: number;
  reserveChangePct: number;
  priceChangePct: number;
  observations: SnapshotPoint[];
  trajectoryStatus: "Expanding" | "Holding" | "Draining" | "Rugged (<$5K)";
}

export interface LongitudinalStore {
  version: number;
  startedAt: string;
  lastCapturedAt: string;
  snapshotCount: number;
  snapshotsTimeline: {
    ts: string;
    totalPools: number;
    survivalRate25k: number;
    totalLiquidityUsd: number;
    totalVolume24hUsd: number;
  }[];
  trackedPools: Record<string, TrackedPoolHistory>;
}

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "survival-history.json");
const MIN_UNAUTH_CAPTURE_INTERVAL_MS = 15 * 60_000;
const MAX_TRACKED_POOLS = 2000;
let snapshotWriteLock: Promise<unknown> = Promise.resolve();

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readLongitudinalStore(): Promise<LongitudinalStore | null> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    return JSON.parse(raw) as LongitudinalStore;
  } catch {
    return null;
  }
}

function classifyTrajectory(
  initialReserve: number,
  latestReserve: number
): TrackedPoolHistory["trajectoryStatus"] {
  if (latestReserve < 5_000) return "Rugged (<$5K)";
  if (initialReserve <= 0) return "Holding";
  const pct = ((latestReserve - initialReserve) / initialReserve) * 100;
  if (pct >= 12) return "Expanding";
  if (pct <= -25) return "Draining";
  return "Holding";
}

export async function captureLongitudinalSnapshot(
  existingPools?: PoolRecord[],
  force = false
): Promise<LongitudinalStore> {
  const run = async (): Promise<LongitudinalStore> => {
    let store = await readLongitudinalStore();

    // Avoid duplicate or unauthenticated rapid captures unless authorized force=true
    if (
      store &&
      !force &&
      Date.now() - new Date(store.lastCapturedAt).getTime() < MIN_UNAUTH_CAPTURE_INTERVAL_MS
    ) {
      return store;
    }

    const study = existingPools ? null : await getSurvivalStudy();
    const pools = existingPools || study!.pools;
    const nowIso = new Date().toISOString();

    if (!store) {
      store = {
        version: 1,
        startedAt: nowIso,
        lastCapturedAt: nowIso,
        snapshotCount: 0,
        snapshotsTimeline: [],
        trackedPools: {},
      };
    }

  for (const p of pools) {
    const point: SnapshotPoint = {
      ts: nowIso,
      reserveUsd: Math.round(p.reserveUsd * 100) / 100,
      priceUsd: p.priceUsd,
      volume24hUsd: Math.round(p.volume24hUsd * 100) / 100,
      uniqueTraders24h: p.uniqueTraders24h,
      survivalScore: p.survivalScore,
    };

    const existing = store.trackedPools[p.address];
    if (!existing) {
      store.trackedPools[p.address] = {
        address: p.address,
        name: p.name,
        baseSymbol: p.baseSymbol,
        dexName: p.dexName,
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        initialReserveUsd: point.reserveUsd,
        initialPriceUsd: point.priceUsd,
        latestReserveUsd: point.reserveUsd,
        latestPriceUsd: point.priceUsd,
        peakReserveUsd: point.reserveUsd,
        reserveChangePct: 0,
        priceChangePct: 0,
        observations: [point],
        trajectoryStatus: classifyTrajectory(point.reserveUsd, point.reserveUsd),
      };
    } else {
      const obs = [...existing.observations, point].slice(-96); // keep up to 96 hourly points
      const reserveChangePct =
        existing.initialReserveUsd > 0
          ? Math.round(((point.reserveUsd - existing.initialReserveUsd) / existing.initialReserveUsd) * 1000) / 10
          : 0;
      const priceChangePct =
        existing.initialPriceUsd > 0
          ? Math.round(((point.priceUsd - existing.initialPriceUsd) / existing.initialPriceUsd) * 1000) / 10
          : 0;

      store.trackedPools[p.address] = {
        ...existing,
        lastSeenAt: nowIso,
        latestReserveUsd: point.reserveUsd,
        latestPriceUsd: point.priceUsd,
        peakReserveUsd: Math.max(existing.peakReserveUsd, point.reserveUsd),
        reserveChangePct,
        priceChangePct,
        observations: obs,
        trajectoryStatus: classifyTrajectory(existing.initialReserveUsd, point.reserveUsd),
      };
    }
  }

  const totalPools = pools.length;
  const survived25k = pools.filter((p) => p.reserveUsd >= 25_000).length;
  const totalLiquidityUsd = Math.round(pools.reduce((s, p) => s + p.reserveUsd, 0));
  const totalVolume24hUsd = Math.round(pools.reduce((s, p) => s + p.volume24hUsd, 0));

  store.snapshotCount += 1;
  store.lastCapturedAt = nowIso;
  store.snapshotsTimeline = [
    ...store.snapshotsTimeline,
    {
      ts: nowIso,
      totalPools,
      survivalRate25k: totalPools > 0 ? Math.round((survived25k / totalPools) * 1000) / 10 : 0,
      totalLiquidityUsd,
      totalVolume24hUsd,
    },
  ].slice(-240);

    const keys = Object.keys(store.trackedPools);
    if (keys.length > MAX_TRACKED_POOLS) {
      const sortedKeys = keys.sort(
        (a, b) =>
          new Date(store!.trackedPools[a].lastSeenAt).getTime() -
          new Date(store!.trackedPools[b].lastSeenAt).getTime()
      );
      for (const k of sortedKeys.slice(0, keys.length - MAX_TRACKED_POOLS)) {
        delete store.trackedPools[k];
      }
    }

    try {
      await ensureDir();
      const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(store, null, 2), "utf-8");
      await fs.rename(tmpPath, STORE_PATH);
    } catch {
      // On read-only serverless filesystems (e.g. Vercel runtime), return in-memory updated store cleanly
    }

    return store;
  };

  const next = snapshotWriteLock.then(run, run);
  snapshotWriteLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}
