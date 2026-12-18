import { notFound } from "next/navigation";
import { getMatches, getSeasonContext } from "@/lib/data";
import { buildIcs } from "@/lib/ics";
import { slugify } from "@/lib/format";

export async function GET(req: Request, { params }: { params: Promise<{ team: string; season: string; matchId: string }> }) {
  const { team, season, matchId } = await params;
  const ctx = await getSeasonContext(team, season);
  const m = (await getMatches(ctx.season.id)).find((x) => x.id === matchId);
  if (!m) notFound();
  const url = new URL(`${ctx.base}/match/${m.id}`, req.url).toString();
  const body = buildIcs({ calName: ctx.team.name, teamName: ctx.team.name, url, matches: [m] });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slugify(`${ctx.team.name} vs ${m.opponent} ${m.matchDate}`)}.ics"`,
    },
  });
}
