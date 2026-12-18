import Link from "next/link";
import { countIn, getAvailability, getMatches, getSeasonContext } from "@/lib/data";
import { shortDate, timeRange, todayIso } from "@/lib/format";
import { HomeAwayBadge } from "@/components/match-bits";

export const metadata = { title: "Manage matches" };

export default async function ManageMatches({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  const [matches, avail] = await Promise.all([getMatches(ctx.season.id), getAvailability(ctx.season.id)]);
  const today = todayIso();
  const m = `${ctx.base}/manage/matches`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body">
          {matches.length} match{matches.length === 1 ? "" : "es"} in {ctx.season.name}. Click one to edit times, address and courts.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href={`${ctx.base}/calendar.ics`} className="btn btn-secondary text-sm">
            Season calendar (.ics)
          </a>
          <Link href={`${m}/new`} className="btn btn-primary">
            + Add match
          </Link>
        </div>
      </div>
      {matches.length === 0 ? (
        <div className="card p-6 text-body">No matches yet. Add the first one.</div>
      ) : (
        <ul className="flex flex-col gap-2">
          {matches.map((x) => (
            <li key={x.id}>
              <Link
                href={`${m}/${x.id}`}
                className={`card flex flex-wrap items-center gap-x-5 gap-y-2 p-4 text-ink no-underline hover:outline-2 hover:outline-brand/40 ${x.matchDate < today ? "opacity-70" : ""}`}
              >
                <span className="w-28 font-semibold">{shortDate(x.matchDate)}</span>
                <span className="flex min-w-48 flex-1 items-center gap-2">
                  <HomeAwayBadge isHome={x.isHome} />
                  <span className="font-semibold">vs {x.opponent}</span>
                </span>
                <span className="w-40 text-sm text-body">{timeRange(x.startTime, x.endTime)}</span>
                <span className="w-40 text-sm">
                  {x.courts.length ? (
                    <span className={x.courtsConfirmed ? "text-in" : "text-body"}>
                      {x.courts.length} court{x.courts.length === 1 ? "" : "s"} {x.courtsConfirmed ? "confirmed" : "tentative"}
                    </span>
                  ) : x.isHome ? (
                    <span className="font-semibold text-[#8a4b00]">Courts not booked</span>
                  ) : (
                    <span className="text-muted">Away</span>
                  )}
                </span>
                <span className="w-20 text-sm font-semibold">
                  {countIn(avail[x.id])} / {ctx.season.playersNeeded} in
                </span>
                <span aria-hidden="true" className="text-muted">
                  Edit ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
