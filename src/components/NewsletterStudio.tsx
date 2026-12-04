"use client";

import { useState, useMemo } from "react";
import { Copy, Check, Download, FileText, Share2 } from "lucide-react";
import { NarrativesPayload, SurvivalStudyPayload } from "@/lib/types";
import { formatAge, formatPct, formatUsd } from "@/lib/format";

interface NewsletterStudioProps {
  survival: SurvivalStudyPayload;
  narratives: NarrativesPayload | null;
}

export function NewsletterStudio({ survival, narratives }: NewsletterStudioProps) {
  const [format, setFormat] = useState<"newsletter" | "thread">("newsletter");
  const [copied, setCopied] = useState(false);

  const generated = useMemo(() => {
    const dateStr = new Date(survival.generatedAt).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const topSurvivors = [...survival.pools]
      .sort((a, b) => b.survivalScore - a.survivalScore || b.volume24hUsd - a.volume24hUsd)
      .slice(0, 5);

    const topDex = survival.dexBreakdown[0];
    const freshCohort = survival.cohorts.find((c) => c.id === "fresh_6h");
    const veteranCohort = survival.cohorts.find((c) => c.id === "veteran_30d");

    if (format === "thread") {
      return `1/ 📊 Solana Long-Tail Pulse (${dateStr}) — We analyzed ${survival.summary.totalPoolsAnalyzed} live Solana DEX pools via @coingecko API.

Here's what's actually surviving vs. bleeding liquidity right now 🧵👇

2/ 💧 Survival Rate Reality Check:
• ${survival.summary.survivalRate25k.toFixed(1)}% of sampled pools hold ≥$25K real liquidity
• ${survival.summary.survivalRate100k.toFixed(1)}% hold ≥$100K liquidity
• Total tracked 24h volume: ${formatUsd(survival.summary.totalVolume24hUsd)}
• Average buy pressure: ${survival.summary.avgBuyPressurePct.toFixed(1)}%

3/ ⏱️ Age vs. Survival:
• Fresh launches (<6h): ${freshCohort?.survivalRate25k.toFixed(1) ?? "0"}% ≥$25K liquidity (Med: ${formatUsd(freshCohort?.medianLiquidityUsd)})
• Established pools (30d+): ${veteranCohort?.survivalRate25k.toFixed(1) ?? "0"}% ≥$25K liquidity (Med: ${formatUsd(veteranCohort?.medianLiquidityUsd)})
${topDex ? `• Leading DEX by 24h volume: ${topDex.dexName} (${formatUsd(topDex.totalVolume24hUsd)}, ${topDex.survivalRate25k.toFixed(0)}% survival)` : ""}

4/ 🏆 Top Surviving Long-Tail Solana Pools Right Now:
${topSurvivors
  .map(
    (p, i) =>
      `${i + 1}. ${p.name} (${p.dexName}) — Score ${p.survivalScore}/100 | Liq ${formatUsd(p.reserveUsd)} | 24h Vol ${formatUsd(p.volume24hUsd)} (${formatPct(p.priceChange24h)})`
  )
  .join("\n")}

5/ 🧭 Narrative Rotation & Live Embeds:
${
  narratives
    ? `• Strongest inflow sector: ${narratives.leaderRotationSummary.strongestSector} (${formatPct(narratives.leaderRotationSummary.strongestChange24h)} 24h)
• Cooling off: ${narratives.leaderRotationSummary.weakestSector} (${formatPct(narratives.leaderRotationSummary.weakestChange24h)} 24h)`
    : "• Live narrative rotation tracked across Solana sectors."
}

Explore the interactive terminal & drop live charts into your newsletter with TailPulse — Powered by CoinGecko API + Solana RPC.`;
    }

    return `# TailPulse Solana Long-Tail Brief — ${dateStr}

*Live on-chain market intelligence generated directly from CoinGecko API (${survival.tier.toUpperCase()} tier) & Solana Mainnet RPC.*

---

## Executive Snapshot

| Metric | Live Reading |
| :--- | ---: |
| **Solana Pools Analyzed** | ${survival.summary.totalPoolsAnalyzed} |
| **Liquidity Survival Rate (≥$25K)** | ${survival.summary.survivalRate25k.toFixed(1)}% |
| **Deep Liquidity Rate (≥$100K)** | ${survival.summary.survivalRate100k.toFixed(1)}% |
| **Total Sampled Liquidity** | ${formatUsd(survival.summary.totalLiquidityUsd)} |
| **24h Long-Tail DEX Volume** | ${formatUsd(survival.summary.totalVolume24hUsd)} |
| **Average Buy Pressure** | ${survival.summary.avgBuyPressurePct.toFixed(1)}% |

---

## Cohort Survival Breakdown

${survival.cohorts
  .map(
    (c) =>
      `- **${c.label}** (${c.poolCount} pools): **${c.survivalRate25k.toFixed(1)}%** hold ≥$25K liquidity • Median Reserve **${formatUsd(c.medianLiquidityUsd)}** • 24h Volume **${formatUsd(c.totalVolume24hUsd)}**`
  )
  .join("\n")}

---

## Top 5 Surviving Solana Pools

| Pool | DEX | Age | Liquidity | 24h Volume | 24h Change | Survival Score |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
${topSurvivors
  .map(
    (p) =>
      `| **${p.name}** | ${p.dexName} | ${formatAge(p.ageHours)} | ${formatUsd(p.reserveUsd)} | ${formatUsd(p.volume24hUsd)} | ${formatPct(p.priceChange24h)} | **${p.survivalScore}/100** |`
  )
  .join("\n")}

${
  narratives
    ? `---

## Solana Narrative Rotation

- **Strongest Rotating Sector:** ${narratives.leaderRotationSummary.strongestSector} (**${formatPct(narratives.leaderRotationSummary.strongestChange24h)}** 24h MCap delta)
- **Weakest Sector:** ${narratives.leaderRotationSummary.weakestSector} (**${formatPct(narratives.leaderRotationSummary.weakestChange24h)}** 24h MCap delta)
- **Tracked Cross-Sector 24h Volume:** ${formatUsd(narratives.leaderRotationSummary.totalTrackedVolume24h)}
`
    : ""
}
---

*Data Attribution: Powered by [CoinGecko API](https://www.coingecko.com/en/api) & verified against Solana Mainnet RPC. Generated live at ${survival.generatedAt}.*
`;
  }, [survival, narratives, format]);

  function handleCopy() {
    navigator.clipboard.writeText(generated);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    const blob = new Blob([generated], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tailpulse-solana-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-lime-400">
            Automated Media Engine
          </p>
          <h3 className="text-lg font-bold text-white">
            One-Click Data Journalism & X Thread Generator
          </h3>
          <p className="text-xs text-slate-400">
            100% grounded in the live CoinGecko API metrics currently loaded in your terminal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-800 bg-[#06090f] p-0.5 text-xs">
            <button
              onClick={() => setFormat("newsletter")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                format === "newsletter"
                  ? "bg-emerald-500/20 text-emerald-300 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Markdown Newsletter
            </button>
            <button
              onClick={() => setFormat("thread")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                format === "thread"
                  ? "bg-emerald-500/20 text-emerald-300 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Share2 className="h-3.5 w-3.5" /> 5-Tweet X Thread
            </button>
          </div>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied!" : "Copy Text"}
          </button>

          {format === "newsletter" && (
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1624] px-3 py-2 text-xs text-slate-200 hover:border-slate-600"
            >
              <Download className="h-3.5 w-3.5" /> Download .md
            </button>
          )}
        </div>
      </div>

      <textarea
        readOnly
        value={generated}
        rows={22}
        className="w-full rounded-xl border border-slate-800 bg-[#06090f] p-4 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
      />
    </div>
  );
}
