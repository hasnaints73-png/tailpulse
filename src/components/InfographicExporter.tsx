"use client";

import { useEffect, useRef } from "react";
import { Download, Image as ImageIcon, Database } from "lucide-react";
import { ForensicsReportPayload } from "@/lib/forensics";
import { LongitudinalStore } from "@/lib/snapshots";
import { SurvivalStudyPayload } from "@/lib/types";
import { formatUsd } from "@/lib/format";

interface InfographicExporterProps {
  survival: SurvivalStudyPayload;
  forensics: ForensicsReportPayload | null;
  snapshots: LongitudinalStore | null;
}

export function InfographicExporter({
  survival,
  forensics,
  snapshots,
}: InfographicExporterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 675;
    canvas.width = W;
    canvas.height = H;

    // Background obsidian gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#050911");
    bg.addColorStop(1, "#0b1322");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle grid lines
    ctx.strokeStyle = "rgba(30, 41, 59, 0.45)";
    ctx.lineWidth = 1;
    for (let x = 60; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    // Top emerald accent rule
    const barGrad = ctx.createLinearGradient(0, 0, W, 0);
    barGrad.addColorStop(0, "#14f195");
    barGrad.addColorStop(0.5, "#8dc63f");
    barGrad.addColorStop(1, "#38bdf8");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, W, 6);

    // Header Title
    ctx.fillStyle = "#14f195";
    ctx.font = "600 15px monospace";
    ctx.fillText("TAILPULSE RESEARCH • SOLANA LONG-TAIL INTELLIGENCE", 52, 54);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 38px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Solana Launchpad Liquidity Survival Index", 52, 102);

    const dateLabel = new Date(survival.generatedAt).toUTCString();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "400 15px monospace";
    ctx.fillText(
      `Live Snapshot: ${dateLabel}  •  ${survival.summary.totalPoolsAnalyzed} Pools Analyzed`,
      52,
      132
    );

    // 4 KPI Boxes
    const kpis = [
      {
        label: "≥$25K SURVIVAL RATE",
        value: `${survival.summary.survivalRate25k.toFixed(1)}%`,
        sub: `${survival.summary.survivalRate100k.toFixed(1)}% hold ≥$100K`,
        color: "#14f195",
      },
      {
        label: "24H LONG-TAIL VOL",
        value: formatUsd(survival.summary.totalVolume24hUsd),
        sub: `Buy Flow ${survival.summary.avgBuyPressurePct.toFixed(1)}%`,
        color: "#f8fafc",
      },
      {
        label: "SAMPLED LIQUIDITY",
        value: formatUsd(survival.summary.totalLiquidityUsd),
        sub: `${survival.summary.thrivingCount} Thriving Pools`,
        color: "#38bdf8",
      },
      {
        label: forensics ? "EST. BOT / WASH SHARE" : "TRACKED SNAPSHOTS",
        value: forensics
          ? `${forensics.estimatedWashPct.toFixed(1)}%`
          : `${snapshots?.snapshotCount ?? 1}x`,
        sub: forensics
          ? `Organic Vol ${formatUsd(forensics.totalEstimatedOrganicVolumeUsd)}`
          : `${Object.keys(snapshots?.trackedPools || {}).length} pools logged`,
        color: "#f59e0b",
      },
    ];

    kpis.forEach((k, i) => {
      const x = 52 + i * 280;
      const y = 164;
      ctx.fillStyle = "#0b1220";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 260, 104, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 12px monospace";
      ctx.fillText(k.label, x + 18, y + 28);

      ctx.fillStyle = k.color;
      ctx.font = "700 32px monospace";
      ctx.fillText(k.value, x + 18, y + 68);

      ctx.fillStyle = "#64748b";
      ctx.font = "400 13px monospace";
      ctx.fillText(k.sub, x + 18, y + 90);
    });

    // Cohort Survival Bar Chart panel
    const chartX = 52;
    const chartY = 296;
    const chartW = 1096;
    const chartH = 294;
    ctx.fillStyle = "#09101d";
    ctx.strokeStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(chartX, chartY, chartW, chartH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 18px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Liquidity Survival Rate (≥$25K Reserve) by Pool Age Cohort", chartX + 24, chartY + 34);

    const cohorts = survival.cohorts;
    const barAreaTop = chartY + 62;
    const barAreaBottom = chartY + chartH - 54;
    const barMaxH = barAreaBottom - barAreaTop;

    // Horizontal guide lines
    [0, 50, 100].forEach((pct) => {
      const gy = barAreaBottom - (pct / 100) * barMaxH;
      ctx.strokeStyle = "rgba(51, 65, 85, 0.5)";
      ctx.beginPath();
      ctx.moveTo(chartX + 56, gy);
      ctx.lineTo(chartX + chartW - 28, gy);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.font = "400 12px monospace";
      ctx.fillText(`${pct}%`, chartX + 18, gy + 4);
    });

    const slotW = (chartW - 96) / Math.max(1, cohorts.length);
    cohorts.forEach((c, idx) => {
      const bx = chartX + 76 + idx * slotW;
      const bw = Math.min(92, slotW * 0.48);
      const bh = Math.max(4, (c.survivalRate25k / 100) * barMaxH);
      const by = barAreaBottom - bh;

      const grad = ctx.createLinearGradient(bx, by, bx, barAreaBottom);
      grad.addColorStop(0, "#14f195");
      grad.addColorStop(1, "#059669");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, [6, 6, 0, 0]);
      ctx.fill();

      // Value above bar
      ctx.fillStyle = "#14f195";
      ctx.font = "700 16px monospace";
      ctx.fillText(`${c.survivalRate25k.toFixed(1)}%`, bx, by - 8);

      // Cohort label below bar
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 14px monospace";
      ctx.fillText(c.shortLabel, bx, barAreaBottom + 22);

      ctx.fillStyle = "#64748b";
      ctx.font = "400 12px monospace";
      ctx.fillText(`${c.poolCount} pools • ${formatUsd(c.medianLiquidityUsd)}`, bx, barAreaBottom + 40);
    });

    // Footer Attribution Bar
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 14px monospace";
    ctx.fillText("Verified via Solana Mainnet RPC • tailpulse.vercel.app", 52, 636);

    ctx.fillStyle = "#8dc63f";
    ctx.font = "700 15px monospace";
    ctx.fillText("POWERED BY COINGECKO API", W - 290, 636);
  }, [survival, forensics, snapshots]);

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `tailpulse-solana-survival-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  }

  function escapeCsvText(raw: string): string {
    const escaped = raw.replace(/"/g, '""');
    if (/^[\s]*[=+\-@\t\r]/.test(escaped)) {
      return `"'${escaped}"`;
    }
    return `"${escaped}"`;
  }

  function downloadCsv() {
    const headers = [
      "address",
      "name",
      "dex",
      "cohort",
      "age_hours",
      "price_usd",
      "reserve_usd",
      "volume_24h_usd",
      "price_change_24h_pct",
      "buy_pressure_pct",
      "unique_traders_24h",
      "survival_score",
      "survival_status",
    ];
    const rows = survival.pools.map((p) =>
      [
        p.address,
        escapeCsvText(p.name),
        escapeCsvText(p.dexName),
        p.cohort,
        p.ageHours ?? "",
        p.priceUsd,
        p.reserveUsd,
        p.volume24hUsd,
        p.priceChange24h,
        p.buyPressurePct,
        p.uniqueTraders24h,
        p.survivalScore,
        p.survivalStatus,
      ].join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tailpulse-solana-pools-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadHistoryJson() {
    if (!snapshots) return;
    const blob = new Blob([JSON.stringify(snapshots, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tailpulse-longitudinal-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
            Publication-Ready X & Substack Graphics
          </p>
          <h3 className="text-base font-bold text-white">
            1-Click Infographic PNG Card & Open Dataset Export
          </h3>
          <p className="text-xs text-slate-400">
            Download a crisp 1200×675 retina PNG infographic for X/blogs, or export the raw CSV/JSON
            research dataset.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadPng}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            <ImageIcon className="h-3.5 w-3.5" /> Download PNG Card (1200×675)
          </button>
          <button
            onClick={downloadCsv}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1624] px-3 py-2 text-xs text-slate-200 hover:border-slate-600"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          {snapshots && (
            <button
              onClick={downloadHistoryJson}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1624] px-3 py-2 text-xs text-slate-200 hover:border-slate-600"
            >
              <Database className="h-3.5 w-3.5" /> Longitudinal JSON
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#050911]">
        <canvas ref={canvasRef} className="w-full h-auto block" />
      </div>
    </div>
  );
}
