"use client";

import { useFormAction } from "@/lib/use-form-action";
import { useState } from "react";
import Link from "next/link";
import { deleteMatch, saveMatch } from "@/lib/actions";

type Court = { label: string; startTime: string; endTime: string };

export type MatchFormValues = {
  id?: string;
  opponent: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  arriveBy: string;
  isHome: boolean;
  locationName: string;
  address: string;
  courtsConfirmed: boolean;
  notes: string;
  courts: Court[];
};

export function MatchForm({
  seasonId,
  initial,
  home,
  backHref,
  saved,
}: {
  seasonId: string;
  initial: MatchFormValues;
  home: { name: string; address: string };
  backHref: string;
  saved?: boolean;
}) {
  const [state, action, pending] = useFormAction(saveMatch);
  const [isHome, setIsHome] = useState(initial.isHome);
  const [courts, setCourts] = useState<Court[]>(initial.courts);
  const [start, setStart] = useState(initial.startTime);
  const [end, setEnd] = useState(initial.endTime);

  const setCourt = (i: number, patch: Partial<Court>) => setCourts((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  return (
    <div className="card flex flex-col gap-6 p-5 sm:p-7">
      <form onSubmit={action} className="flex flex-col gap-6">
        <input type="hidden" name="seasonId" value={seasonId} />
        <input type="hidden" name="id" value={initial.id ?? ""} />
        <input type="hidden" name="isHome" value={isHome ? "home" : "away"} />
        <input type="hidden" name="courts" value={JSON.stringify(courts)} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">{initial.id ? "Edit match" : "New match"}</h2>
          <div role="group" aria-label="Home or away" className="flex">
            {[true, false].map((h, i) => (
              <button
                key={String(h)}
                type="button"
                aria-pressed={isHome === h}
                onClick={() => setIsHome(h)}
                className={`min-h-11 border px-5 text-sm font-semibold ${i === 0 ? "rounded-l-xl" : "-ml-px rounded-r-xl"} ${
                  isHome === h ? "border-brand bg-brand text-white" : "border-line bg-white text-body"
                }`}
              >
                {h ? "Home" : "Away"}
              </button>
            ))}
          </div>
        </div>

        {saved && !state?.error && (
          <p role="status" className="rounded-xl bg-[#dcefe0] px-4 py-3 font-medium text-[#14532d]">
            Saved. Players see the update right away.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="label">
            Opponent
            <input name="opponent" className="field" defaultValue={initial.opponent} required />
          </label>
          <label className="label">
            Date
            <input name="matchDate" type="date" className="field" defaultValue={initial.matchDate} required />
          </label>
          <label className="label">
            Start time
            <input name="startTime" type="time" className="field" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label className="label">
            End time
            <input name="endTime" type="time" className="field" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <label className="label">
            <span>
              Arrive by <span className="font-normal text-muted">(optional)</span>
            </span>
            <input name="arriveBy" type="time" className="field" defaultValue={initial.arriveBy} />
          </label>
        </div>

        {isHome ? (
          <div className="flex flex-col gap-3 rounded-xl bg-paper p-4">
            <div className="text-sm text-body">
              Home match. Leave these blank to use the home club: <strong>{home.name || "not set"}</strong>
              {home.address ? `, ${home.address}` : ""}.
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="label">
                Location name
                <input name="locationName" className="field" defaultValue={initial.locationName} placeholder={home.name} />
              </label>
              <label className="label">
                Address
                <input name="address" className="field" defaultValue={initial.address} placeholder={home.address} />
              </label>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="label">
              Club name
              <input name="locationName" className="field" defaultValue={initial.locationName} placeholder="e.g. Oak Hill Racquet Club" />
            </label>
            <label className="label">
              Address
              <input name="address" className="field" defaultValue={initial.address} placeholder="Street, city" />
            </label>
          </div>
        )}

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold">Courts</h3>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="courtsConfirmed" defaultChecked={initial.courtsConfirmed} className="h-5 w-5 accent-brand" />
              Courts are confirmed
            </label>
          </div>
          {courts.length === 0 && (
            <p className="text-sm text-muted">{isHome ? "No courts yet. Add them once they're booked." : "Usually not needed for away matches."}</p>
          )}
          {courts.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2 sm:gap-3">
              <label className="label">
                Court
                <input className="field" value={c.label} onChange={(e) => setCourt(i, { label: e.target.value })} placeholder="3" />
              </label>
              <label className="label">
                Start
                <input type="time" className="field" value={c.startTime} onChange={(e) => setCourt(i, { startTime: e.target.value })} />
              </label>
              <label className="label">
                End
                <input type="time" className="field" value={c.endTime} onChange={(e) => setCourt(i, { endTime: e.target.value })} />
              </label>
              <button
                type="button"
                onClick={() => setCourts((cs) => cs.filter((_, j) => j !== i))}
                className="min-h-11 px-2 text-sm font-semibold text-danger"
                aria-label={`Remove court ${c.label || i + 1}`}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost self-start text-sm"
            onClick={() =>
              setCourts((cs) => [
                ...cs,
                {
                  label: cs.length && /^\d+$/.test(cs[cs.length - 1].label) ? String(Number(cs[cs.length - 1].label) + 1) : "",
                  startTime: cs[cs.length - 1]?.startTime || start,
                  endTime: cs[cs.length - 1]?.endTime || end,
                },
              ])
            }
          >
            + Add court
          </button>
        </section>

        <label className="label">
          Note to the team
          <textarea name="notes" rows={3} className="field" defaultValue={initial.notes} placeholder="e.g. Bring a new can of balls." />
        </label>

        {state?.error && (
          <p role="alert" className="font-medium text-danger">
            {state.error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-hair pt-5">
          <Link href={backHref} className="btn btn-secondary">
            Back to matches
          </Link>
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : initial.id ? "Save changes" : "Add match"}
          </button>
        </div>
      </form>

      {initial.id && (
        <form
          action={deleteMatch}
          onSubmit={(e) => {
            if (!confirm("Delete this match and everyone's answers for it? This can't be undone.")) e.preventDefault();
          }}
          className="border-t border-hair pt-4"
        >
          <input type="hidden" name="matchId" value={initial.id} />
          <button className="text-sm font-semibold text-danger underline underline-offset-2">Delete this match</button>
        </form>
      )}
    </div>
  );
}
