"use client";

import { useFormAction } from "@/lib/use-form-action";
import { addPlayer, removeFromSeason, resetPin, updatePlayer } from "@/lib/actions";
import type { RosterEntry } from "@/lib/data";

export function AddPlayerForm({ seasonId, others }: { seasonId: string; others: { id: string; name: string }[] }) {
  const [state, action, pending] = useFormAction(addPlayer);
  const [state2, action2, pending2] = useFormAction(addPlayer);
  return (
    <div className="card flex flex-col gap-5 p-5">
      <h2 className="font-display text-lg font-bold">Add a player</h2>
      <form onSubmit={action} className="flex flex-col gap-3" key={state?.ok}>
        <input type="hidden" name="seasonId" value={seasonId} />
        <div className="grid grid-cols-[1fr_88px] gap-3">
          <label className="label">
            Name
            <input name="name" className="field" required autoComplete="off" />
          </label>
          <label className="label">
            NTRP
            <input name="ntrp" className="field" inputMode="decimal" placeholder="3.5" />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="label">
            <span>
              Email <span className="font-normal text-muted">(optional, for reminders)</span>
            </span>
            <input name="email" type="email" className="field" autoComplete="off" />
          </label>
          <label className="label">
            <span>
              Mobile <span className="font-normal text-muted">(optional)</span>
            </span>
            <input name="phone" type="tel" className="field" autoComplete="off" />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="role" value="captain" className="h-5 w-5 accent-brand" /> Captain
        </label>
        {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm font-medium text-in">{state.ok}</p>}
        <button className="btn btn-primary self-start" disabled={pending}>
          {pending ? "Adding…" : "Add player"}
        </button>
      </form>
      {others.length > 0 && (
        <form onSubmit={action2} className="flex flex-col gap-3 border-t border-hair pt-4">
          <input type="hidden" name="seasonId" value={seasonId} />
          <label className="label">
            Or add someone from another season
            <select name="existingPersonId" className="field" required defaultValue="">
              <option value="" disabled>
                Choose a player
              </option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          {state2?.error && <p role="alert" className="text-sm font-medium text-danger">{state2.error}</p>}
          {state2?.ok && <p role="status" className="text-sm font-medium text-in">{state2.ok}</p>}
          <button className="btn btn-secondary self-start" disabled={pending2}>
            Add to this season
          </button>
        </form>
      )}
    </div>
  );
}

export function PlayerRow({ seasonId, p, isMe }: { seasonId: string; p: RosterEntry; isMe: boolean }) {
  const [state, action, pending] = useFormAction(updatePlayer);
  const locked = p.lockedUntil && new Date(p.lockedUntil) > new Date();
  return (
    <li className="card">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 p-4">
          <span className="min-w-40 flex-1 font-semibold">
            {p.name}
            {isMe && <span className="ml-1 font-normal text-muted">(you)</span>}
          </span>
          {p.ntrp && <span className="w-10 text-sm text-muted">{p.ntrp}</span>}
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.role === "captain" ? "bg-grass text-grass-ink" : "bg-mist text-body"}`}>
            {p.role === "captain" ? "Captain" : "Player"}
          </span>
          <span className={`w-32 text-sm ${locked ? "font-semibold text-danger" : p.hasPin ? "text-in" : "text-muted"}`}>
            {locked ? "Locked out" : p.hasPin ? "PIN set" : "No PIN yet"}
          </span>
          <span className="text-sm text-brand group-open:hidden">Edit ›</span>
          <span className="hidden text-sm text-brand group-open:inline">Close</span>
        </summary>
        <div className="flex flex-col gap-4 border-t border-hair p-4">
          <form onSubmit={action} className="flex flex-col gap-3">
            <input type="hidden" name="seasonId" value={seasonId} />
            <input type="hidden" name="personId" value={p.id} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_80px_2fr_1.5fr]">
              <label className="label">
                Name
                <input name="name" className="field" defaultValue={p.name} required />
              </label>
              <label className="label">
                NTRP
                <input name="ntrp" className="field" inputMode="decimal" defaultValue={p.ntrp ?? ""} />
              </label>
              <label className="label">
                Email
                <input name="email" type="email" className="field" defaultValue={p.email ?? ""} />
              </label>
              <label className="label">
                Mobile
                <input name="phone" type="tel" className="field" defaultValue={p.phone ?? ""} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                name="role"
                value="captain"
                defaultChecked={p.role === "captain"}
                disabled={isMe}
                className="h-5 w-5 accent-brand"
              />
              Captain {isMe && <span className="font-normal text-muted">(you can&apos;t remove your own captain role)</span>}
            </label>
            {isMe && p.role === "captain" && <input type="hidden" name="role" value="captain" />}
            {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
            {state?.ok && <p role="status" className="text-sm font-medium text-in">{state.ok}</p>}
            <button className="btn btn-primary self-start" disabled={pending}>
              Save
            </button>
          </form>
          <div className="flex flex-wrap gap-2 border-t border-hair pt-4">
            <form
              action={resetPin}
              onSubmit={(e) => {
                if (!confirm(`Reset ${p.name}'s PIN? They'll choose a new one next time they sign in, and be signed out on every device.`))
                  e.preventDefault();
              }}
            >
              <input type="hidden" name="seasonId" value={seasonId} />
              <input type="hidden" name="personId" value={p.id} />
              <button className="btn btn-secondary text-sm" disabled={!p.hasPin && !locked}>
                Reset PIN
              </button>
            </form>
            {!isMe && (
              <form
                action={removeFromSeason}
                onSubmit={(e) => {
                  if (!confirm(`Remove ${p.name} from this season? Their answers for this season's matches are deleted too.`)) e.preventDefault();
                }}
              >
                <input type="hidden" name="seasonId" value={seasonId} />
                <input type="hidden" name="personId" value={p.id} />
                <button className="btn text-sm text-danger">Remove from season</button>
              </form>
            )}
          </div>
        </div>
      </details>
    </li>
  );
}
