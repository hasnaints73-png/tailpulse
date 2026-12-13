import { SolanaOnchainAudit } from "./types";
import { isValidSolanaAddress } from "./security";

const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const MAX_RPC_CACHE = 250;

interface RpcAccountInfoResponse {
  result?: {
    value?: {
      owner?: string;
      data?: {
        program?: string;
        parsed?: {
          type?: string;
          info?: {
            decimals?: number;
            isInitialized?: boolean;
            mintAuthority?: string | null;
            freezeAuthority?: string | null;
            supply?: string;
          };
        };
      };
    } | null;
  };
  error?: { message?: string };
}

const rpcCache = new Map<string, { data: SolanaOnchainAudit; expiresAt: number }>();

export async function inspectSolanaMint(mintAddress: string): Promise<SolanaOnchainAudit | null> {
  const cleanMint = mintAddress?.trim() || "";
  if (!isValidSolanaAddress(cleanMint)) return null;

  const cached = rpcCache.get(cleanMint);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const rpcEndpoint = process.env.SOLANA_RPC_URL || DEFAULT_RPC;

  try {
    const res = await fetch(rpcEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [cleanMint, { encoding: "jsonParsed" }],
      }),
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as RpcAccountInfoResponse;
    const val = json?.result?.value;
    const info = val?.data?.parsed?.info;
    if (!val || !info) return null;

    const decimals = typeof info.decimals === "number" ? info.decimals : null;
    const rawSupply = info.supply ? Number(info.supply) : null;
    const supplyUi =
      rawSupply !== null && decimals !== null && Number.isFinite(rawSupply)
        ? rawSupply / Math.pow(10, decimals)
        : null;

    const mintAuthority = info.mintAuthority ?? null;
    const freezeAuthority = info.freezeAuthority ?? null;
    const mintRevoked = mintAuthority === null;
    const freezeRevoked = freezeAuthority === null;
    const isToken2022 = val.owner === TOKEN_2022_PROGRAM;

    const riskFlags: string[] = [];
    if (!mintRevoked) {
      riskFlags.push("Mint authority is ACTIVE (supply can be inflated)");
    }
    if (!freezeRevoked) {
      riskFlags.push("Freeze authority is ACTIVE (wallets can be frozen)");
    }
    if (isToken2022) {
      riskFlags.push("SPL Token-2022 standard (verify transfer fee extensions)");
    }

    const audit: SolanaOnchainAudit = {
      mintAddress: cleanMint,
      rpcEndpoint: rpcEndpoint.includes("mainnet-beta.solana.com")
        ? "Solana Mainnet-Beta RPC"
        : "Custom Solana Mainnet RPC",
      verified: true,
      isToken2022,
      decimals,
      supplyUi,
      mintAuthority,
      freezeAuthority,
      mintRevoked,
      freezeRevoked,
      riskFlags,
      checkedAt: new Date().toISOString(),
    };

    if (rpcCache.has(cleanMint)) rpcCache.delete(cleanMint);
    if (rpcCache.size >= MAX_RPC_CACHE) {
      const now = Date.now();
      for (const [k, v] of rpcCache) {
        if (v.expiresAt <= now) rpcCache.delete(k);
        if (rpcCache.size < MAX_RPC_CACHE * 0.8) break;
      }
      if (rpcCache.size >= MAX_RPC_CACHE) {
        const oldest = rpcCache.keys().next().value;
        if (oldest) rpcCache.delete(oldest);
      }
    }
    rpcCache.set(cleanMint, { data: audit, expiresAt: Date.now() + 180_000 });
    return audit;
  } catch {
    return null;
  }
}
