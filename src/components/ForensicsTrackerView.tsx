"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  AlertTriangle,
  Camera,
  Clock,
  Fingerprint,
  Loader2,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { ForensicsReportPayload } from "@/lib/forensics";
import { LongitudinalStore } from "@/lib/snapshots";
import { formatPct, formatUsd, shortAddress } from "@/lib/format";

interface ForensicsTrackerViewProps {
  forensics: ForensicsReportPayload | null;
  loadingForensics: boolean;
  onRunForensics: () => void;
  snapshots: LongitudinalStore | null;
  capturingSnapshot: boolean;
  onCaptureSnapshot: () => void;
  onInspectPool: (address: string) => void;
}

export function ForensicsTrackerView({
  forensics,
  loadingForensics,
  onRunForensics,
  snapshots,
  capturingSnapshot,
  onCaptureSnapshot,
  onInspectPool,
}: ForensicsTrackerViewProps) {
  const [trajectoryFilter, setTrajectoryFilter] = useState<string>("all");

  const trackedList = snapshots
    ? Object.values(snapshots.trackedPools)
        .filter((p) => (trajectoryFilter === "all" ? true : p.trajectoryStatus === trajectoryFilter))
        .sort((a, b) => b.observations.length - a.observations.length || b.latestReserveUsd - a.latestReserveUsd)
    : [];

  return (
    <div className="space-y-6">
      {/* SECTION 1: ORGANIC VS WASH-TRADE VOLUME FORENSICS */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-amber-400">
              <Fingerprint className="h-3.5 w-3.5" /> Original Forensic Signal
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Organic vs. Wash-Trade Volume Audit (Live On-Chain Trades)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 max-w-2xl">
              Audits up to 300 live on-chain trades per Solana long-tail pool from CoinGecko{" "}
              <code className="text-slate-300">/trades</code> to measure top-3 wallet dominance,
              Herfindahl-Hirschman Index (HHI), and anomalous loops — separating real organic volume
              from bot churn.
            </p>
          </div>
          <button
            onClick={onRunForensics}
            disabled={loadingForensics}
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition disabled:opacity-50"
          >
            {loadingForensics ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Fingerprint className="h-3.5 w-3.5" />
            )}
            {loadingForensics ? "Auditing Trades…" : "Re-Run Forensic Audit"}
          </button>
        </div>

        {loadingForensics && !forensics && (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
            Scanning live Solana trade tapes via CoinGecko API…
          </div>
        )}

        {forensics && (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-[#070b13] p-3.5">
                <div className="text-[11px] font-mono uppercase text-slate-400">
                  Reported 24h Vol ({forensics.poolsAudited} Pools)
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                  {formatUsd(forensics.totalReportedVolumeUsd)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-[#091418] p-3.5">
                <div className="text-[11px] font-mono uppercase text-emerald-400">
                  Est. Organic 24h Vol
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-300">
                  {formatUsd(forensics.totalEstimatedOrganicVolumeUsd)}
                </div>
              </div>
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
                <div className="text-[11px] font-mono uppercase text-amber-400">
                  Concentrated / Bot Share
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
                  {forensics.estimatedWashPct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
                <div className="text-[11px] font-mono uppercase text-rose-400">
                  High Wash-Risk Pools
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-300">
                  {forensics.highRiskPoolCount} / {forensics.poolsAudited}
                </div>
              </div>
            </div>

            {/* Reported vs Organic Chart */}
            <div className="h-60 w-full rounded-xl border border-slate-800/80 bg-[#070b13] p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={forensics.results}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="#94a3b8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#64748b"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatUsd(Number(v))}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(148,163,184,0.08)" }}
                    contentStyle={{
                      backgroundColor: "#0c1220",
                      borderColor: "#1e293b",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val, name) => [
                      formatUsd(Number(val ?? 0)),
                      name === "reportedVolume24hUsd"
                        ? "Reported 24h Volume"
                        : "Adjusted Organic Volume",
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar
                    dataKey="reportedVolume24hUsd"
                    name="Reported 24h Vol"
                    fill="#475569"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="adjustedOrganicVolume24hUsd"
                    name="Est. Organic Vol"
                    fill="#14f195"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Forensic Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Pool</th>
                    <th className="py-2.5 px-2 text-right">Reported Vol</th>
                    <th className="py-2.5 px-2 text-right">Organic Vol</th>
                    <th className="py-2.5 px-2 text-right">Unique Wallets</th>
                    <th className="py-2.5 px-2 text-right">Top-3 Share</th>
                    <th className="py-2.5 px-2 text-right">HHI</th>
                    <th className="py-2.5 px-2 text-right">Organic Score</th>
                    <th className="py-2.5 pl-2 text-right">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {forensics.results.map((r) => (
                    <tr
                      key={r.address}
                      onClick={() => onInspectPool(r.address)}
                      className="cursor-pointer hover:bg-slate-900/60 transition"
                    >
                      <td className="py-2.5 pr-3 font-sans">
                        <div className="font-semibold text-slate-100">{r.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {r.dexName} • {r.sampledTrades} trades audited
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-400">
                        {formatUsd(r.reportedVolume24hUsd)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-emerald-300">
                        {formatUsd(r.adjustedOrganicVolume24hUsd)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-200">
                        {r.uniqueWallets} ({r.uniqueWalletRatioPct.toFixed(0)}%)
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right ${
                          r.top3WalletVolumeSharePct >= 55
                            ? "text-rose-400"
                            : r.top3WalletVolumeSharePct >= 35
                            ? "text-amber-300"
                            : "text-emerald-400"
                        }`}
                      >
                        {r.top3WalletVolumeSharePct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-400">
                        {r.hhiConcentration.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-white">
                        {r.organicScore}/100
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            r.washRisk === "Low (Organic)"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : r.washRisk === "Moderate"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {r.washRisk === "Low (Organic)" ? (
                            <ShieldCheck className="h-3 w-3" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {r.washRisk}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* SECTION 2: 10-DAY LONGITUDINAL COHORT TRACKER */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-cyan-400">
              <Clock className="h-3.5 w-3.5" /> Persistent Longitudinal Study (Dec 5 → Dec 15)
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Tracked Launchpad Cohort History ({snapshots?.snapshotCount ?? 0} Snapshots Logged)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 max-w-2xl">
              Every hourly capture records live pool liquidity & price into{" "}
              <code className="text-slate-300">data/survival-history.json</code> (automated 24/7
              via GitHub Actions cron). Measures true multi-day expansion vs. liquidity drain.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={trajectoryFilter}
              onChange={(e) => setTrajectoryFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#06090f] px-2.5 py-2 text-xs text-slate-200"
            >
              <option value="all">All Trajectories</option>
              <option value="Expanding">Expanding (+12% Liq)</option>
              <option value="Holding">Holding</option>
              <option value="Draining">Draining (-25% Liq)</option>
              <option value="Rugged (<$5K)">Rugged (&lt;$5K)</option>
            </select>
            <button
              onClick={onCaptureSnapshot}
              disabled={capturingSnapshot}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300 transition disabled:opacity-50"
            >
              {capturingSnapshot ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              Capture Live Snapshot
            </button>
          </div>
        </div>

        {snapshots && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#070b13] p-3">
                <div className="text-[10px] text-slate-500">UNIQUE POOLS TRACKED</div>
                <div className="mt-1 text-lg font-bold text-white tabular-nums">
                  {Object.keys(snapshots.trackedPools).length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070b13] p-3">
                <div className="text-[10px] text-slate-500">SNAPSHOTS COLLECTED</div>
                <div className="mt-1 text-lg font-bold text-cyan-400 tabular-nums">
                  {snapshots.snapshotCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070b13] p-3">
                <div className="text-[10px] text-slate-500">STUDY STARTED</div>
                <div className="mt-1 text-xs font-semibold text-slate-200">
                  {new Date(snapshots.startedAt).toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070b13] p-3">
                <div className="text-[10px] text-slate-500">LAST CAPTURED</div>
                <div className="mt-1 text-xs font-semibold text-emerald-300">
                  {new Date(snapshots.lastCapturedAt).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#0b101b]">
                  <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Tracked Pool</th>
                    <th className="py-2 px-2 text-right">Obs</th>
                    <th className="py-2 px-2 text-right">Initial Liq</th>
                    <th className="py-2 px-2 text-right">Latest Liq</th>
                    <th className="py-2 px-2 text-right">Liq Delta</th>
                    <th className="py-2 px-2 text-right">Price Delta</th>
                    <th className="py-2 pl-2 text-right">Trajectory</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {trackedList.slice(0, 30).map((item) => (
                    <tr
                      key={item.address}
                      onClick={() => onInspectPool(item.address)}
                      className="cursor-pointer hover:bg-slate-900/60"
                    >
                      <td className="py-2 pr-3 font-sans">
                        <div className="font-semibold text-slate-100">{item.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {item.dexName} • {shortAddress(item.address)}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {item.observations.length}x
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {formatUsd(item.initialReserveUsd)}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-100">
                        {formatUsd(item.latestReserveUsd)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right ${
                          item.reserveChangePct >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatPct(item.reserveChangePct)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right ${
                          item.priceChangePct >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatPct(item.priceChangePct)}
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            item.trajectoryStatus === "Expanding"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : item.trajectoryStatus === "Holding"
                              ? "bg-slate-800 text-slate-300"
                              : item.trajectoryStatus === "Draining"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {item.trajectoryStatus === "Expanding" ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : item.trajectoryStatus === "Draining" ||
                            item.trajectoryStatus === "Rugged (<$5K)" ? (
                            <TrendingDown className="h-3 w-3" />
                          ) : null}
                          {item.trajectoryStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
