import Link from "next/link";
import type { MatchWithCourts, RosterEntry } from "@/lib/data";
import type { Status } from "@/db/schema";
import { dateBlock, longDate, mapsUrl, shortName, time12, timeRange } from "@/lib/format";
import { AvailabilityButtons } from "./availability-buttons";

export function HomeAwayBadge({ isHome }: { isHome: boolean }) {
  return (
    <span
      className={`rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide ${
        isHome ? "bg-grass text-grass-ink" : "bg-away text-away-ink"
      }`}
    >
      {isHome ? "HOME" : "AWAY"}
    </span>
  );
}

export function DateBlock({ iso }: { iso: string }) {
  const b = dateBlock(iso);
  return (
    <div className="w-14 flex-none rounded-xl bg-mist py-1.5 text-center">
      <div className="text-[11px] font-bold tracking-wide text-brand">{b.mon}</div>
      <div className="font-display text-[22px] font-bold leading-tight">{b.day}</div>
      <div className="text-[11px] text-muted">{b.dow}</div>
    </div>
  );
}

export function placeShort(m: MatchWithCourts) {
  return m.locationName || (m.isHome ? "Home" : "Away");
}

/** One match in the "My matches" list. */
export function MatchCard({
  m,
  href,
  selected,
  inCount,
  needed,
  myStatus,
  canAnswer,
}: {
  m: MatchWithCourts;
  href: string;
  selected?: boolean;
  inCount: number;
  needed: number;
  myStatus: Status | null;
  canAnswer: boolean;
}) {
  return (
    <div
      className={`card flex flex-wrap items-center gap-x-4 gap-y-3 p-3.5 sm:p-4 ${
        selected ? "lg:outline-2 lg:-outline-offset-2 lg:outline-brand" : ""
      }`}
    >
      <Link href={href} scroll={false} className="flex min-w-0 flex-[1_1_260px] items-center gap-3.5 text-ink no-underline">
        <DateBlock iso={m.matchDate} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <HomeAwayBadge isHome={m.isHome} />
            <span className="truncate text-[17px] font-semibold">vs {m.opponent}</span>
          </div>
          <div className="mt-0.5 truncate text-sm text-body">
            {timeRange(m.startTime, m.endTime)} · {placeShort(m)}
          </div>
          <div className="mt-0.5 text-[13px] text-muted">
            {inCount} of {needed} in
            {canAnswer && !myStatus ? " · you haven't answered" : ""}
          </div>
        </div>
        <span aria-hidden="true" className="text-xl text-[#8a968d] lg:hidden">
          ›
        </span>
      </Link>
      {canAnswer && (
        <div className="w-full sm:w-auto">
          <AvailabilityButtons
            matchId={m.id}
            status={myStatus}
            label={`My availability vs ${m.opponent} on ${m.matchDate}`}
            wide
          />
        </div>
      )}
    </div>
  );
}

const CHIP: Record<Status | "none", string> = {
  in: "bg-in text-white",
  maybe: "bg-maybe text-maybe-ink",
  out: "bg-hair text-body",
  none: "bg-white text-body border border-dashed border-[#8a968d]",
};

/** Everything a player needs to know about one match. */
export function MatchDetailPanel({
  m,
  roster,
  avail,
  needed,
  myStatus,
  canAnswer,
  icsHref,
}: {
  m: MatchWithCourts;
  roster: RosterEntry[];
  avail: Record<string, Status>;
  needed: number;
  myStatus: Status | null;
  canAnswer: boolean;
  icsHref: string;
}) {
  const order: Record<Status | "none", number> = { in: 0, maybe: 1, none: 2, out: 3 };
  const people = roster
    .map((p) => ({ p, s: (avail[p.id] ?? "none") as Status | "none" }))
    .sort((a, b) => order[a.s] - order[b.s] || a.p.name.localeCompare(b.p.name));
  const inCount = people.filter((x) => x.s === "in").length;
  const where = [m.locationName, m.address].filter(Boolean).join(", ");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <div>
          <HomeAwayBadge isHome={m.isHome} />
        </div>
        <h2 className="font-display text-2xl font-bold">vs {m.opponent}</h2>
        <div className="text-[15px]">
          {longDate(m.matchDate)} · {timeRange(m.startTime, m.endTime)}
        </div>
        {m.arriveBy && <div className="text-sm text-muted">Arrive by {time12(m.arriveBy)}</div>}
      </div>

      {canAnswer && (
        <div className="flex flex-col gap-2">
          <div className="eyebrow">Your answer</div>
          <AvailabilityButtons matchId={m.id} status={myStatus} label={`My availability vs ${m.opponent}`} wide />
        </div>
      )}

      <section className="flex flex-col gap-2">
        <div className="eyebrow">Where</div>
        {where ? <div className="text-[15px] leading-snug">{where}</div> : <div className="text-muted">Location to be confirmed</div>}
        <div className="flex gap-2">
          {m.address && (
            <a href={mapsUrl(where)} target="_blank" rel="noreferrer" className="btn btn-primary flex-1 text-sm">
              Directions
            </a>
          )}
          <a href={icsHref} className="btn flex-1 bg-mist text-sm text-brand">
            Add to calendar
          </a>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <div className="eyebrow">Courts{m.courts.length ? ` · ${timeRange(m.startTime, m.endTime)}` : ""}</div>
          {m.courts.length > 0 && (
            <div className={`text-xs font-semibold ${m.courtsConfirmed ? "text-in" : "text-muted"}`}>
              {m.courtsConfirmed ? "Confirmed" : "Tentative"}
            </div>
          )}
        </div>
        {m.courts.length === 0 ? (
          <div className="text-sm text-body">
            {m.isHome ? "Not booked yet. Check back closer to the match." : "Their courts, assigned on arrival."}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {m.courts.map((c) => (
              <div key={c.id} className="rounded-xl border border-line p-2.5 text-center">
                <div className="font-display text-xl font-bold">{c.label}</div>
                {(c.startTime && c.startTime !== m.startTime) || (c.endTime && c.endTime !== m.endTime) ? (
                  <div className="text-xs text-muted">{timeRange(c.startTime ?? m.startTime, c.endTime ?? m.endTime)}</div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <div className="eyebrow">Who&apos;s in</div>
          <div className={`text-sm font-semibold ${inCount >= needed ? "text-in" : ""}`}>
            {inCount} in · need {needed}
          </div>
        </div>
        <ul className="flex flex-wrap gap-1.5 text-[13px]">
          {people.map(({ p, s }) => (
            <li key={p.id} className={`rounded-full px-2.5 py-1 ${CHIP[s]}`}>
              {s === "in" ? "✓ " : s === "maybe" ? "? " : s === "out" ? "✕ " : "No reply: "}
              {shortName(p.name)}
            </li>
          ))}
        </ul>
      </section>

      {m.notes && (
        <section className="rounded-xl border border-note-line bg-note p-3.5">
          <div className="eyebrow">Captain&apos;s note</div>
          <p className="mt-1 whitespace-pre-line text-[15px] leading-snug">{m.notes}</p>
        </section>
      )}
    </div>
  );
}

export function EmptySchedule({ isCaptain, base }: { isCaptain: boolean; base: string }) {
  return (
    <div className="card flex flex-col items-start gap-3 p-6">
      <h2 className="font-display text-xl font-bold">No matches yet</h2>
      <p className="text-body">
        {isCaptain ? "Add the season's matches and they'll show up here for everyone." : "The captains haven't added this season's matches yet."}
      </p>
      {isCaptain && (
        <Link href={`${base}/manage/matches/new`} className="btn btn-primary">
          + Add a match
        </Link>
      )}
    </div>
  );
}
