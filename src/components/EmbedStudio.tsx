"use client";

import { useState, useEffect } from "react";
import { Copy, Check, ExternalLink, Code2, Sun, Moon } from "lucide-react";
import { PoolRecord } from "@/lib/types";

interface EmbedStudioProps {
  pools: PoolRecord[];
  initialPoolAddress?: string | null;
}

export function EmbedStudio({ pools, initialPoolAddress }: EmbedStudioProps) {
  const [widgetType, setWidgetType] = useState<"pool" | "survival">(
    initialPoolAddress ? "pool" : "survival"
  );
  const [selectedPool, setSelectedPool] = useState<string>(
    initialPoolAddress || pools[0]?.address || ""
  );
  const [customAddress, setCustomAddress] = useState("");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (initialPoolAddress) {
      setWidgetType("pool");
      setSelectedPool(initialPoolAddress);
    }
  }, [initialPoolAddress]);

  const activePoolAddr = customAddress.trim() || selectedPool || pools[0]?.address || "";
  const relativeUrl =
    widgetType === "survival"
      ? `/embed/survival?theme=${theme}`
      : `/embed/pool/${encodeURIComponent(activePoolAddr)}?theme=${theme}`;

  const fullUrl = `${origin}${relativeUrl}`;
  const height = widgetType === "survival" ? 390 : 360;

  const iframeSnippet = `<iframe
  src="${fullUrl}"
  width="100%"
  height="${height}"
  style="border:0;border-radius:14px;overflow:hidden;max-width:680px;"
  loading="lazy"
  title="TailPulse Live Solana Chart — Powered by CoinGecko API"
></iframe>`;

  function handleCopy() {
    navigator.clipboard.writeText(iframeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Controls */}
      <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0b101b] p-5 space-y-5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
            Drop-In Data Journalism Widgets
          </p>
          <h3 className="mt-1 text-lg font-bold text-white">
            Embeddable Live Solana Charts
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Configure a self-updating chart card for Substack, Notion, Mirror, or crypto blogs.
            Stays live via CoinGecko API with built-in attribution.
          </p>
        </div>

        {/* Widget type */}
        <div>
          <label className="block text-[11px] font-mono uppercase text-slate-400 mb-2">
            1. Widget Type
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setWidgetType("survival")}
              className={`rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                widgetType === "survival"
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200 font-semibold"
                  : "border-slate-800 bg-[#080c15] text-slate-400 hover:border-slate-700"
              }`}
            >
              <div>Launchpad Survival Index</div>
              <div className="mt-0.5 text-[10px] opacity-75">Cohort retention bar chart</div>
            </button>
            <button
              onClick={() => setWidgetType("pool")}
              className={`rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                widgetType === "pool"
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200 font-semibold"
                  : "border-slate-800 bg-[#080c15] text-slate-400 hover:border-slate-700"
              }`}
            >
              <div>Live Solana Pool Card</div>
              <div className="mt-0.5 text-[10px] opacity-75">OHLCV + survival + RPC audit</div>
            </button>
          </div>
        </div>

        {/* Pool selector */}
        {widgetType === "pool" && (
          <div className="space-y-2.5">
            <label className="block text-[11px] font-mono uppercase text-slate-400">
              2. Select Solana Pool
            </label>
            <select
              value={selectedPool}
              onChange={(e) => {
                setSelectedPool(e.target.value);
                setCustomAddress("");
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#080c15] px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {pools.slice(0, 30).map((p) => (
                <option key={p.address} value={p.address}>
                  {p.name} ({p.dexName}) — Score {p.survivalScore}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={customAddress}
              onChange={(e) => setCustomAddress(e.target.value)}
              placeholder="Or paste any Solana pool address…"
              className="w-full rounded-lg border border-slate-800 bg-[#080c15] px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        {/* Theme */}
        <div>
          <label className="block text-[11px] font-mono uppercase text-slate-400 mb-2">
            {widgetType === "pool" ? "3." : "2."} Publication Theme
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setTheme("dark")}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                theme === "dark"
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
                  : "border-slate-800 bg-[#080c15] text-slate-400"
              }`}
            >
              <Moon className="h-3.5 w-3.5" /> Obsidian Dark
            </button>
            <button
              onClick={() => setTheme("light")}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                theme === "light"
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
                  : "border-slate-800 bg-[#080c15] text-slate-400"
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> Substack Light
            </button>
          </div>
        </div>

        {/* Embed snippet */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-slate-400">
              <Code2 className="h-3.5 w-3.5" /> HTML Embed Code
            </span>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied!" : "Copy Snippet"}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#06090f] p-3 font-mono text-[11px] text-emerald-300">
            {iframeSnippet}
          </pre>
          <a
            href={relativeUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-xs text-cyan-400 hover:underline"
          >
            Open standalone widget URL <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Live iframe Preview */}
      <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b101b] p-5 flex flex-col">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Live Embedded Preview (Actual &lt;iframe&gt;)
            </span>
          </div>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
            AUTO-UPDATING
          </span>
        </div>

        <div
          className={`flex-1 rounded-xl border p-4 flex items-center justify-center ${
            theme === "light"
              ? "border-slate-300 bg-slate-100"
              : "border-slate-800 bg-[#06090f]"
          }`}
        >
          <iframe
            key={relativeUrl}
            src={relativeUrl}
            width="100%"
            height={height}
            style={{ border: 0, borderRadius: "14px", maxWidth: "680px" }}
            title="TailPulse Embed Preview"
          />
        </div>
      </div>
    </div>
  );
}
