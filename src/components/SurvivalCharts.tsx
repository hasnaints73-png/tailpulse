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
} from "recharts";
import { CohortStat, DexBreakdown } from "@/lib/types";
import { formatUsd } from "@/lib/format";

interface SurvivalChartsProps {
  cohorts: CohortStat[];
  dexBreakdown: DexBreakdown[];
}

export function SurvivalCharts({ cohorts, dexBreakdown }: SurvivalChartsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Cohort Survival Rate Chart */}
      <div className="lg:col-span-7 rounded-xl border border-slate-800/90 bg-[#0b101b] p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
              Cohort Retention Curve
            </p>
            <h3 className="text-base font-semibold text-slate-100">
              Liquidity Survival Rate by Pool Age
            </h3>
            <p className="text-xs text-slate-400">
              % of sampled Solana pools holding ≥$25K (green) vs ≥$100K (cyan) real reserve
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#14f195]" /> ≥$25K Liq
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#38bdf8]" /> ≥$100K Liq
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cohorts} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                contentStyle={{
                  backgroundColor: "#0c1220",
                  borderColor: "#1e293b",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#e2e8f0",
                }}
                formatter={(value, name) => [
                  `${Number(value ?? 0).toFixed(1)}%`,
                  name === "survivalRate25k" ? "≥$25K Survival" : "≥$100K Survival",
                ]}
                labelFormatter={(_, payload) => {
                  const item = payload?.[0]?.payload as CohortStat | undefined;
                  return item
                    ? `${item.label} (${item.poolCount} pools • Med Liq ${formatUsd(item.medianLiquidityUsd)})`
                    : "";
                }}
              />
              <Bar dataKey="survivalRate25k" fill="#14f195" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="survivalRate100k" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Cohort micro-strip */}
        <div className="mt-4 grid grid-cols-5 gap-2 border-t border-slate-800/80 pt-3">
          {cohorts.map((c) => (
            <div key={c.id} className="rounded-lg bg-[#080c15] px-2.5 py-2">
              <div className="text-[10px] font-mono text-slate-500">{c.shortLabel}</div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-100">
                {c.poolCount} <span className="text-[10px] font-normal text-slate-500">pools</span>
              </div>
              <div className="text-[11px] font-mono text-emerald-400 tabular-nums">
                Med {formatUsd(c.medianLiquidityUsd)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DEX Survival Breakdown */}
      <div className="lg:col-span-5 rounded-xl border border-slate-800/90 bg-[#0b101b] p-5 flex flex-col">
        <div className="mb-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-lime-400">
            Venue Quality
          </p>
          <h3 className="text-base font-semibold text-slate-100">
            Survival & Volume by Solana DEX
          </h3>
          <p className="text-xs text-slate-400">
            Average survival score (0–100) across live pools per venue
          </p>
        </div>

        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={dexBreakdown.slice(0, 6)}
              layout="vertical"
              margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 100]}
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="dexName"
                width={96}
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                contentStyle={{
                  backgroundColor: "#0c1220",
                  borderColor: "#1e293b",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#e2e8f0",
                }}
                formatter={(value) => [`${Number(value ?? 0).toFixed(1)} / 100`, "Avg Survival Score"]}
              />
              <Bar dataKey="avgSurvivalScore" radius={[0, 4, 4, 0]} maxBarSize={20}>
                {dexBreakdown.slice(0, 6).map((entry, idx) => (
                  <Cell
                    key={entry.dexId}
                    fill={
                      entry.avgSurvivalScore >= 65
                        ? "#14f195"
                        : entry.avgSurvivalScore >= 45
                        ? "#8dc63f"
                        : idx % 2 === 0
                        ? "#f59e0b"
                        : "#ef4444"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-auto space-y-2 border-t border-slate-800/80 pt-3">
          {dexBreakdown.slice(0, 4).map((d) => (
            <div key={d.dexId} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-200">{d.dexName}</span>
                <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {d.poolCount} pools
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono tabular-nums">
                <span className="text-slate-400">Vol {formatUsd(d.totalVolume24hUsd)}</span>
                <span className="text-emerald-400">{d.survivalRate25k.toFixed(0)}% ≥$25K</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
