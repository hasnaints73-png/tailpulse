import fs from "fs/promises";
import path from "path";

// Standalone hourly collector for local cron or GitHub Actions (zero Next.js runtime needed)
async function main() {
  const key = process.env.COINGECKO_API_KEY?.trim();
  const tier = process.env.COINGECKO_API_TIER === "pro" ? "pro" : "demo";
  const baseUrl =
    tier === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";

  const headers = { Accept: "application/json" };
  if (key) {
    headers[tier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = key;
  }

  const paths =
    tier === "pro"
      ? [
          "/onchain/pools/megafilter?networks=solana&sort=pool_created_at_desc&include=base_token,dex&page=1",
          "/onchain/pools/megafilter?networks=solana&sort=h24_volume_usd_desc&include=base_token,dex&page=1",
          "/onchain/networks/solana/trending_pools?page=1&include=base_token,dex",
        ]
      : [
          "/onchain/networks/solana/new_pools?page=1&include=base_token,dex",
          "/onchain/networks/solana/new_pools?page=2&include=base_token,dex",
          "/onchain/networks/solana/trending_pools?page=1&include=base_token,dex",
          "/onchain/networks/solana/pools?page=1&include=base_token,dex",
        ];

  const poolMap = new Map();
  for (const p of paths) {
    const res = await fetch(baseUrl + p, { headers });
    if (!res.ok) {
      console.error(`Skipping ${p}: HTTP ${res.status}`);
      continue;
    }
    const json = await res.json();
    const incMap = new Map();
    for (const inc of json.included || []) incMap.set(inc.id, inc);

    for (const item of json.data || []) {
      const a = item.attributes || {};
      const addr = a.address || item.id.replace(/^solana_/, "");
      if (poolMap.has(addr)) continue;
      const dexId = item.relationships?.dex?.data?.id || "unknown";
      const baseId = item.relationships?.base_token?.data?.id || "";
      const dexName = incMap.get(dexId)?.attributes?.name || dexId;
      const baseSymbol =
        incMap.get(baseId)?.attributes?.symbol || (a.name || "TOKEN").split("/")[0].trim();

      poolMap.set(addr, {
        address: addr,
        name: a.name || `${baseSymbol} / SOL`,
        baseSymbol,
        dexName,
        reserveUsd: Number(a.reserve_in_usd || 0),
        priceUsd: Number(a.base_token_price_usd || 0),
        volume24hUsd: Number(a.volume_usd?.h24 || 0),
        uniqueTraders24h: Number(a.transactions?.h24?.unique_traders || 0),
      });
    }
  }

  const pools = Array.from(poolMap.values());
  const nowIso = new Date().toISOString();
  const dataDir = path.join(process.cwd(), "data");
  const storePath = path.join(dataDir, "survival-history.json");
  await fs.mkdir(dataDir, { recursive: true });

  let store;
  try {
    store = JSON.parse(await fs.readFile(storePath, "utf-8"));
  } catch {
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
    const pt = {
      ts: nowIso,
      reserveUsd: Math.round(p.reserveUsd * 100) / 100,
      priceUsd: p.priceUsd,
      volume24hUsd: Math.round(p.volume24hUsd * 100) / 100,
      uniqueTraders24h: p.uniqueTraders24h,
      survivalScore: p.reserveUsd >= 100000 ? 80 : p.reserveUsd >= 25000 ? 60 : 30,
    };

    const prev = store.trackedPools[p.address];
    if (!prev) {
      store.trackedPools[p.address] = {
        address: p.address,
        name: p.name,
        baseSymbol: p.baseSymbol,
        dexName: p.dexName,
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        initialReserveUsd: pt.reserveUsd,
        initialPriceUsd: pt.priceUsd,
        latestReserveUsd: pt.reserveUsd,
        latestPriceUsd: pt.priceUsd,
        peakReserveUsd: pt.reserveUsd,
        reserveChangePct: 0,
        priceChangePct: 0,
        observations: [pt],
        trajectoryStatus: pt.reserveUsd < 5000 ? "Rugged (<$5K)" : "Holding",
      };
    } else {
      const reserveChangePct =
        prev.initialReserveUsd > 0
          ? Math.round(((pt.reserveUsd - prev.initialReserveUsd) / prev.initialReserveUsd) * 1000) / 10
          : 0;
      const priceChangePct =
        prev.initialPriceUsd > 0
          ? Math.round(((pt.priceUsd - prev.initialPriceUsd) / prev.initialPriceUsd) * 1000) / 10
          : 0;
      const status =
        pt.reserveUsd < 5000
          ? "Rugged (<$5K)"
          : reserveChangePct >= 12
          ? "Expanding"
          : reserveChangePct <= -25
          ? "Draining"
          : "Holding";

      store.trackedPools[p.address] = {
        ...prev,
        lastSeenAt: nowIso,
        latestReserveUsd: pt.reserveUsd,
        latestPriceUsd: pt.priceUsd,
        peakReserveUsd: Math.max(prev.peakReserveUsd, pt.reserveUsd),
        reserveChangePct,
        priceChangePct,
        observations: [...prev.observations, pt].slice(-96),
        trajectoryStatus: status,
      };
    }
  }

  const survived25k = pools.filter((p) => p.reserveUsd >= 25000).length;
  store.snapshotCount += 1;
  store.lastCapturedAt = nowIso;
  store.snapshotsTimeline = [
    ...store.snapshotsTimeline,
    {
      ts: nowIso,
      totalPools: pools.length,
      survivalRate25k: pools.length ? Math.round((survived25k / pools.length) * 1000) / 10 : 0,
      totalLiquidityUsd: Math.round(pools.reduce((s, x) => s + x.reserveUsd, 0)),
      totalVolume24hUsd: Math.round(pools.reduce((s, x) => s + x.volume24hUsd, 0)),
    },
  ].slice(-240);

  await fs.writeFile(storePath, JSON.stringify(store, null, 2), "utf-8");
  console.log(
    `Captured snapshot #${store.snapshotCount}: ${pools.length} live pools (${Object.keys(store.trackedPools).length} unique tracked historically)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
