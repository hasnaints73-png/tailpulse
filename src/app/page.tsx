import { getNarratives, getSurvivalStudy } from "@/lib/coingecko";
import { captureLongitudinalSnapshot, readLongitudinalStore } from "@/lib/snapshots";
import { TailPulseApp } from "@/components/TailPulseApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [survivalRes, narrativesRes, storeRes] = await Promise.allSettled([
    getSurvivalStudy(),
    getNarratives(),
    readLongitudinalStore(),
  ]);

  const initialSurvival = survivalRes.status === "fulfilled" ? survivalRes.value : null;
  const initialNarratives = narrativesRes.status === "fulfilled" ? narrativesRes.value : null;
  let initialSnapshots = storeRes.status === "fulfilled" ? storeRes.value : null;

  if (!initialSnapshots && initialSurvival) {
    initialSnapshots = await captureLongitudinalSnapshot(initialSurvival.pools).catch(() => null);
  }

  return (
    <TailPulseApp
      initialSurvival={initialSurvival}
      initialNarratives={initialNarratives}
      initialSnapshots={initialSnapshots}
    />
  );
}
