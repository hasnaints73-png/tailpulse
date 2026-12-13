import { getPoolDeepDive } from "@/lib/coingecko";
import { isValidSolanaAddress } from "@/lib/security";
import { EmbedPoolWidget } from "@/components/EmbedPoolWidget";

export const dynamic = "force-dynamic";

export default async function EmbedPoolPage({
  params,
  searchParams,
}: {
  params: Promise<{ address: string }>;
  searchParams: Promise<{ theme?: string }>;
}) {
  const { address } = await params;
  const sp = await searchParams;
  const theme = sp.theme === "light" ? "light" : "dark";
  const cleanAddr = (address || "").replace(/^solana_/, "").trim();

  if (!isValidSolanaAddress(cleanAddr)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080d17] p-6 text-center text-xs text-slate-400">
        Invalid Solana pool address.
      </div>
    );
  }

  try {
    const data = await getPoolDeepDive(cleanAddr);
    return <EmbedPoolWidget data={data} theme={theme} />;
  } catch {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080d17] p-6 text-center text-xs text-slate-400">
        Unable to load Solana pool <span className="ml-1 font-mono text-slate-200">{cleanAddr}</span>.
      </div>
    );
  }
}
