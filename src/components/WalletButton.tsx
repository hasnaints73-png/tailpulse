"use client";

import { useState, useEffect } from "react";
import { Wallet, CheckCircle2, LogOut, ShieldCheck } from "lucide-react";
import { shortAddress } from "@/lib/format";

interface SolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string };
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  disconnect: () => Promise<void>;
  signMessage?: (msg: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
    solflare?: SolanaProvider;
  }
}

interface WalletButtonProps {
  walletAddress: string | null;
  verifiedSig: boolean;
  onWalletChange: (address: string | null, verified: boolean) => void;
}

export function WalletButton({
  walletAddress,
  verifiedSig,
  onWalletChange,
}: WalletButtonProps) {
  const [connecting, setConnecting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const provider = window.solana || window.solflare;
    if (provider) {
      provider
        .connect({ onlyIfTrusted: true })
        .then((res) => {
          const addr = res?.publicKey?.toString();
          if (addr) {
            const wasVerified = sessionStorage.getItem(`tailpulse_siws_${addr}`) === "1";
            onWalletChange(addr, wasVerified);
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleConnect() {
    const provider = window.solana || window.solflare;
    if (!provider) {
      setStatusMsg("No Solana wallet found — install Phantom or Solflare");
      setTimeout(() => setStatusMsg(null), 4000);
      return;
    }

    setConnecting(true);
    setStatusMsg(null);
    try {
      const resp = await provider.connect();
      const addr = resp.publicKey.toString();
      let verified = false;

      if (provider.signMessage) {
        try {
          const challenge = `TailPulse Solana Researcher Sign-In\nWallet: ${addr}\nTimestamp: ${new Date().toISOString()}`;
          const encoded = new TextEncoder().encode(challenge);
          await provider.signMessage(encoded, "utf8");
          verified = true;
          sessionStorage.setItem(`tailpulse_siws_${addr}`, "1");
        } catch {
          verified = false;
        }
      }
      onWalletChange(addr, verified);
    } catch {
      setStatusMsg("Wallet connection cancelled");
      setTimeout(() => setStatusMsg(null), 3000);
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    const provider = window.solana || window.solflare;
    try {
      await provider?.disconnect();
    } catch {
      // ignore
    }
    onWalletChange(null, false);
  }

  if (walletAddress) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-mono text-emerald-300">
          {verifiedSig ? (
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>{shortAddress(walletAddress)}</span>
          {verifiedSig && (
            <span className="hidden sm:inline rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-200">
              SIWS
            </span>
          )}
        </div>
        <button
          onClick={handleDisconnect}
          title="Disconnect Solana wallet"
          className="rounded-lg border border-slate-800 bg-[#0d1320] p-1.5 text-slate-400 hover:border-slate-700 hover:text-slate-200 transition"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={handleConnect}
        disabled={connecting}
        className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 transition disabled:opacity-50"
      >
        <Wallet className="h-3.5 w-3.5" />
        <span>{connecting ? "Connecting…" : "Connect Solana"}</span>
      </button>
      {statusMsg && (
        <div className="absolute right-0 top-10 z-50 w-64 rounded-lg border border-amber-500/30 bg-[#0f1624] p-2.5 text-[11px] text-amber-200 shadow-xl">
          {statusMsg}
        </div>
      )}
    </div>
  );
}
