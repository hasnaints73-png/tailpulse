import { getSurvivalStudy } from "@/lib/coingecko";
import { EmbedSurvivalWidget } from "@/components/EmbedSurvivalWidget";

export const dynamic = "force-dynamic";

export default async function EmbedSurvivalPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string }>;
}) {
  const sp = await searchParams;
  const theme = sp.theme === "light" ? "light" : "dark";
  const data = await getSurvivalStudy();
  return <EmbedSurvivalWidget data={data} theme={theme} />;
}
