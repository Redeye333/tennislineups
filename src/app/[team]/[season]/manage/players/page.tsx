import { getRoster, getSeasonContext, getTeamPeopleNotInSeason } from "@/lib/data";
import { AddPlayerForm, PlayerRow } from "@/components/roster-forms";

export const metadata = { title: "Players & PINs" };

export default async function PlayersPage({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  const [roster, others] = await Promise.all([
    getRoster(ctx.season.id),
    getTeamPeopleNotInSeason(ctx.team.id, ctx.season.id),
  ]);
  const noPin = roster.filter((r) => !r.hasPin).length;
  return (
    <div className="flex flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_520px] flex-col gap-3">
        <p className="text-body">
          {roster.length} on the {ctx.season.name} roster
          {noPin ? ` · ${noPin} haven't signed in yet (they'll pick a PIN the first time)` : ""}.
        </p>
        <ul className="flex flex-col gap-2">
          {roster.map((p) => (
            <PlayerRow key={p.id} seasonId={ctx.season.id} p={p} isMe={p.id === ctx.person?.id} />
          ))}
        </ul>
      </section>
      <aside className="min-w-0 flex-[1_1_320px]">
        <AddPlayerForm seasonId={ctx.season.id} others={others} />
      </aside>
    </div>
  );
}
