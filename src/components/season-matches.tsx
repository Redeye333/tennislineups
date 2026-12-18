import Link from "next/link";
import { notFound } from "next/navigation";
import { countIn, getAvailability, getMatches, getRoster, type SeasonContext } from "@/lib/data";
import { todayIso } from "@/lib/format";
import { EmptySchedule, MatchCard, MatchDetailPanel } from "./match-bits";
import { SignIn } from "./sign-in";

/**
 * "My matches": the list, plus the selected match's details beside it on wide screens.
 * On a phone, the list page shows only the list and the match page only the details.
 */
export async function SeasonMatches({ ctx, selectedId }: { ctx: SeasonContext; selectedId?: string }) {
  const { season, person, role, isCaptain, base } = ctx;
  const roster = await getRoster(season.id);

  if (!person || (!role && !person.isAdmin)) {
    return (
      <SignIn
        seasonId={season.id}
        players={roster.map((r) => ({ id: r.id, name: r.name, hasPin: r.hasPin, role: r.role }))}
        signedInElsewhereAs={person?.name}
      />
    );
  }

  const [matches, avail] = await Promise.all([getMatches(season.id), getAvailability(season.id)]);
  if (selectedId && !matches.some((m) => m.id === selectedId)) notFound();

  const today = todayIso();
  const upcoming = matches.filter((m) => m.matchDate >= today);
  const past = matches.filter((m) => m.matchDate < today);
  const canAnswer = !!role;
  const mine = (id: string) => avail[id]?.[person.id] ?? null;
  const answered = upcoming.filter((m) => mine(m.id)).length;
  const selected = matches.find((m) => m.id === selectedId) ?? upcoming[0] ?? past[past.length - 1];
  const showingDetailOnly = !!selectedId;

  const card = (m: (typeof matches)[number]) => (
    <li key={m.id}>
      <MatchCard
        m={m}
        href={`${base}/match/${m.id}`}
        selected={m.id === selected?.id}
        inCount={countIn(avail[m.id])}
        needed={season.playersNeeded}
        myStatus={mine(m.id)}
        canAnswer={canAnswer}
      />
    </li>
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pt-5 pb-12 sm:px-6 sm:pt-7">
      <div className={`mb-5 flex flex-wrap items-end justify-between gap-3 ${showingDetailOnly ? "hidden lg:flex" : ""}`}>
        <div className="flex items-center gap-4">
          <img src="/brand/sawgrass-grass.png" alt="" className="hidden h-16 w-auto sm:block" />
          <div>
            <h1 className="font-display text-3xl font-bold">My matches</h1>
            <p className="mt-1 text-body">Tap In, Maybe or Out for each match. Change it any time.</p>
          </div>
        </div>
        {canAnswer && upcoming.length > 0 && (
          <span className="rounded-full bg-grass px-3.5 py-2 text-sm font-semibold text-ink">
            {answered} of {upcoming.length} answered
          </span>
        )}
      </div>

      {showingDetailOnly && (
        <Link href={base} className="mb-3 inline-block py-2 font-semibold text-brand lg:hidden">
          ‹ My matches
        </Link>
      )}

      {matches.length === 0 ? (
        <EmptySchedule isCaptain={isCaptain} base={base} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section
            aria-label="Matches"
            className={`min-w-0 flex-[999_1_560px] flex-col gap-2.5 ${showingDetailOnly ? "hidden lg:flex" : "flex"}`}
          >
            {upcoming.length > 0 ? (
              <ul className="flex flex-col gap-2.5">{upcoming.map(card)}</ul>
            ) : (
              <p className="card p-4 text-body">No more matches this season.</p>
            )}
            {past.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer py-2 font-semibold text-brand">Past matches ({past.length})</summary>
                <ul className="mt-2 flex flex-col gap-2.5 opacity-80">{[...past].reverse().map(card)}</ul>
              </details>
            )}
          </section>
          {selected && (
            <aside
              aria-label="Match details"
              className={`card min-w-0 flex-[1_1_340px] p-5 sm:p-6 lg:sticky lg:top-4 ${showingDetailOnly ? "block" : "hidden lg:block"}`}
            >
              <MatchDetailPanel
                m={selected}
                roster={roster}
                avail={avail[selected.id] ?? {}}
                needed={season.playersNeeded}
                myStatus={mine(selected.id)}
                canAnswer={canAnswer}
                icsHref={`${base}/match/${selected.id}/calendar`}
              />
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
