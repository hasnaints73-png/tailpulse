"use client";

import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { PoolDeepDivePayload } from "@/lib/types";
import { formatAge, formatPct, formatUsd } from "@/lib/format";

export function EmbedPoolWidget({
  data,
  theme,
}: {
  data: PoolDeepDivePayload;
  theme: "dark" | "light";
}) {
  const light = theme === "light";
  const up = data.pool.priceChange24h >= 0;
  const strokeColor = up ? (light ? "#059669" : "#14f195") : "#f43f5e";

  return (
    <div
      className={`min-h-screen w-full p-4 flex flex-col justify-between ${
        light ? "bg-white text-slate-900" : "bg-[#080d17] text-slate-100"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-slate-500">
              <span>{data.pool.dexName}</span>
              <span>•</span>
              <span>Age {formatAge(data.pool.ageHours)}</span>
              <span>•</span>
              <span>Score {data.pool.survivalScore}/100</span>
            </div>
            <h1 className="mt-0.5 text-lg font-bold">{data.pool.name}</h1>
          </div>

          <div className="text-right font-mono tabular-nums">
            <div className="text-lg font-bold">{formatUsd(data.pool.priceUsd, false)}</div>
            <div
              className={`text-xs font-semibold ${
                up ? (light ? "text-emerald-700" : "text-emerald-400") : "text-rose-500"
              }`}
            >
              {formatPct(data.pool.priceChange24h)} (24h)
            </div>
          </div>
        </div>

        {/* Mini metrics row */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
          <div className={`rounded-lg p-2 ${light ? "bg-slate-100" : "bg-[#0e1626]"}`}>
            <div className="text-[10px] text-slate-500">Liquidity</div>
            <div className="font-semibold">{formatUsd(data.pool.reserveUsd)}</div>
          </div>
          <div className={`rounded-lg p-2 ${light ? "bg-slate-100" : "bg-[#0e1626]"}`}>
            <div className="text-[10px] text-slate-500">24h Vol</div>
            <div className="font-semibold">{formatUsd(data.pool.volume24hUsd)}</div>
          </div>
          <div className={`rounded-lg p-2 ${light ? "bg-slate-100" : "bg-[#0e1626]"}`}>
            <div className="text-[10px] text-slate-500">Solana RPC</div>
            <div className="flex items-center gap-1 font-semibold">
              {data.solanaAudit &&
              data.solanaAudit.mintRevoked &&
              data.solanaAudit.freezeRevoked ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span className={light ? "text-emerald-700" : "text-emerald-400"}>Safe</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                  <span className="text-amber-500">Check</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="mt-3 h-36 w-full">
          {data.candles.length > 1 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.candles} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="embedPoolGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={strokeColor} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" hide />
                <YAxis domain={["auto", "auto"]} hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: light ? "#ffffff" : "#0c1220",
                    borderColor: light ? "#cbd5e1" : "#1e293b",
                    borderRadius: "8px",
                    fontSize: "11px",
                  }}
                  formatter={(val) => [formatUsd(Number(val ?? 0), false), "Price"]}
                />
                <Area
                  type="monotone"
                  dataKey="close"
                  stroke={strokeColor}
                  strokeWidth={2}
                  fill="url(#embedPoolGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              Live price stream initializing for new pool…
            </div>
          )}
        </div>
      </div>

      <div
        className={`mt-2 flex items-center justify-between border-t pt-2 text-[10px] font-mono ${
          light ? "border-slate-200 text-slate-500" : "border-slate-800 text-slate-400"
        }`}
      >
        <span>TailPulse • Solana On-Chain Widget</span>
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
