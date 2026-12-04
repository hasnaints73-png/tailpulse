"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { SurvivalStudyPayload } from "@/lib/types";
import { formatUsd } from "@/lib/format";

export function EmbedSurvivalWidget({
  data,
  theme,
}: {
  data: SurvivalStudyPayload;
  theme: "dark" | "light";
}) {
  const light = theme === "light";

  return (
    <div
      className={`min-h-screen w-full p-4 flex flex-col justify-between ${
        light
          ? "bg-white text-slate-900"
          : "bg-[#080d17] text-slate-100"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div
              className={`text-[10px] font-mono uppercase tracking-wider ${
                light ? "text-emerald-700" : "text-emerald-400"
              }`}
            >
              TailPulse Live Index • Solana
            </div>
            <h1 className="text-base font-bold">
              Launchpad Liquidity Survival Rate (≥$25K)
            </h1>
          </div>
          <div className="text-right font-mono">
            <div
              className={`text-xl font-bold tabular-nums ${
                light ? "text-emerald-700" : "text-emerald-400"
              }`}
            >
              {data.summary.survivalRate25k.toFixed(1)}%
            </div>
            <div className="text-[10px] text-slate-500">
              {data.summary.totalPoolsAnalyzed} pools live
            </div>
          </div>
        </div>

        <div className="mt-4 h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.cohorts} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={light ? "#e2e8f0" : "#1e293b"}
                vertical={false}
              />
              <XAxis
                dataKey="shortLabel"
                stroke={light ? "#64748b" : "#94a3b8"}
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke={light ? "#64748b" : "#94a3b8"}
                fontSize={11}
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: light ? "#ffffff" : "#0c1220",
                  borderColor: light ? "#cbd5e1" : "#1e293b",
                  borderRadius: "8px",
                  fontSize: "11px",
                }}
                formatter={(v) => [`${Number(v ?? 0).toFixed(1)}%`, "≥$25K Survival"]}
              />
              <Bar
                dataKey="survivalRate25k"
                fill={light ? "#059669" : "#14f195"}
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div
        className={`mt-3 flex items-center justify-between border-t pt-2.5 text-[10px] font-mono ${
          light ? "border-slate-200 text-slate-500" : "border-slate-800 text-slate-400"
        }`}
      >
        <span>
          24h Vol {formatUsd(data.summary.totalVolume24hUsd)} • Liq{" "}
          {formatUsd(data.summary.totalLiquidityUsd)}
        </span>
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className={light ? "text-emerald-700 underline" : "text-lime-400 underline"}
        >
          Powered by CoinGecko API
        </a>
      </div>
    </div>
  );
}
