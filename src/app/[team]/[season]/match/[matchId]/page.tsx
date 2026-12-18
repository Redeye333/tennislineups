import { getSeasonContext } from "@/lib/data";
import { SeasonMatches } from "@/components/season-matches";

export default async function MatchPage({
  params,
}: {
  params: Promise<{ team: string; season: string; matchId: string }>;
}) {
  const { team, season, matchId } = await params;
  const ctx = await getSeasonContext(team, season);
  return <SeasonMatches ctx={ctx} selectedId={matchId} />;
}
