import { getSurvivalStudy } from "./coingecko";
import { PoolRecord } from "./types";

export interface PoolForensicResult {
  address: string;
  name: string;
  dexName: string;
  reportedVolume24hUsd: number;
  adjustedOrganicVolume24hUsd: number;
  reserveUsd: number;
  sampledTrades: number;
  uniqueWallets: number;
  uniqueWalletRatioPct: number;
  top3WalletVolumeSharePct: number;
  hhiConcentration: number;
  anomalousTrades: number;
  organicScore: number;
  washRisk: "Low (Organic)" | "Moderate" | "High (Bot/Wash)";
  topWalletAddress: string | null;
  topWalletSharePct: number;
}

export interface ForensicsReportPayload {
  generatedAt: string;
  tier: "demo" | "pro";
  poolsAudited: number;
  totalReportedVolumeUsd: number;
  totalEstimatedOrganicVolumeUsd: number;
  estimatedWashPct: number;
  highRiskPoolCount: number;
  results: PoolForensicResult[];
}

interface RawTrade {
  attributes?: {
    tx_from_address?: string;
    volume_in_usd?: string;
    is_anomalous?: boolean;
  };
}

let cachedReport: { data: ForensicsReportPayload; expiresAt: number } | null = null;

async function fetchPoolTrades(address: string): Promise<RawTrade[]> {
  const key = process.env.COINGECKO_API_KEY?.trim() || "";
  const tier = process.env.COINGECKO_API_TIER === "pro" ? "pro" : "demo";
  const baseUrl =
    tier === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (key) {
    headers[tier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = key;
  }

  const res = await fetch(`${baseUrl}/onchain/networks/solana/pools/${address}/trades`, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { data?: RawTrade[] };
  return json.data || [];
}

function analyzePoolTrades(pool: PoolRecord, trades: RawTrade[]): PoolForensicResult | null {
  if (!trades.length) return null;

  const walletVolMap = new Map<string, number>();
  let totalSampleVol = 0;
  let anomalousTrades = 0;

  for (const t of trades) {
    const a = t.attributes;
    if (!a) continue;
    const vol = Number(a.volume_in_usd || 0);
    const wallet = a.tx_from_address || "unknown";
    if (a.is_anomalous) anomalousTrades += 1;
    if (Number.isFinite(vol) && vol > 0) {
      totalSampleVol += vol;
      walletVolMap.set(wallet, (walletVolMap.get(wallet) || 0) + vol);
    }
  }

  const sampledTrades = trades.length;
  const uniqueWallets = walletVolMap.size;
  const uniqueWalletRatioPct = Math.round((uniqueWallets / sampledTrades) * 1000) / 10;

  const sortedWallets = Array.from(walletVolMap.entries()).sort((a, b) => b[1] - a[1]);
  const top3Vol = sortedWallets.slice(0, 3).reduce((s, [, v]) => s + v, 0);
  const top3WalletVolumeSharePct =
    totalSampleVol > 0 ? Math.round((top3Vol / totalSampleVol) * 1000) / 10 : 0;

  const topWalletAddress = sortedWallets[0]?.[0] || null;
  const topWalletSharePct =
    totalSampleVol > 0 && sortedWallets[0]
      ? Math.round((sortedWallets[0][1] / totalSampleVol) * 1000) / 10
      : 0;

  // Herfindahl-Hirschman Index (0-10000): higher = more concentrated in fewer wallets
  let hhi = 0;
  if (totalSampleVol > 0) {
    for (const [, v] of sortedWallets) {
      const share = (v / totalSampleVol) * 100;
      hhi += share * share;
    }
  }
  const hhiConcentration = Math.round(hhi);

  // Compute organic authenticity score (0-100)
  // Healthy organic market: high unique wallet ratio, low top-3 concentration, low HHI, few anomalies
  const dispersionComponent = Math.min(45, uniqueWalletRatioPct * 0.65);
  const concentrationPenalty = Math.max(0, (top3WalletVolumeSharePct - 20) * 0.7);
  const hhiPenalty = Math.min(25, hhiConcentration / 180);
  const anomalyPenalty = Math.min(20, (anomalousTrades / sampledTrades) * 100 * 1.5);

  const rawOrganic = 55 + dispersionComponent - concentrationPenalty - hhiPenalty - anomalyPenalty;
  const organicScore = Math.max(8, Math.min(98, Math.round(rawOrganic)));

  const washRisk: PoolForensicResult["washRisk"] =
    organicScore >= 68
      ? "Low (Organic)"
      : organicScore >= 44
      ? "Moderate"
      : "High (Bot/Wash)";

  const adjustedOrganicVolume24hUsd = Math.round(
    pool.volume24hUsd * (organicScore / 100)
  );

  return {
    address: pool.address,
    name: pool.name,
    dexName: pool.dexName,
    reportedVolume24hUsd: Math.round(pool.volume24hUsd),
    adjustedOrganicVolume24hUsd,
    reserveUsd: Math.round(pool.reserveUsd),
    sampledTrades,
    uniqueWallets,
    uniqueWalletRatioPct,
    top3WalletVolumeSharePct,
    hhiConcentration,
    anomalousTrades,
    organicScore,
    washRisk,
    topWalletAddress,
    topWalletSharePct,
  };
}

export async function getWashTradeForensics(): Promise<ForensicsReportPayload> {
  if (cachedReport && cachedReport.expiresAt > Date.now()) {
    return cachedReport.data;
  }

  const tier = process.env.COINGECKO_API_TIER === "pro" ? "pro" : "demo";
  const study = await getSurvivalStudy();

  // Select active long-tail pools (excluding pure SOL/USDC stablecoin mega-pairs so forensics focus on long tail)
  const candidates = study.pools
    .filter((p) => {
      const n = p.name.toUpperCase();
      return (
        p.volume24hUsd >= 5_000 &&
        !(n.startsWith("SOL / USDC") || n.startsWith("WSOL / USDC") || n.startsWith("USDC / USDT"))
      );
    })
    .slice(0, tier === "pro" ? 10 : 6);

  const results: PoolForensicResult[] = [];
  // Run in batches of 3 to stay well inside CoinGecko Demo 30 RPM rate limit
  for (let i = 0; i < candidates.length; i += 3) {
    const batch = candidates.slice(i, i + 3);
    const settled = await Promise.allSettled(
      batch.map(async (pool) => {
        const trades = await fetchPoolTrades(pool.address);
        return analyzePoolTrades(pool, trades);
      })
    );
    for (const s of settled) {
      if (s.status === "fulfilled" && s.value) {
        results.push(s.value);
      }
    }
  }

  results.sort((a, b) => a.organicScore - b.organicScore);

  const totalReportedVolumeUsd = results.reduce((s, r) => s + r.reportedVolume24hUsd, 0);
  const totalEstimatedOrganicVolumeUsd = results.reduce(
    (s, r) => s + r.adjustedOrganicVolume24hUsd,
    0
  );
  const estimatedWashPct =
    totalReportedVolumeUsd > 0
      ? Math.round(
          ((totalReportedVolumeUsd - totalEstimatedOrganicVolumeUsd) / totalReportedVolumeUsd) *
            1000
        ) / 10
      : 0;

  const payload: ForensicsReportPayload = {
    generatedAt: new Date().toISOString(),
    tier,
    poolsAudited: results.length,
    totalReportedVolumeUsd,
    totalEstimatedOrganicVolumeUsd,
    estimatedWashPct,
    highRiskPoolCount: results.filter((r) => r.washRisk === "High (Bot/Wash)").length,
    results,
  };

  cachedReport = { data: payload, expiresAt: Date.now() + 240_000 };
  return payload;
}
