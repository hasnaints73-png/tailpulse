import {
  CohortId,
  CohortStat,
  DexBreakdown,
  NarrativeSector,
  NarrativesPayload,
  PoolCandle,
  PoolDeepDivePayload,
  PoolRecord,
  PoolTradeItem,
  SolanaLeaderToken,
  SurvivalStudyPayload,
} from "./types";
import { inspectSolanaMint } from "./solana";
import { isValidSolanaAddress } from "./security";

type Tier = "demo" | "pro";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

const MAX_CACHE_ENTRIES = 250;
const MAX_STALE_MS = 300_000;
const memCache = new Map<string, CacheEntry<unknown>>();

function setBoundedCache<T>(key: string, value: T, ttlMs: number) {
  if (key.length > 256) return;
  const now = Date.now();
  if (memCache.has(key)) memCache.delete(key);
  if (memCache.size >= MAX_CACHE_ENTRIES) {
    for (const [k, v] of memCache) {
      if (v.staleUntil <= now) memCache.delete(k);
      if (memCache.size < MAX_CACHE_ENTRIES * 0.8) break;
    }
    if (memCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = memCache.keys().next().value;
      if (oldest) memCache.delete(oldest);
    }
  }
  memCache.set(key, {
    value,
    expiresAt: now + ttlMs,
    staleUntil: now + ttlMs + MAX_STALE_MS,
  });
}

function getApiConfig(): { tier: Tier; baseUrl: string; headers: Record<string, string> } {
  const key = process.env.COINGECKO_API_KEY?.trim() || "";
  const tier: Tier = process.env.COINGECKO_API_TIER === "pro" ? "pro" : "demo";
  const baseUrl =
    tier === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";

  const headers: Record<string, string> = { Accept: "application/json" };
  if (key) {
    headers[tier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = key;
  }
  return { tier, baseUrl, headers };
}

async function cgFetch<T>(path: string, ttlMs = 90_000): Promise<T> {
  const { tier, baseUrl, headers } = getApiConfig();
  const cacheKey = `${tier}:${path}`;
  const now = Date.now();
  const hit = cacheKey.length <= 256 ? memCache.get(cacheKey) : undefined;
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      if (hit && hit.staleUntil > now) return hit.value as T;
      throw new Error(`Upstream market data request failed (HTTP ${res.status})`);
    }

    const json = (await res.json()) as T;
    setBoundedCache(cacheKey, json, ttlMs);
    return json;
  } catch (err) {
    if (hit && hit.staleUntil > now) return hit.value as T;
    throw err;
  }
}

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function classifyCohort(ageHours: number | null): CohortId {
  if (ageHours === null || ageHours < 6) return "fresh_6h";
  if (ageHours < 24) return "day_1";
  if (ageHours < 24 * 7) return "week_1";
  if (ageHours < 24 * 30) return "month_1";
  return "veteran_30d";
}

function computeSurvivalScore(input: {
  reserveUsd: number;
  volume24hUsd: number;
  ageHours: number | null;
  uniqueTraders24h: number;
  buyPressurePct: number;
  lockedLiquidityPct: number | null;
}): { score: number; status: PoolRecord["survivalStatus"] } {
  // Liquidity depth (0-35)
  const liqScore =
    input.reserveUsd >= 500_000
      ? 35
      : input.reserveUsd >= 100_000
      ? 29
      : input.reserveUsd >= 50_000
      ? 23
      : input.reserveUsd >= 25_000
      ? 16
      : input.reserveUsd >= 10_000
      ? 9
      : 3;

  // Age resilience (0-25)
  const age = input.ageHours ?? 0;
  const ageScore =
    age >= 24 * 30 ? 25 : age >= 24 * 7 ? 20 : age >= 24 ? 13 : age >= 6 ? 7 : 3;

  // Organic trader breadth (0-20)
  const traderScore =
    input.uniqueTraders24h >= 500
      ? 20
      : input.uniqueTraders24h >= 150
      ? 16
      : input.uniqueTraders24h >= 40
      ? 11
      : input.uniqueTraders24h >= 10
      ? 6
      : 2;

  // Volume health & balanced order flow (0-20)
  const vtl = input.reserveUsd > 0 ? input.volume24hUsd / input.reserveUsd : 0;
  const volHealth = vtl >= 0.15 && vtl <= 12 ? 12 : vtl > 0.03 ? 7 : 2;
  const flowBalance = input.buyPressurePct >= 42 && input.buyPressurePct <= 68 ? 8 : 4;
  const lockBonus = input.lockedLiquidityPct && input.lockedLiquidityPct >= 50 ? 4 : 0;

  const score = Math.min(100, Math.round(liqScore + ageScore + traderScore + volHealth + flowBalance + lockBonus));
  const status: PoolRecord["survivalStatus"] =
    score >= 72 ? "Thriving" : score >= 52 ? "Surviving" : score >= 34 ? "Fragile" : "At Risk";

  return { score, status };
}

interface RawIncludedItem {
  id: string;
  type: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string | null;
  };
}

interface RawPoolItem {
  id: string;
  attributes: {
    address?: string;
    name?: string;
    base_token_price_usd?: string;
    reserve_in_usd?: string;
    fdv_usd?: string | null;
    market_cap_usd?: string | null;
    pool_created_at?: string | null;
    locked_liquidity_percentage?: string | null;
    volume_usd?: { h1?: string; h24?: string };
    price_change_percentage?: { h1?: string; h24?: string };
    transactions?: {
      h24?: {
        buys?: number;
        sells?: number;
        buyers?: number;
        sellers?: number;
        unique_traders?: number;
      };
    };
  };
  relationships?: {
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
}

interface RawPoolListResponse {
  data?: RawPoolItem[];
  included?: RawIncludedItem[];
}

function normalizePool(
  raw: RawPoolItem,
  includedMap: Map<string, RawIncludedItem>,
  sourceBucket: PoolRecord["sourceBucket"]
): PoolRecord {
  const a = raw.attributes || {};
  const baseTokenId = raw.relationships?.base_token?.data?.id || "";
  const quoteTokenId = raw.relationships?.quote_token?.data?.id || "";
  const dexRelId = raw.relationships?.dex?.data?.id || "unknown";

  const baseInc = includedMap.get(baseTokenId)?.attributes;
  const quoteInc = includedMap.get(quoteTokenId)?.attributes;
  const dexInc = includedMap.get(dexRelId)?.attributes;

  const nameParts = (a.name || "TOKEN / SOL").split("/").map((s) => s.trim());
  const baseSymbol = baseInc?.symbol || nameParts[0] || "UNKNOWN";
  const quoteSymbol = quoteInc?.symbol || nameParts[1] || "SOL";
  const baseAddress = baseInc?.address || baseTokenId.replace(/^solana_/, "");

  const poolCreatedAt = a.pool_created_at || null;
  const ageHours = poolCreatedAt
    ? Math.max(0, (Date.now() - new Date(poolCreatedAt).getTime()) / 3_600_000)
    : null;

  const reserveUsd = num(a.reserve_in_usd, 0);
  const volume24hUsd = num(a.volume_usd?.h24, 0);
  const volume1hUsd = num(a.volume_usd?.h1, 0);
  const buys24h = num(a.transactions?.h24?.buys, 0);
  const sells24h = num(a.transactions?.h24?.sells, 0);
  const buyers24h = num(a.transactions?.h24?.buyers, 0);
  const sellers24h = num(a.transactions?.h24?.sellers, 0);
  const uniqueTraders24h = num(
    a.transactions?.h24?.unique_traders,
    Math.max(buyers24h, sellers24h)
  );
  const totalTx = buys24h + sells24h;
  const buyPressurePct = totalTx > 0 ? Math.round((buys24h / totalTx) * 1000) / 10 : 50;
  const volumeToLiquidity =
    reserveUsd > 0 ? Math.round((volume24hUsd / reserveUsd) * 100) / 100 : 0;
  const lockedLiquidityPct =
    a.locked_liquidity_percentage !== null && a.locked_liquidity_percentage !== undefined
      ? num(a.locked_liquidity_percentage, 0)
      : null;

  const { score, status } = computeSurvivalScore({
    reserveUsd,
    volume24hUsd,
    ageHours,
    uniqueTraders24h,
    buyPressurePct,
    lockedLiquidityPct,
  });

  const cleanDexName =
    dexInc?.name ||
    dexRelId
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    id: raw.id,
    address: a.address || raw.id.replace(/^solana_/, ""),
    name: a.name || `${baseSymbol} / ${quoteSymbol}`,
    baseSymbol,
    baseName: baseInc?.name || baseSymbol,
    baseAddress,
    baseImageUrl: baseInc?.image_url && baseInc.image_url !== "missing.png" ? baseInc.image_url : null,
    quoteSymbol,
    dexId: dexRelId,
    dexName: cleanDexName,
    sourceBucket,
    poolCreatedAt,
    ageHours: ageHours !== null ? Math.round(ageHours * 10) / 10 : null,
    cohort: classifyCohort(ageHours),
    priceUsd: num(a.base_token_price_usd, 0),
    reserveUsd,
    fdvUsd: a.fdv_usd ? num(a.fdv_usd, 0) : null,
    marketCapUsd: a.market_cap_usd ? num(a.market_cap_usd, 0) : null,
    volume24hUsd,
    volume1hUsd,
    priceChange24h: num(a.price_change_percentage?.h24, 0),
    priceChange1h: num(a.price_change_percentage?.h1, 0),
    buys24h,
    sells24h,
    buyers24h,
    sellers24h,
    uniqueTraders24h,
    buyPressurePct,
    volumeToLiquidity,
    lockedLiquidityPct,
    survivalScore: score,
    survivalStatus: status,
  };
}

const COHORT_META: { id: CohortId; label: string; shortLabel: string }[] = [
  { id: "fresh_6h", label: "Fresh Launches (< 6h)", shortLabel: "< 6h" },
  { id: "day_1", label: "First Day (6h – 24h)", shortLabel: "6h–24h" },
  { id: "week_1", label: "Week 1 (1d – 7d)", shortLabel: "1d–7d" },
  { id: "month_1", label: "Survivors (7d – 30d)", shortLabel: "7d–30d" },
  { id: "veteran_30d", label: "Established (30d+)", shortLabel: "30d+" },
];

export async function getSurvivalStudy(): Promise<SurvivalStudyPayload> {
  const { tier } = getApiConfig();
  const endpointsUsed: string[] = [];

  type BatchDef = { path: string; bucket: PoolRecord["sourceBucket"] };
  const batches: BatchDef[] =
    tier === "pro"
      ? [
          {
            path: "/onchain/pools/megafilter?networks=solana&sort=pool_created_at_desc&include=base_token,quote_token,dex&page=1",
            bucket: "megafilter",
          },
          {
            path: "/onchain/pools/megafilter?networks=solana&sort=h24_volume_usd_desc&include=base_token,quote_token,dex&page=1",
            bucket: "megafilter",
          },
          {
            path: "/onchain/networks/solana/trending_pools?page=1&include=base_token,quote_token,dex",
            bucket: "trending",
          },
        ]
      : [
          {
            path: "/onchain/networks/solana/new_pools?page=1&include=base_token,quote_token,dex",
            bucket: "new",
          },
          {
            path: "/onchain/networks/solana/new_pools?page=2&include=base_token,quote_token,dex",
            bucket: "new",
          },
          {
            path: "/onchain/networks/solana/trending_pools?page=1&include=base_token,quote_token,dex",
            bucket: "trending",
          },
          {
            path: "/onchain/networks/solana/pools?page=1&include=base_token,quote_token,dex",
            bucket: "top",
          },
        ];

  const results = await Promise.allSettled(
    batches.map(async (b) => {
      const resp = await cgFetch<RawPoolListResponse>(b.path, 90_000);
      return { bucket: b.bucket, path: b.path, resp };
    })
  );

  const poolMap = new Map<string, PoolRecord>();

  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    const { bucket, path, resp } = r.value;
    endpointsUsed.push(path.split("?")[0]);
    const incMap = new Map<string, RawIncludedItem>();
    for (const inc of resp.included || []) {
      incMap.set(inc.id, inc);
    }
    for (const item of resp.data || []) {
      const normalized = normalizePool(item, incMap, bucket);
      if (!poolMap.has(normalized.address)) {
        poolMap.set(normalized.address, normalized);
      }
    }
  }

  const pools = Array.from(poolMap.values()).sort((a, b) => b.volume24hUsd - a.volume24hUsd);

  const cohorts: CohortStat[] = COHORT_META.map((cm) => {
    const group = pools.filter((p) => p.cohort === cm.id);
    const n = group.length;
    const s25 = group.filter((p) => p.reserveUsd >= 25_000).length;
    const s100 = group.filter((p) => p.reserveUsd >= 100_000).length;
    return {
      id: cm.id,
      label: cm.label,
      shortLabel: cm.shortLabel,
      poolCount: n,
      survived25kCount: s25,
      survived100kCount: s100,
      survivalRate25k: n > 0 ? Math.round((s25 / n) * 1000) / 10 : 0,
      survivalRate100k: n > 0 ? Math.round((s100 / n) * 1000) / 10 : 0,
      medianLiquidityUsd: Math.round(median(group.map((p) => p.reserveUsd))),
      totalVolume24hUsd: Math.round(group.reduce((s, p) => s + p.volume24hUsd, 0)),
      avgBuyPressurePct:
        n > 0 ? Math.round((group.reduce((s, p) => s + p.buyPressurePct, 0) / n) * 10) / 10 : 50,
      avgSurvivalScore:
        n > 0 ? Math.round((group.reduce((s, p) => s + p.survivalScore, 0) / n) * 10) / 10 : 0,
    };
  });

  const dexMap = new Map<string, PoolRecord[]>();
  for (const p of pools) {
    const arr = dexMap.get(p.dexName) || [];
    arr.push(p);
    dexMap.set(p.dexName, arr);
  }

  const dexBreakdown: DexBreakdown[] = Array.from(dexMap.entries())
    .map(([dexName, list]) => {
      const s25 = list.filter((p) => p.reserveUsd >= 25_000).length;
      return {
        dexId: list[0].dexId,
        dexName,
        poolCount: list.length,
        survivalRate25k: Math.round((s25 / list.length) * 1000) / 10,
        totalLiquidityUsd: Math.round(list.reduce((s, p) => s + p.reserveUsd, 0)),
        totalVolume24hUsd: Math.round(list.reduce((s, p) => s + p.volume24hUsd, 0)),
        avgSurvivalScore:
          Math.round((list.reduce((s, p) => s + p.survivalScore, 0) / list.length) * 10) / 10,
      };
    })
    .sort((a, b) => b.totalVolume24hUsd - a.totalVolume24hUsd)
    .slice(0, 8);

  const totalPools = pools.length;
  const survived25k = pools.filter((p) => p.reserveUsd >= 25_000).length;
  const survived100k = pools.filter((p) => p.reserveUsd >= 100_000).length;
  const ages = pools.map((p) => p.ageHours).filter((x): x is number => x !== null);

  return {
    generatedAt: new Date().toISOString(),
    tier,
    endpointsUsed: Array.from(new Set(endpointsUsed)),
    summary: {
      totalPoolsAnalyzed: totalPools,
      survivalRate25k: totalPools > 0 ? Math.round((survived25k / totalPools) * 1000) / 10 : 0,
      survivalRate100k: totalPools > 0 ? Math.round((survived100k / totalPools) * 1000) / 10 : 0,
      totalLiquidityUsd: Math.round(pools.reduce((s, p) => s + p.reserveUsd, 0)),
      totalVolume24hUsd: Math.round(pools.reduce((s, p) => s + p.volume24hUsd, 0)),
      medianPoolAgeHours: Math.round(median(ages) * 10) / 10,
      avgBuyPressurePct:
        totalPools > 0
          ? Math.round((pools.reduce((s, p) => s + p.buyPressurePct, 0) / totalPools) * 10) / 10
          : 50,
      thrivingCount: pools.filter((p) => p.survivalStatus === "Thriving").length,
      atRiskCount: pools.filter((p) => p.survivalStatus === "At Risk").length,
    },
    cohorts,
    dexBreakdown,
    pools,
  };
}

interface RawCategory {
  id: string;
  name: string;
  market_cap?: number;
  market_cap_change_24h?: number;
  volume_24h?: number;
  top_3_coins?: string[];
}

interface RawMarketCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price?: number;
  market_cap?: number;
  total_volume?: number;
  price_change_percentage_24h?: number;
  price_change_percentage_7d_in_currency?: number;
}

const TARGET_NARRATIVES: { match: string[]; shortName: string }[] = [
  { match: ["pump-fun"], shortName: "Pump.fun Launchpad" },
  { match: ["solana-meme-coins"], shortName: "Solana Memes" },
  { match: ["ai-agents", "artificial-intelligence"], shortName: "AI Agents" },
  { match: ["depin"], shortName: "DePIN" },
  { match: ["real-world-assets-rwa", "rwa-protocol"], shortName: "RWA & Tokenized" },
  { match: ["decentralized-finance-defi"], shortName: "DeFi & DEX" },
  { match: ["liquid-staking"], shortName: "Liquid Staking" },
  { match: ["gaming"], shortName: "Gaming" },
];

export async function getNarratives(): Promise<NarrativesPayload> {
  const { tier } = getApiConfig();
  const [categories, markets] = await Promise.all([
    cgFetch<RawCategory[]>("/coins/categories?order=market_cap_desc", 180_000),
    cgFetch<RawMarketCoin[]>(
      "/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=18&page=1&price_change_percentage=24h,7d",
      120_000
    ),
  ]);

  const catById = new Map<string, RawCategory>();
  for (const c of categories) {
    if (c?.id) catById.set(c.id, c);
  }

  const usedIds = new Set<string>();
  const sectors: NarrativeSector[] = [];
  for (const target of TARGET_NARRATIVES) {
    let found: RawCategory | undefined;
    for (const id of target.match) {
      const hit = catById.get(id);
      if (hit && num(hit.market_cap) > 0 && !usedIds.has(hit.id)) {
        found = hit;
        break;
      }
    }
    if (!found) {
      found = categories.find(
        (c) =>
          num(c.market_cap) > 0 &&
          !usedIds.has(c.id) &&
          target.match.some((m) => c.id?.toLowerCase().includes(m.split("-")[0]))
      );
    }
    if (!found) continue;
    usedIds.add(found.id);

    const mcap = num(found.market_cap, 0);
    const vol = num(found.volume_24h, 0);
    const chg = num(found.market_cap_change_24h, 0);
    const ratio = mcap > 0 ? Math.round((vol / mcap) * 1000) / 10 : 0; // % turnover

    const momentumScore = Math.max(
      0,
      Math.min(100, Math.round(50 + chg * 5 + Math.min(20, ratio * 0.8)))
    );

    const signal: NarrativeSector["signal"] =
      chg >= 2.5 && ratio >= 5
        ? "Rotating In"
        : chg >= 0.5
        ? "Heating Up"
        : chg <= -2.5
        ? "Cooling Off"
        : "Steady";

    sectors.push({
      id: found.id,
      name: found.name,
      shortName: target.shortName,
      marketCapUsd: mcap,
      marketCapChange24h: Math.round(chg * 100) / 100,
      volume24hUsd: vol,
      volumeToMcapRatio: ratio,
      top3Coins: found.top_3_coins || [],
      signal,
      momentumScore,
    });
  }

  sectors.sort((a, b) => b.marketCapChange24h - a.marketCapChange24h);

  const STABLE_SYMBOLS = new Set([
    "usdt",
    "usdc",
    "pyusd",
    "fdusd",
    "dai",
    "usd1",
    "usdg",
    "usds",
    "usde",
    "tusd",
    "usdp",
    "rlusd",
    "eurc",
    "eurcv",
    "sofid",
    "frax",
  ]);

  const leaders: SolanaLeaderToken[] = markets
    .filter((m) => !STABLE_SYMBOLS.has(m.symbol.toLowerCase()))
    .slice(0, 12)
    .map((m) => ({
      id: m.id,
      symbol: m.symbol.toUpperCase(),
      name: m.name,
      image: m.image,
      currentPrice: num(m.current_price, 0),
      marketCap: num(m.market_cap, 0),
      totalVolume: num(m.total_volume, 0),
      priceChange24h: Math.round(num(m.price_change_percentage_24h, 0) * 100) / 100,
      priceChange7d: Math.round(num(m.price_change_percentage_7d_in_currency, 0) * 100) / 100,
    }));

  const strongest = sectors[0];
  const weakest = sectors[sectors.length - 1];

  return {
    generatedAt: new Date().toISOString(),
    tier,
    endpointsUsed: ["/coins/categories", "/coins/markets?category=solana-ecosystem"],
    sectors,
    leaders,
    leaderRotationSummary: {
      strongestSector: strongest?.shortName || "Solana Core",
      strongestChange24h: strongest?.marketCapChange24h ?? 0,
      weakestSector: weakest?.shortName || "Gaming",
      weakestChange24h: weakest?.marketCapChange24h ?? 0,
      totalTrackedVolume24h: Math.round(sectors.reduce((s, x) => s + x.volume24hUsd, 0)),
    },
  };
}

interface RawSinglePoolResponse {
  data: RawPoolItem;
  included?: RawIncludedItem[];
}

interface RawOhlcvResponse {
  data?: {
    attributes?: {
      ohlcv_list?: [number, number, number, number, number, number][];
    };
  };
}

interface RawTradesResponse {
  data?: {
    attributes?: {
      block_timestamp?: string;
      tx_hash?: string;
      tx_from_address?: string;
      kind?: string;
      volume_in_usd?: string;
      price_from_in_usd?: string;
      price_to_in_usd?: string;
      is_anomalous?: boolean;
    };
  }[];
}

export async function getPoolDeepDive(poolAddress: string): Promise<PoolDeepDivePayload> {
  const { tier } = getApiConfig();
  const cleanAddr = poolAddress.replace(/^solana_/, "").trim();
  if (!isValidSolanaAddress(cleanAddr)) {
    throw new Error("Invalid Solana pool address");
  }
  const encodedAddr = encodeURIComponent(cleanAddr);

  const [poolResp, ohlcvResp, tradesResp] = await Promise.all([
    cgFetch<RawSinglePoolResponse>(
      `/onchain/networks/solana/pools/${encodedAddr}?include=base_token,quote_token,dex`,
      60_000
    ),
    cgFetch<RawOhlcvResponse>(
      `/onchain/networks/solana/pools/${encodedAddr}/ohlcv/hour?aggregate=1&limit=48`,
      90_000
    ).catch(() => ({ data: { attributes: { ohlcv_list: [] } } })),
    cgFetch<RawTradesResponse>(`/onchain/networks/solana/pools/${encodedAddr}/trades`, 60_000).catch(
      () => ({ data: [] })
    ),
  ]);

  const incMap = new Map<string, RawIncludedItem>();
  for (const inc of poolResp.included || []) {
    incMap.set(inc.id, inc);
  }

  const pool = normalizePool(poolResp.data, incMap, "top");

  const rawCandles = ohlcvResp?.data?.attributes?.ohlcv_list || [];
  const candles: PoolCandle[] = [...rawCandles]
    .reverse()
    .map(([ts, o, h, l, c, v]) => {
      const d = new Date(ts * 1000);
      const label = d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      return {
        timestamp: ts,
        label,
        open: num(o),
        high: num(h),
        low: num(l),
        close: num(c),
        volume: num(v),
      };
    });

  const rawTrades = (tradesResp?.data || []).slice(0, 60);
  const trades: PoolTradeItem[] = rawTrades.map((t) => {
    const a = t.attributes || {};
    const kind = a.kind === "buy" ? "buy" : "sell";
    return {
      txHash: a.tx_hash || "",
      timestamp: a.block_timestamp || "",
      kind,
      volumeUsd: num(a.volume_in_usd, 0),
      priceUsd: kind === "buy" ? num(a.price_to_in_usd, 0) : num(a.price_from_in_usd, 0),
      wallet: a.tx_from_address || "",
      isAnomalous: Boolean(a.is_anomalous),
    };
  });

  const uniqueWallets = new Set(trades.map((t) => t.wallet).filter(Boolean));
  const tradeStats = {
    sampleCount: trades.length,
    buyCount: trades.filter((t) => t.kind === "buy").length,
    sellCount: trades.filter((t) => t.kind === "sell").length,
    anomalousCount: trades.filter((t) => t.isAnomalous).length,
    largestTradeUsd: trades.reduce((m, t) => Math.max(m, t.volumeUsd), 0),
    uniqueWalletsInSample: uniqueWallets.size,
  };

  const solanaAudit = await inspectSolanaMint(pool.baseAddress);

  return {
    generatedAt: new Date().toISOString(),
    tier,
    endpointsUsed: [
      `/onchain/networks/solana/pools/${cleanAddr}`,
      `/onchain/networks/solana/pools/${cleanAddr}/ohlcv/hour`,
      `/onchain/networks/solana/pools/${cleanAddr}/trades`,
      "Solana Mainnet RPC getAccountInfo(jsonParsed)",
    ],
    pool,
    candles,
    trades: trades.slice(0, 20),
    tradeStats,
    solanaAudit,
  };
}
