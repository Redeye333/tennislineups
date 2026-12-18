import Link from "next/link";
import { headers } from "next/headers";
import { getSeasonContext } from "@/lib/data";
import { makeSeasonCurrent } from "@/lib/actions";
import { NewSeasonForm, NewTeamForm, SeasonSettingsForm } from "@/components/season-forms";
import { CopyButton } from "@/components/copy-button";

export const metadata = { title: "Season" };

export default async function SeasonSettingsPage({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const teamLink = `${origin}/${ctx.team.slug}`;
  const calLink = `${origin}${ctx.base}/calendar.ics`.replace(/^https?:/, "webcal:");

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
        <SeasonSettingsForm
          seasonId={ctx.season.id}
          name={ctx.season.name}
          playersNeeded={ctx.season.playersNeeded}
          teamName={ctx.team.name}
          homeVenueName={ctx.team.homeVenueName}
          homeAddress={ctx.team.homeAddress}
        />
        <section className="card flex flex-col gap-3 p-5">
          <h2 className="font-display text-lg font-bold">Share with the team</h2>
          <p className="text-sm text-body">This link always opens the current season:</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-lg bg-mist px-3 py-2 text-sm">{teamLink}</code>
            <CopyButton text={teamLink} label="Copy link" />
          </div>
          <p className="text-sm text-body">Calendar subscription, so matches show up in people&apos;s phone calendars and stay updated:</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="max-w-full truncate rounded-lg bg-mist px-3 py-2 text-sm">{calLink}</code>
            <CopyButton text={calLink} label="Copy" />
          </div>
        </section>
      </div>
      <div className="flex flex-col gap-5">
        <section className="card flex flex-col gap-3 p-5">
          <h2 className="font-display text-lg font-bold">{ctx.team.name} seasons</h2>
          <ul className="flex flex-col gap-2">
            {ctx.seasons.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hair px-3 py-2">
                <Link href={`/${ctx.team.slug}/${s.slug}/manage/season`} className="font-semibold">
                  {s.name}
                </Link>
                {s.isCurrent ? (
                  <span className="rounded-full bg-grass px-2.5 py-1 text-xs font-semibold text-grass-ink">Current</span>
                ) : (
                  s.id === ctx.season.id && (
                    <form action={makeSeasonCurrent}>
                      <input type="hidden" name="seasonId" value={s.id} />
                      <button className="btn btn-secondary min-h-9 text-sm">Make current</button>
                    </form>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
        <NewSeasonForm seasonId={ctx.season.id} />
        {ctx.person?.isAdmin && <NewTeamForm />}
      </div>
    </div>
  );
}
