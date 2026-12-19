import { headers } from "next/headers";
import { countIn, getAvailability, getMatches, getRoster, getSeasonContext } from "@/lib/data";
import { firstName, shortDate, todayIso } from "@/lib/format";
import { SignIn } from "@/components/sign-in";
import { EditableCell, StatusChip } from "@/components/grid-cell";
import { CopyButton } from "@/components/copy-button";
import { HomeAwayBadge } from "@/components/match-bits";

export const metadata = { title: "Team grid" };

export default async function GridPage({
  params,
  searchParams,
}: {
  params: Promise<{ team: string; season: string }>;
  searchParams: Promise<{ all?: string }>;
}) {
  const { team, season } = await params;
  const { all } = await searchParams;
  const ctx = await getSeasonContext(team, season);
  const roster = await getRoster(ctx.season.id);
  if (!ctx.person || (!ctx.role && !ctx.person.isAdmin)) {
    return (
      <SignIn
        seasonId={ctx.season.id}
        players={roster.map((r) => ({ id: r.id, name: r.name, hasPin: r.hasPin, role: r.role }))}
        signedInElsewhereAs={ctx.person?.name}
      />
    );
  }

  const [allMatches, avail] = await Promise.all([getMatches(ctx.season.id), getAvailability(ctx.season.id)]);
  const today = todayIso();
  const showAll = all === "1";
  const matches = showAll ? allMatches : allMatches.filter((m) => m.matchDate >= today);
  const needed = ctx.season.playersNeeded;

  // A ready-to-paste nudge for the group chat.
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const upcoming = allMatches.filter((m) => m.matchDate >= today);
  const missing = roster.filter((p) => upcoming.some((m) => !avail[m.id]?.[p.id]));
  const nudge = missing.length
    ? `Hi ${missing.map((p) => firstName(p.name)).join(", ")}: please mark your availability for ${ctx.team.name} ${ctx.season.name}. Takes 10 seconds: ${origin}${ctx.base}`
    : "";

  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <img src="/brand/sawgrass-grass.png" alt="" className="hidden h-16 w-auto sm:block" />
          <div>
            <h1 className="font-display text-3xl font-bold">Who&apos;s available</h1>
            <p className="mt-1 text-body">
              {ctx.season.name} · {roster.length} players · {needed} needed per match
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {ctx.isCaptain && nudge && <CopyButton text={nudge} label={`Copy reminder for ${missing.length} non-responder${missing.length === 1 ? "" : "s"}`} />}
          <a href={showAll ? "?" : "?all=1"} className="btn btn-secondary text-sm">
            {showAll ? "Upcoming only" : "Include past matches"}
          </a>
        </div>
      </div>

      {matches.length === 0 ? (
        <p className="card p-5 text-body">No {showAll ? "" : "upcoming "}matches yet.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 border-b border-line bg-[#f9faf6] px-4 py-3 text-left">
                  Player
                </th>
                {matches.map((m) => (
                  <th key={m.id} scope="col" className="border-b border-line bg-[#f9faf6] px-2 py-3 text-center align-bottom font-normal">
                    <a href={`${ctx.base}/match/${m.id}`} className="block text-ink no-underline">
                      <div className="text-xs font-semibold text-muted">{shortDate(m.matchDate)}</div>
                      <div className="font-bold">{m.opponent}</div>
                      <div className="mt-1">
                        <HomeAwayBadge isHome={m.isHome} />
                      </div>
                    </a>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roster.map((p) => (
                <tr key={p.id} className={p.id === ctx.person!.id ? "bg-note" : ""}>
                  <th scope="row" className={`sticky left-0 z-10 whitespace-nowrap border-b border-hair px-4 py-2 text-left font-semibold ${p.id === ctx.person!.id ? "bg-note" : "bg-white"}`}>
                    {p.name}
                    {p.role === "captain" && <span className="ml-1 text-xs font-normal text-muted">(C)</span>}
                    {p.ntrp && <span className="ml-1.5 text-xs font-normal text-muted">{p.ntrp}</span>}
                  </th>
                  {matches.map((m) => {
                    const s = avail[m.id]?.[p.id] ?? null;
                    return (
                      <td key={m.id} className="border-b border-hair px-1.5 py-2 text-center">
                        {ctx.isCaptain ? (
                          <EditableCell matchId={m.id} personId={p.id} status={s} label={`${p.name} vs ${m.opponent}`} />
                        ) : (
                          <StatusChip status={s} />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="sticky left-0 z-10 bg-[#f9faf6] px-4 py-3 text-left">
                  Players in
                </th>
                {matches.map((m) => {
                  const n = countIn(avail[m.id]);
                  return (
                    <td key={m.id} className={`bg-[#f9faf6] px-2 py-3 text-center font-bold ${n >= needed ? "text-in" : "text-[#8a4b00]"}`}>
                      {n} / {needed}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {ctx.isCaptain && matches.length > 0 && (
        <p className="mt-3 text-sm text-muted">
          As a captain you can click any answer to change it, for example when someone texts you instead. Changes are logged.
        </p>
      )}
    </main>
  );
}
