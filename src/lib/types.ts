export type CohortId = "fresh_6h" | "day_1" | "week_1" | "month_1" | "veteran_30d";

export interface PoolRecord {
  id: string;
  address: string;
  name: string;
  baseSymbol: string;
  baseName: string;
  baseAddress: string;
  baseImageUrl: string | null;
  quoteSymbol: string;
  dexId: string;
  dexName: string;
  sourceBucket: "new" | "trending" | "top" | "megafilter";
  poolCreatedAt: string | null;
  ageHours: number | null;
  cohort: CohortId;
  priceUsd: number;
  reserveUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number;
  volume1hUsd: number;
  priceChange24h: number;
  priceChange1h: number;
  buys24h: number;
  sells24h: number;
  buyers24h: number;
  sellers24h: number;
  uniqueTraders24h: number;
  buyPressurePct: number;
  volumeToLiquidity: number;
  lockedLiquidityPct: number | null;
  survivalScore: number;
  survivalStatus: "Thriving" | "Surviving" | "Fragile" | "At Risk";
}

export interface CohortStat {
  id: CohortId;
  label: string;
  shortLabel: string;
  poolCount: number;
  survived25kCount: number;
  survived100kCount: number;
  survivalRate25k: number;
  survivalRate100k: number;
  medianLiquidityUsd: number;
  totalVolume24hUsd: number;
  avgBuyPressurePct: number;
  avgSurvivalScore: number;
}

export interface DexBreakdown {
  dexId: string;
  dexName: string;
  poolCount: number;
  survivalRate25k: number;
  totalLiquidityUsd: number;
  totalVolume24hUsd: number;
  avgSurvivalScore: number;
}

export interface SurvivalStudyPayload {
  generatedAt: string;
  tier: "demo" | "pro";
  endpointsUsed: string[];
  summary: {
    totalPoolsAnalyzed: number;
    survivalRate25k: number;
    survivalRate100k: number;
    totalLiquidityUsd: number;
    totalVolume24hUsd: number;
    medianPoolAgeHours: number;
    avgBuyPressurePct: number;
    thrivingCount: number;
    atRiskCount: number;
  };
  cohorts: CohortStat[];
  dexBreakdown: DexBreakdown[];
  pools: PoolRecord[];
}

export interface NarrativeSector {
  id: string;
  name: string;
  shortName: string;
  marketCapUsd: number;
  marketCapChange24h: number;
  volume24hUsd: number;
  volumeToMcapRatio: number;
  top3Coins: string[];
  signal: "Rotating In" | "Heating Up" | "Steady" | "Cooling Off";
  momentumScore: number;
}

export interface SolanaLeaderToken {
  id: string;
  symbol: string;
  name: string;
  image: string;
  currentPrice: number;
  marketCap: number;
  totalVolume: number;
  priceChange24h: number;
  priceChange7d: number;
}

export interface NarrativesPayload {
  generatedAt: string;
  tier: "demo" | "pro";
  endpointsUsed: string[];
  sectors: NarrativeSector[];
  leaders: SolanaLeaderToken[];
  leaderRotationSummary: {
    strongestSector: string;
    strongestChange24h: number;
    weakestSector: string;
    weakestChange24h: number;
    totalTrackedVolume24h: number;
  };
}

export interface SolanaOnchainAudit {
  mintAddress: string;
  rpcEndpoint: string;
  verified: boolean;
  isToken2022: boolean;
  decimals: number | null;
  supplyUi: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  mintRevoked: boolean;
  freezeRevoked: boolean;
  riskFlags: string[];
  checkedAt: string;
}

export interface PoolCandle {
  timestamp: number;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PoolTradeItem {
  txHash: string;
  timestamp: string;
  kind: "buy" | "sell";
  volumeUsd: number;
  priceUsd: number;
  wallet: string;
  isAnomalous: boolean;
}

export interface PoolDeepDivePayload {
  generatedAt: string;
  tier: "demo" | "pro";
  endpointsUsed: string[];
  pool: PoolRecord;
  candles: PoolCandle[];
  trades: PoolTradeItem[];
  tradeStats: {
    sampleCount: number;
    buyCount: number;
    sellCount: number;
    anomalousCount: number;
    largestTradeUsd: number;
    uniqueWalletsInSample: number;
  };
  solanaAudit: SolanaOnchainAudit | null;
}
