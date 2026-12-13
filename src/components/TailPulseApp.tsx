"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Activity,
  BarChart3,
  Code2,
  FileText,
  RefreshCw,
  Search,
  Star,
  ArrowUpRight,
  Layers,
  ShieldCheck,
  Radio,
  Fingerprint,
} from "lucide-react";
import { CohortId, NarrativesPayload, PoolRecord, SurvivalStudyPayload } from "@/lib/types";
import { ForensicsReportPayload } from "@/lib/forensics";
import { LongitudinalStore } from "@/lib/snapshots";
import { formatAge, formatPct, formatUsd } from "@/lib/format";
import { WalletButton } from "./WalletButton";
import { SurvivalCharts } from "./SurvivalCharts";
import { PoolDeepDiveDrawer } from "./PoolDeepDiveDrawer";
import { NarrativeView } from "./NarrativeView";
import { EmbedStudio } from "./EmbedStudio";
import { NewsletterStudio } from "./NewsletterStudio";
import { ForensicsTrackerView } from "./ForensicsTrackerView";
import { InfographicExporter } from "./InfographicExporter";

type TabId = "survival" | "forensics" | "narratives" | "embeds" | "studio";

interface TailPulseAppProps {
  initialSurvival: SurvivalStudyPayload | null;
  initialNarratives: NarrativesPayload | null;
  initialSnapshots: LongitudinalStore | null;
}

export function TailPulseApp({
  initialSurvival,
  initialNarratives,
  initialSnapshots,
}: TailPulseAppProps) {
  const [activeTab, setActiveTab] = useState<TabId>("survival");
  const [survival, setSurvival] = useState<SurvivalStudyPayload | null>(initialSurvival);
  const [narratives, setNarratives] = useState<NarrativesPayload | null>(initialNarratives);
  const [snapshots, setSnapshots] = useState<LongitudinalStore | null>(initialSnapshots);
  const [forensics, setForensics] = useState<ForensicsReportPayload | null>(null);
  const [loadingForensics, setLoadingForensics] = useState(false);
  const [capturingSnapshot, setCapturingSnapshot] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [cohortFilter, setCohortFilter] = useState<CohortId | "all">("all");
  const [dexFilter, setDexFilter] = useState<string>("all");
  const [onlyWatchlist, setOnlyWatchlist] = useState(false);
  const [sortBy, setSortBy] = useState<"volume" | "liquidity" | "score" | "change">("volume");

  // Custom pool lookup & deep dive
  const [customPoolInput, setCustomPoolInput] = useState("");
  const [inspectPoolAddr, setInspectPoolAddr] = useState<string | null>(null);
  const [embedPreselectPool, setEmbedPreselectPool] = useState<string | null>(null);

  // Solana wallet + persisted watchlist
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [verifiedSig, setVerifiedSig] = useState(false);
  const [watchlist, setWatchlist] = useState<string[]>([]);

  const storageKey = walletAddress ? `tailpulse_watch_${walletAddress}` : "tailpulse_watch_guest";

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setWatchlist(saved ? (JSON.parse(saved) as string[]) : []);
    } catch {
      setWatchlist([]);
    }
  }, [storageKey]);

  const toggleStar = useCallback(
    (addr: string) => {
      setWatchlist((prev) => {
        const next = prev.includes(addr) ? prev.filter((x) => x !== addr) : [...prev, addr];
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [storageKey]
  );

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [sRes, nRes] = await Promise.all([fetch("/api/survival"), fetch("/api/narratives")]);
      if (!sRes.ok) throw new Error("Failed to fetch live CoinGecko survival data");
      const sJson = (await sRes.json()) as SurvivalStudyPayload;
      setSurvival(sJson);
      if (nRes.ok) {
        const nJson = (await nRes.json()) as NarrativesPayload;
        setNarratives(nJson);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  }, []);

  const runForensics = useCallback(async () => {
    setLoadingForensics(true);
    try {
      const res = await fetch("/api/forensics");
      if (res.ok) {
        const json = (await res.json()) as ForensicsReportPayload;
        setForensics(json);
      }
    } finally {
      setLoadingForensics(false);
    }
  }, []);

  const captureSnapshotNow = useCallback(async () => {
    setCapturingSnapshot(true);
    try {
      const res = await fetch("/api/snapshots", { method: "POST" });
      if (res.ok) {
        const json = (await res.json()) as LongitudinalStore;
        setSnapshots(json);
      }
    } finally {
      setCapturingSnapshot(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "forensics" && !forensics && !loadingForensics) {
      runForensics();
    }
  }, [activeTab, forensics, loadingForensics, runForensics]);

  useEffect(() => {
    if (!survival) {
      refreshAll();
    }
  }, [survival, refreshAll]);

  const empiricalFindings = useMemo(() => {
    if (!snapshots) return null;
    const pools = Object.values(snapshots.trackedPools || {});
    if (pools.length === 0) return null;
    const startMs = Date.parse(snapshots.startedAt);
    const endMs = Date.parse(snapshots.lastCapturedAt);
    const days =
      Number.isFinite(startMs) && Number.isFinite(endMs)
        ? Math.max(1, Math.round((endMs - startMs) / 86_400_000))
        : 1;
    const ruggedCount = pools.filter(
      (p) => p.latestReserveUsd < 5000 || (p.trajectoryStatus || "").toLowerCase().includes("rugged")
    ).length;
    const surviving25kCount = pools.filter((p) => p.latestReserveUsd >= 25_000).length;
    const timeline = snapshots.snapshotsTimeline || [];
    const avgSurvival25k =
      timeline.length > 0
        ? timeline.reduce((acc, row) => acc + row.survivalRate25k, 0) / timeline.length
        : (surviving25kCount / pools.length) * 100;

    return {
      days,
      snapshotCount: snapshots.snapshotCount,
      totalTracked: pools.length,
      ruggedCount,
      ruggedPct: (ruggedCount / pools.length) * 100,
      surviving25kCount,
      avgSurvival25k,
      startedLabel: new Date(snapshots.startedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      latestLabel: new Date(snapshots.lastCapturedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
    };
  }, [snapshots]);

  const filteredPools = useMemo<PoolRecord[]>(() => {
    if (!survival) return [];
    const q = searchQuery.trim().toLowerCase();
    return survival.pools
      .filter((p) => {
        if (onlyWatchlist && !watchlist.includes(p.address)) return false;
        if (cohortFilter !== "all" && p.cohort !== cohortFilter) return false;
        if (dexFilter !== "all" && p.dexName !== dexFilter) return false;
        if (q) {
          return (
            p.name.toLowerCase().includes(q) ||
            p.baseSymbol.toLowerCase().includes(q) ||
            p.dexName.toLowerCase().includes(q) ||
            p.address.toLowerCase().includes(q) ||
            p.baseAddress.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "liquidity") return b.reserveUsd - a.reserveUsd;
        if (sortBy === "score") return b.survivalScore - a.survivalScore;
        if (sortBy === "change") return b.priceChange24h - a.priceChange24h;
        return b.volume24hUsd - a.volume24hUsd;
      });
  }, [survival, searchQuery, cohortFilter, dexFilter, onlyWatchlist, watchlist, sortBy]);

  function handleCustomInspect(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = customPoolInput.trim();
    if (cleaned.length >= 30) {
      setInspectPoolAddr(cleaned);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#06090f] text-[#e6edf7]">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#06090f]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">TailPulse</h1>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  SOLANA LONG TAIL
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Launchpad Survival, Narrative Rotation & Embeddable Media Studio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {survival && (
              <div className="hidden md:flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b101b] px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                <Radio className="h-3 w-3 animate-pulse text-emerald-400" />
                <span>
                  CoinGecko {survival.tier === "pro" ? "Analyst Pro" : "Live API"}
                </span>
              </div>
            )}

            <button
              onClick={refreshAll}
              disabled={refreshing}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b101b] px-3 py-1.5 text-xs text-slate-300 hover:border-slate-700 hover:text-white transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <WalletButton
              walletAddress={walletAddress}
              verifiedSig={verifiedSig}
              onWalletChange={(addr, verified) => {
                setWalletAddress(addr);
                setVerifiedSig(verified);
              }}
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="flex items-center gap-1 overflow-x-auto pb-0">
            {[
              { id: "survival" as const, label: "Launchpad Survival", icon: BarChart3 },
              { id: "forensics" as const, label: "Wash Forensics & 10-Day Study", icon: Fingerprint },
              { id: "narratives" as const, label: "Narrative Rotation", icon: Layers },
              { id: "embeds" as const, label: "Embeddable Widgets", icon: Code2 },
              { id: "studio" as const, label: "PNG Cards & Data Story", icon: FileText },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-medium transition ${
                    active
                      ? "border-emerald-400 text-emerald-300"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Longitudinal Empirical Findings Headline Banner */}
        {empiricalFindings && (
          <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-[#09181D] via-[#0B1422] to-[#0B101B] p-4 sm:p-5 shadow-lg shadow-emerald-950/30">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <Radio className="h-3 w-3 animate-pulse" />
                  Live {empiricalFindings.days}-Day Automated Dataset ({empiricalFindings.startedLabel} – {empiricalFindings.latestLabel}) · {empiricalFindings.snapshotCount} GitHub Actions Snapshots
                </div>
                <h2 className="text-sm sm:text-base font-bold text-white leading-snug">
                  Empirical Finding Across{" "}
                  <span className="text-emerald-300 font-mono">
                    {empiricalFindings.totalTracked.toLocaleString("en-US")} Real Solana Pools
                  </span>
                  : Only{" "}
                  <span className="text-amber-300 font-mono">
                    {empiricalFindings.avgSurvival25k.toFixed(1)}%
                  </span>{" "}
                  sustain ≥$25K liquidity while{" "}
                  <span className="text-rose-300 font-mono">
                    {empiricalFindings.ruggedPct.toFixed(1)}%
                  </span>{" "}
                  drop below $5K (rugged/abandoned).
                </h2>
                <p className="text-[11px] text-slate-400">
                  Collected autonomously every hour via CoinGecko Analyst Pro &amp; stored open-source in{" "}
                  <code className="text-slate-200">data/survival-history.json</code> — verifiable, non-synthetic longitudinal Solana launchpad data.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("forensics")}
                className="shrink-0 inline-flex items-center gap-1.5 self-start lg:self-center rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-300 transition"
              >
                Inspect Full {empiricalFindings.days}-Day Study <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

        {/* Executive KPI Strip */}
        {survival && (
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-4">
              <div className="text-[11px] font-mono uppercase text-slate-400">
                Pools Tracked Live
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
                {survival.summary.totalPoolsAnalyzed}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {survival.summary.thrivingCount} thriving • {survival.summary.atRiskCount} at risk
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-[#0a1419] p-4">
              <div className="text-[11px] font-mono uppercase text-emerald-400">
                ≥$25K Survival Rate
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-300">
                {survival.summary.survivalRate25k.toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {survival.summary.survivalRate100k.toFixed(1)}% hold ≥$100K
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-4">
              <div className="text-[11px] font-mono uppercase text-slate-400">
                Sampled Liquidity
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
                {formatUsd(survival.summary.totalLiquidityUsd)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Med age: {formatAge(survival.summary.medianPoolAgeHours)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-4">
              <div className="text-[11px] font-mono uppercase text-slate-400">
                24h Long-Tail Vol
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
                {formatUsd(survival.summary.totalVolume24hUsd)}
              </div>
              <div className="mt-1 font-mono text-[11px] text-cyan-400">
                Buy Pressure {survival.summary.avgBuyPressurePct.toFixed(1)}%
              </div>
            </div>

            <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-800/90 bg-[#0b101b] p-4 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-lime-400">
                <ShieldCheck className="h-3.5 w-3.5" /> Inspect Any Pool
              </div>
              <form onSubmit={handleCustomInspect} className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={customPoolInput}
                  onChange={(e) => setCustomPoolInput(e.target.value)}
                  placeholder="Solana pool addr…"
                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-[#06090f] px-2.5 py-1.5 font-mono text-[11px] text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Go
                </button>
              </form>
            </div>
          </section>
        )}

        {/* TAB 1: LAUNCHPAD SURVIVAL */}
        {activeTab === "survival" && survival && (
          <div className="space-y-6">
            <SurvivalCharts cohorts={survival.cohorts} dexBreakdown={survival.dexBreakdown} />

            {/* Live Pool Screener Table */}
            <section className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                    Click Any Row for OHLCV + Solana RPC Mint Audit
                  </p>
                  <h3 className="text-base font-semibold text-white">
                    Live Solana Long-Tail Pool Screener ({filteredPools.length})
                  </h3>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter symbol, DEX, addr…"
                      className="w-48 rounded-lg border border-slate-700 bg-[#06090f] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <select
                    value={cohortFilter}
                    onChange={(e) => setCohortFilter(e.target.value as CohortId | "all")}
                    className="rounded-lg border border-slate-700 bg-[#06090f] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="all">All Ages</option>
                    <option value="fresh_6h">&lt; 6h Fresh</option>
                    <option value="day_1">6h – 24h</option>
                    <option value="week_1">1d – 7d</option>
                    <option value="month_1">7d – 30d</option>
                    <option value="veteran_30d">30d+ Veteran</option>
                  </select>

                  <select
                    value={dexFilter}
                    onChange={(e) => setDexFilter(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#06090f] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="all">All DEXes</option>
                    {survival.dexBreakdown.map((d) => (
                      <option key={d.dexId} value={d.dexName}>
                        {d.dexName}
                      </option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as "volume" | "liquidity" | "score" | "change")
                    }
                    className="rounded-lg border border-slate-700 bg-[#06090f] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="volume">Sort: 24h Volume</option>
                    <option value="liquidity">Sort: Liquidity</option>
                    <option value="score">Sort: Survival Score</option>
                    <option value="change">Sort: 24h % Change</option>
                  </select>

                  <button
                    onClick={() => setOnlyWatchlist((v) => !v)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                      onlyWatchlist
                        ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                        : "border-slate-700 bg-[#06090f] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        onlyWatchlist ? "fill-amber-400 text-amber-400" : ""
                      }`}
                    />
                    Watchlist ({watchlist.length})
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-500">
                      <th className="py-2.5 pr-2 w-8"></th>
                      <th className="py-2.5 pr-4">Pool / DEX</th>
                      <th className="py-2.5 px-3 text-right">Age</th>
                      <th className="py-2.5 px-3 text-right">Price</th>
                      <th className="py-2.5 px-3 text-right">24h %</th>
                      <th className="py-2.5 px-3 text-right">Liquidity</th>
                      <th className="py-2.5 px-3 text-right">24h Volume</th>
                      <th className="py-2.5 px-3 text-right">Buy Flow</th>
                      <th className="py-2.5 px-3 text-right">Survival</th>
                      <th className="py-2.5 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {filteredPools.slice(0, 45).map((pool) => {
                      const starred = watchlist.includes(pool.address);
                      return (
                        <tr
                          key={pool.address}
                          onClick={() => setInspectPoolAddr(pool.address)}
                          className="cursor-pointer hover:bg-slate-900/70 transition"
                        >
                          <td
                            className="py-2.5 pr-2"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleStar(pool.address);
                            }}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                starred
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-slate-600 hover:text-slate-400"
                              }`}
                            />
                          </td>
                          <td className="py-2.5 pr-4 font-sans">
                            <div className="flex items-center gap-2.5">
                              {pool.baseImageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={pool.baseImageUrl}
                                  alt={pool.baseSymbol}
                                  className="h-6 w-6 rounded-full bg-slate-800 object-cover"
                                />
                              ) : (
                                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] text-emerald-400">
                                  {pool.baseSymbol.slice(0, 2)}
                                </div>
                              )}
                              <div>
                                <div className="font-semibold text-slate-100">{pool.name}</div>
                                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                  <span>{pool.dexName}</span>
                                  <span className="rounded bg-slate-800/90 px-1 font-mono uppercase text-[9px] text-slate-400">
                                    {pool.sourceBucket}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-400">
                            {formatAge(pool.ageHours)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-200">
                            {formatUsd(pool.priceUsd, false)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right ${
                              pool.priceChange24h >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {formatPct(pool.priceChange24h)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-200">
                            {formatUsd(pool.reserveUsd)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-200">
                            {formatUsd(pool.volume24hUsd)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={
                                pool.buyPressurePct >= 52
                                  ? "text-emerald-400"
                                  : pool.buyPressurePct <= 45
                                  ? "text-rose-400"
                                  : "text-slate-300"
                              }
                            >
                              {pool.buyPressurePct.toFixed(0)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                pool.survivalStatus === "Thriving"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : pool.survivalStatus === "Surviving"
                                  ? "bg-lime-500/15 text-lime-300"
                                  : pool.survivalStatus === "Fragile"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              {pool.survivalScore} · {pool.survivalStatus}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <span className="inline-flex items-center gap-0.5 text-cyan-400 hover:underline">
                              Audit <ArrowUpRight className="h-3 w-3" />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredPools.length === 0 && (
                  <p className="py-10 text-center text-xs text-slate-500">
                    No pools match your current filters.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: WASH-TRADE FORENSICS & 10-DAY LONGITUDINAL TRACKER */}
        {activeTab === "forensics" && (
          <ForensicsTrackerView
            forensics={forensics}
            loadingForensics={loadingForensics}
            onRunForensics={runForensics}
            snapshots={snapshots}
            capturingSnapshot={capturingSnapshot}
            onCaptureSnapshot={captureSnapshotNow}
            onInspectPool={(addr) => setInspectPoolAddr(addr)}
          />
        )}

        {/* TAB 3: NARRATIVE ROTATION */}
        {activeTab === "narratives" && (
          <NarrativeView data={narratives} loading={!narratives && refreshing} />
        )}

        {/* TAB 4: EMBEDDABLE WIDGETS */}
        {activeTab === "embeds" && survival && (
          <EmbedStudio pools={survival.pools} initialPoolAddress={embedPreselectPool} />
        )}

        {/* TAB 5: PNG INFOGRAPHICS & DATA STORY STUDIO */}
        {activeTab === "studio" && survival && (
          <div className="space-y-6">
            <InfographicExporter
              survival={survival}
              forensics={forensics}
              snapshots={snapshots}
            />
            <NewsletterStudio survival={survival} narratives={narratives} />
          </div>
        )}
      </main>

      {/* Required CoinGecko Attribution Footer */}
      <footer className="border-t border-slate-800/80 bg-[#05080d] py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-400 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-200">TailPulse</span>
            <span>•</span>
            <span>Built for Long Tail: A CoinGecko API Hackathon on Solana (Superteam Earn)</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-full border border-lime-500/30 bg-lime-500/10 px-3 py-1 font-mono text-[11px] text-lime-300 hover:bg-lime-500/20 transition"
            >
              Powered by CoinGecko API ↗
            </a>
          </div>
        </div>
      </footer>

      {/* Pool Deep-Dive Slide-Over Drawer */}
      <PoolDeepDiveDrawer
        poolAddress={inspectPoolAddr}
        onClose={() => setInspectPoolAddr(null)}
        onOpenEmbed={(addr) => {
          setEmbedPreselectPool(addr);
          setActiveTab("embeds");
        }}
        isStarred={inspectPoolAddr ? watchlist.includes(inspectPoolAddr) : false}
        onToggleStar={toggleStar}
      />
    </div>
  );
}
