import { notFound, redirect } from "next/navigation";
import { getSeasons, getTeam } from "@/lib/data";

/** /<team> always opens the team's current season. */
export default async function TeamPage({ params }: { params: Promise<{ team: string }> }) {
  const { team: slug } = await params;
  const team = await getTeam(slug);
  if (!team) notFound();
  const seasons = await getSeasons(team.id);
  const season = seasons.find((s) => s.isCurrent) ?? seasons[0];
  if (!season) notFound();
  redirect(`/${team.slug}/${season.slug}`);
}
