import { getSeasonContext } from "@/lib/data";
import { SeasonMatches } from "@/components/season-matches";

export default async function SeasonPage({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  return <SeasonMatches ctx={ctx} />;
}
