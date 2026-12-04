"use client";

import { useEffect, useState } from "react";
import {
  X,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Code2,
  Activity,
  Loader2,
  AlertTriangle,
  Star,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { PoolDeepDivePayload } from "@/lib/types";
import { formatAge, formatPct, formatUsd, shortAddress } from "@/lib/format";

interface PoolDeepDiveDrawerProps {
  poolAddress: string | null;
  onClose: () => void;
  onOpenEmbed: (poolAddress: string) => void;
  isStarred: boolean;
  onToggleStar: (poolAddress: string) => void;
}

export function PoolDeepDiveDrawer({
  poolAddress,
  onClose,
  onOpenEmbed,
  isStarred,
  onToggleStar,
}: PoolDeepDiveDrawerProps) {
  const [data, setData] = useState<PoolDeepDivePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!poolAddress) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/pool/${encodeURIComponent(poolAddress)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load pool telemetry");
        return json as PoolDeepDivePayload;
      })
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Error loading pool");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [poolAddress]);

  if (!poolAddress) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="relative h-full w-full max-w-2xl overflow-y-auto border-l border-slate-800 bg-[#080c15] p-6 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
              Pool Forensic Telemetry + Solana RPC Audit
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">
              {data ? data.pool.name : shortAddress(poolAddress)}
            </h2>
            {data && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-slate-300">
                  {data.pool.dexName}
                </span>
                <span className="font-mono">Age: {formatAge(data.pool.ageHours)}</span>
                <span className="font-mono">Mint: {shortAddress(data.pool.baseAddress)}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {data && (
              <button
                onClick={() => onToggleStar(data.pool.address)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs flex items-center gap-1.5 transition ${
                  isStarred
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-700"
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${isStarred ? "fill-amber-400 text-amber-400" : ""}`} />
                {isStarred ? "Saved" : "Watch"}
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-800 bg-[#0f1624] p-2 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
            <p className="mt-3 text-sm">
              Fetching CoinGecko OHLCV, trades & Solana Mainnet RPC mint state…
            </p>
          </div>
        )}

        {error && !loading && (
          <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {data && !loading && (
          <div className="mt-5 space-y-5">
            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  onOpenEmbed(data.pool.address);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
              >
                <Code2 className="h-3.5 w-3.5" />
                Embed Live Chart Widget
              </button>
              <a
                href={`https://solscan.io/token/${data.pool.baseAddress}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1624] px-3 py-2 text-xs text-slate-200 hover:border-slate-600"
              >
                Solscan Mint <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href={`https://jup.ag/swap/SOL-${data.pool.baseAddress}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1624] px-3 py-2 text-xs text-slate-200 hover:border-slate-600"
              >
                Open on Jupiter <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {/* Key stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-[#0d1320] p-3">
                <div className="text-[11px] text-slate-400">Price USD</div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                  {formatUsd(data.pool.priceUsd, false)}
                </div>
                <div
                  className={`mt-0.5 font-mono text-[11px] ${
                    data.pool.priceChange24h >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatPct(data.pool.priceChange24h)} (24h)
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0d1320] p-3">
                <div className="text-[11px] text-slate-400">Pool Reserve</div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                  {formatUsd(data.pool.reserveUsd)}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                  FDV {formatUsd(data.pool.fdvUsd)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0d1320] p-3">
                <div className="text-[11px] text-slate-400">24h Volume</div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                  {formatUsd(data.pool.volume24hUsd)}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-cyan-400">
                  {data.pool.volumeToLiquidity}x Vol/Liq
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0d1320] p-3">
                <div className="text-[11px] text-slate-400">Survival Score</div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-emerald-400">
                  {data.pool.survivalScore} / 100
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">{data.pool.survivalStatus}</div>
              </div>
            </div>

            {/* Live Solana RPC On-Chain Mint Audit */}
            <div className="rounded-xl border border-emerald-500/25 bg-[#0a131c] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {data.solanaAudit &&
                  data.solanaAudit.mintRevoked &&
                  data.solanaAudit.freezeRevoked ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                  )}
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
                    Solana Mainnet RPC Mint Verification
                  </h3>
                </div>
                <span className="font-mono text-[10px] text-emerald-400">
                  {data.solanaAudit ? "LIVE ON-CHAIN" : "UNAVAILABLE"}
                </span>
              </div>

              {data.solanaAudit ? (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg bg-[#070d14] p-2.5">
                      <div className="text-[10px] text-slate-400">Mint Authority</div>
                      <div
                        className={`mt-1 font-mono font-semibold ${
                          data.solanaAudit.mintRevoked ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {data.solanaAudit.mintRevoked ? "REVOKED ✓" : "ACTIVE ⚠️"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#070d14] p-2.5">
                      <div className="text-[10px] text-slate-400">Freeze Authority</div>
                      <div
                        className={`mt-1 font-mono font-semibold ${
                          data.solanaAudit.freezeRevoked ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {data.solanaAudit.freezeRevoked ? "REVOKED ✓" : "ACTIVE ⚠️"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#070d14] p-2.5">
                      <div className="text-[10px] text-slate-400">Token Standard</div>
                      <div className="mt-1 font-mono font-semibold text-slate-200">
                        {data.solanaAudit.isToken2022 ? "Token-2022" : "SPL Token"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#070d14] p-2.5">
                      <div className="text-[10px] text-slate-400">Decimals</div>
                      <div className="mt-1 font-mono font-semibold text-slate-200">
                        {data.solanaAudit.decimals ?? "—"}
                      </div>
                    </div>
                  </div>
                  {data.solanaAudit.riskFlags.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {data.solanaAudit.riskFlags.map((flag, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200"
                        >
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span>{flag}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-2 text-xs text-slate-400">
                  Solana RPC account inspection skipped or rate-limited for this mint.
                </p>
              )}
            </div>

            {/* OHLCV Chart */}
            <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Hourly Price Curve (CoinGecko OHLCV)
                  </h3>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {data.candles.length} candles
                </span>
              </div>
              {data.candles.length > 1 ? (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.candles} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="poolAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#14f195" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#14f195" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="label" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis
                        stroke="#64748b"
                        fontSize={10}
                        tickLine={false}
                        domain={["auto", "auto"]}
                        tickFormatter={(v) => formatUsd(Number(v), false)}
                        width={72}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0c1220",
                          borderColor: "#1e293b",
                          borderRadius: "8px",
                          fontSize: "12px",
                        }}
                        formatter={(val) => [formatUsd(Number(val ?? 0), false), "Close"]}
                      />
                      <Area
                        type="monotone"
                        dataKey="close"
                        stroke="#14f195"
                        strokeWidth={2}
                        fill="url(#poolAreaGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-slate-500">
                  Pool is too new for hourly OHLCV candles yet.
                </p>
              )}
            </div>

            {/* Recent Trades & Anomaly Summary */}
            <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Recent On-Chain Trade Tape ({data.tradeStats.sampleCount} sampled)
                </h3>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-emerald-400">{data.tradeStats.buyCount} Buys</span>
                  <span className="text-rose-400">{data.tradeStats.sellCount} Sells</span>
                  <span className="text-slate-400">
                    {data.tradeStats.uniqueWalletsInSample} Wallets
                  </span>
                  {data.tradeStats.anomalousCount > 0 && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">
                      {data.tradeStats.anomalousCount} Anomalous
                    </span>
                  )}
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/60 text-xs font-mono">
                {data.trades.map((t, idx) => (
                  <div key={`${t.txHash}-${idx}`} className="flex items-center justify-between py-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-10 rounded px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase ${
                          t.kind === "buy"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-rose-500/15 text-rose-400"
                        }`}
                      >
                        {t.kind}
                      </span>
                      <span className="text-slate-200 tabular-nums">{formatUsd(t.volumeUsd)}</span>
                      {t.isAnomalous && (
                        <span className="rounded bg-amber-500/20 px-1 text-[10px] text-amber-300">
                          ANOMALY
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-slate-400">
                      <span>{shortAddress(t.wallet)}</span>
                      {t.txHash && (
                        <a
                          href={`https://solscan.io/tx/${t.txHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-cyan-400 hover:underline"
                        >
                          tx ↗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
                {data.trades.length === 0 && (
                  <p className="py-6 text-center text-slate-500">No recent trades returned.</p>
                )}
              </div>
            </div>

            {/* Data Provenance footer */}
            <div className="rounded-lg border border-slate-800/70 bg-[#070b12] p-3 text-[11px] font-mono text-slate-400">
              <div className="text-slate-300">Live Endpoints Verified:</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {data.endpointsUsed.map((ep) => (
                  <span key={ep} className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px]">
                    {ep}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
