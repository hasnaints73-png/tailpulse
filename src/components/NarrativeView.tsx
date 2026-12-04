"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ReferenceLine,
} from "recharts";
import { TrendingUp, TrendingDown, Flame } from "lucide-react";
import { NarrativesPayload } from "@/lib/types";
import { formatPct, formatUsd } from "@/lib/format";

interface NarrativeViewProps {
  data: NarrativesPayload | null;
  loading: boolean;
}

export function NarrativeView({ data, loading }: NarrativeViewProps) {
  if (loading || !data) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-12 text-center text-sm text-slate-400">
        Loading live CoinGecko sector & Solana narrative rotation feeds…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top headline strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-300">
            <span className="font-mono uppercase">Strongest Inflow Narrative</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {data.leaderRotationSummary.strongestSector}
          </div>
          <div className="mt-1 font-mono text-sm text-emerald-400 tabular-nums">
            {formatPct(data.leaderRotationSummary.strongestChange24h)} (24h Market Cap)
          </div>
        </div>

        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
          <div className="flex items-center justify-between text-xs text-rose-300">
            <span className="font-mono uppercase">Cooling Sector</span>
            <TrendingDown className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {data.leaderRotationSummary.weakestSector}
          </div>
          <div className="mt-1 font-mono text-sm text-rose-400 tabular-nums">
            {formatPct(data.leaderRotationSummary.weakestChange24h)} (24h Market Cap)
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono uppercase">24h Cross-Narrative Volume</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
            {formatUsd(data.leaderRotationSummary.totalTrackedVolume24h)}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Tracked live across {data.sectors.length} Solana-linked sectors
          </div>
        </div>
      </div>

      {/* Momentum Bar Chart + Sector Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0b101b] p-5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
            Capital Rotation
          </p>
          <h3 className="text-base font-semibold text-white">
            24h Sector Market Cap Change (%)
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Real-time category deltas from CoinGecko `/coins/categories`
          </p>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.sectors}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="#64748b"
                  fontSize={11}
                  tickFormatter={(v) => `${v}%`}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={126}
                  stroke="#cbd5e1"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine x={0} stroke="#475569" />
                <Tooltip
                  cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                  contentStyle={{
                    backgroundColor: "#0c1220",
                    borderColor: "#1e293b",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                  formatter={(v) => [`${Number(v ?? 0).toFixed(2)}%`, "24h MCap Change"]}
                />
                <Bar dataKey="marketCapChange24h" radius={[4, 4, 4, 4]} maxBarSize={22}>
                  {data.sectors.map((s) => (
                    <Cell
                      key={s.id}
                      fill={s.marketCapChange24h >= 0 ? "#14f195" : "#f43f5e"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Sector Cards Grid */}
        <div className="lg:col-span-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.sectors.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-800/90 bg-[#0b101b] p-4 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-slate-100">{s.shortName}</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{s.name}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-mono font-semibold ${
                    s.signal === "Rotating In"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : s.signal === "Heating Up"
                      ? "bg-lime-500/15 text-lime-300"
                      : s.signal === "Cooling Off"
                      ? "bg-rose-500/15 text-rose-300"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {s.signal}
                </span>
              </div>

              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="font-mono text-lg font-bold tabular-nums text-white">
                    {formatUsd(s.marketCapUsd)}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    Vol {formatUsd(s.volume24hUsd)} • {s.volumeToMcapRatio}% turn
                  </div>
                </div>
                <div
                  className={`font-mono text-sm font-bold tabular-nums ${
                    s.marketCapChange24h >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatPct(s.marketCapChange24h)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Solana Ecosystem Liquid Leaders */}
      <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-cyan-400">
              Solana Ecosystem Benchmarks
            </p>
            <h3 className="text-base font-semibold text-white">
              High-Velocity Solana Ecosystem Tokens (Ex-Stablecoins)
            </h3>
          </div>
          <span className="font-mono text-[11px] text-slate-500">Sorted by 24h Volume</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-500">
                <th className="py-2.5 pr-4">Asset</th>
                <th className="py-2.5 px-3 text-right">Price</th>
                <th className="py-2.5 px-3 text-right">24h %</th>
                <th className="py-2.5 px-3 text-right">7d %</th>
                <th className="py-2.5 px-3 text-right">24h Volume</th>
                <th className="py-2.5 pl-3 text-right">Market Cap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {data.leaders.map((coin) => (
                <tr key={coin.id} className="hover:bg-slate-900/50">
                  <td className="py-2.5 pr-4 font-sans">
                    <div className="flex items-center gap-2.5">
                      {coin.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coin.image}
                          alt={coin.symbol}
                          className="h-6 w-6 rounded-full bg-slate-800"
                        />
                      )}
                      <div>
                        <span className="font-semibold text-slate-100">{coin.symbol}</span>
                        <span className="ml-2 text-slate-400">{coin.name}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-200">
                    {formatUsd(coin.currentPrice, false)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right ${
                      coin.priceChange24h >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatPct(coin.priceChange24h)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right ${
                      coin.priceChange7d >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatPct(coin.priceChange7d)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-300">
                    {formatUsd(coin.totalVolume)}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-slate-400">
                    {formatUsd(coin.marketCap)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
