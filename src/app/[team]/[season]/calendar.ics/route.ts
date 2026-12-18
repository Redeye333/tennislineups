import { getMatches, getSeasonContext } from "@/lib/data";
import { buildIcs } from "@/lib/ics";

/** The whole season as a calendar people can subscribe to. */
export async function GET(req: Request, { params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  const matches = await getMatches(ctx.season.id);
  const url = new URL(ctx.base, req.url).toString();
  const body = buildIcs({ calName: `${ctx.team.name} · ${ctx.season.name}`, teamName: ctx.team.name, url, matches });
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
}
