# TailPulse — Solana Long-Tail Survival & Narrative Intelligence

**Built for [Long Tail: a CoinGecko API Hackathon on Solana](https://superteam.fun/earn/hackathon/long-tail) — Track 2: Analytics, Data & Media.**

- **Live Observatory:** https://tailpulse.vercel.app/
- **Live Embeddable Widget (`/embed/survival`):** https://tailpulse.vercel.app/embed/survival
- **Automated 10-Day Dataset (`data/survival-history.json`):** `22+` hourly snapshots tracking **`782+` real Solana launchpad pools** (collected 24/7 via GitHub Actions)
- **Data Attribution:** Powered by [CoinGecko API](https://www.coingecko.com/en/api) (Analyst Pro) + Solana Mainnet RPC
- **Security:** Cloudflare `security-audit` hardened (strict Base58 upstream path validation, serialized atomic snapshot writes, bounded LRU caches, CSV formula-injection escaping)

TailPulse turns CoinGecko's live Solana on-chain pool feeds and sector indices into interactive data journalism: a real-time **Solana Launchpad Liquidity Survival Study**, a **Narrative Rotation Terminal**, **drop-in embeddable live chart widgets** for newsletters/blogs, and **one-click Markdown & X thread publishing**, cross-verified directly against **Solana Mainnet RPC**.

---

## Key Features

1. **Live Solana Launchpad Survival Study**
   - Tracks 60+ live Solana long-tail pools segmented by age cohort (`< 6h`, `6h–24h`, `1d–7d`, `7d–30d`, `30d+`) and DEX (`Raydium`, `Meteora`, `Orca`, `PumpSwap`, etc.).
   - Computes real-time liquidity survival rates (≥\$25K and ≥\$100K), median reserve depth, volume-to-liquidity velocity, buy pressure, and a composite 0–100 **Survival Score**.
2. **Pool Forensic Drawer + Live Solana Mainnet RPC Verification**
   - Click any pool (or paste *any* Solana pool address) to inspect 48h hourly CoinGecko OHLCV curves, recent on-chain trades with anomaly detection, and live **Solana Mainnet RPC `getAccountInfo(jsonParsed)`** verification of `mintAuthority`, `freezeAuthority`, SPL vs. Token-2022 standard, and decimals.
3. **Solana Narrative Rotation Tracker**
   - Live capital rotation dashboard comparing 24h market-cap momentum and volume turnover across Solana Core, Solana Memes, AI & Agents, DePIN, RWA & Tokenized Assets, DeFi, Liquid Staking, and Gaming, plus high-velocity Solana ecosystem leaders.
4. **Drop-In Embeddable Live Media Widgets (`/embed/survival` & `/embed/pool/[address]`)**
   - Self-updating `<iframe>` widgets in **Obsidian Dark** and **Substack Light** themes so writers and researchers can embed live Solana survival indices and pool cards in 1 click.
5. **Wash-Trade vs. Organic Volume Forensic Engine (`src/lib/forensics.ts`)**
   - Audits live on-chain trade tapes (`/trades`) per Solana pool to measure unique-wallet ratio, Top-3 wallet volume share, Herfindahl-Hirschman Index (HHI), and CoinGecko `is_anomalous` flags — outputting an **Estimated Organic 24h Volume** side-by-side against reported volume.
6. **9-Day+ Automated Longitudinal Launchpad Tracker & Empirical Findings Observatory (`scripts/collect-snapshot.mjs` + `.github/workflows/collect-snapshots.yml`)**
   - Hourly GitHub Actions cron collector logs timestamped liquidity and price snapshots into `data/survival-history.json` across the Dec 4–15 hackathon window (`20+` automated snapshots tracking **`707+` unique real Solana pools**), powering a live **Empirical Findings Observatory Banner** that reports real measured ≥\$25K survival vs. `<\$5K` rug/abandonment rates.
7. **Publication PNG Infographic Exporter & Open CSV/JSON Dataset (`src/components/InfographicExporter.tsx`)**
   - 1-click download of a crisp 1200×675 X/Substack PNG infographic card plus raw CSV and longitudinal JSON dataset downloads.
8. **One-Click Data Story & X Thread Studio**
   - Compiles live CoinGecko metrics into a downloadable Markdown newsletter issue or 5-tweet X thread with built-in CoinGecko attribution.
9. **Solana Wallet Watchlist (SIWS)**
   - Connect Phantom or Solflare with Sign-In With Solana message signing to persist a wallet-linked research watchlist.

---

## CoinGecko API Endpoints Used

All CoinGecko calls run server-side through a rate-limit-safe cached engine (`src/lib/coingecko.ts`) supporting both **Demo** and **Analyst Pro** tiers:

- `GET /onchain/pools/megafilter?networks=solana` *(automatically activated when `COINGECKO_API_TIER=pro`)*
- `GET /onchain/networks/solana/new_pools?include=base_token,quote_token,dex`
- `GET /onchain/networks/solana/trending_pools?include=base_token,quote_token,dex`
- `GET /onchain/networks/solana/pools?include=base_token,quote_token,dex`
- `GET /onchain/networks/solana/pools/{pool_address}?include=base_token,quote_token,dex`
- `GET /onchain/networks/solana/pools/{pool_address}/ohlcv/hour`
- `GET /onchain/networks/solana/pools/{pool_address}/trades`
- `GET /coins/categories`
- `GET /coins/markets?vs_currency=usd&category=solana-ecosystem`

## Solana Integration

- **Live Solana Mainnet RPC (`src/lib/solana.ts`):** Queries `getAccountInfo` (`jsonParsed`) on base token mints to surface real on-chain `mintAuthority`, `freezeAuthority`, and Token-2022 flags.
- **Sign-In With Solana (`src/components/WalletButton.tsx`):** Native Phantom/Solflare connection + cryptographic message signature for wallet-scoped watchlists.
- **Ecosystem Deep Links:** Direct Solscan mint/tx links and Jupiter swap routes.

---

## Local Setup

```bash
npm install
cp .env.example .env.local
# Add your CoinGecko API key in .env.local (never commit .env.local!)
npm run dev
```

Open `http://localhost:3000`.

### Upgrading to CoinGecko Analyst Pro Key
In `.env.local`:
```env
COINGECKO_API_KEY=your_analyst_key
COINGECKO_API_TIER=pro
```
TailPulse automatically switches to `https://pro-api.coingecko.com/api/v3` (`x-cg-pro-api-key`) and activates `/onchain/pools/megafilter`.

---

*Data powered by [CoinGecko API](https://www.coingecko.com/en/api).*
