"use client";

import { useFormAction } from "@/lib/use-form-action";
import { setupSite } from "@/lib/actions";

export function SetupForm({ needsCode }: { needsCode: boolean }) {
  const [state, action, pending] = useFormAction(setupSite);
  return (
    <form onSubmit={action} className="card flex flex-col gap-5 p-6">
      {needsCode && (
        <label className="label">
          Setup code
          <input name="setupCode" className="field" required autoComplete="off" />
          <span className="font-normal text-muted">Set as SETUP_CODE in Vercel. Stops anyone else from claiming the site first.</span>
        </label>
      )}
      {!needsCode && <input type="hidden" name="setupCode" value="" />}
      <fieldset className="flex flex-col gap-4">
        <legend className="eyebrow mb-3">You</legend>
        <label className="label">
          Your name
          <input name="name" className="field" required autoComplete="name" />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="label">
            4-digit PIN
            <input name="pin" className="field" inputMode="numeric" pattern="\d{4}" maxLength={4} required type="password" autoComplete="new-password" />
          </label>
          <label className="label">
            PIN again
            <input name="confirm" className="field" inputMode="numeric" pattern="\d{4}" maxLength={4} required type="password" autoComplete="new-password" />
          </label>
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-4">
        <legend className="eyebrow mb-3">Team</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="label">
            Team name
            <input name="teamName" className="field" defaultValue="Sawgrass 3.5" required />
          </label>
          <label className="label">
            Season
            <input name="seasonName" className="field" defaultValue="Winter 2027" required />
          </label>
        </div>
        <label className="label">
          Home club
          <input name="homeVenueName" className="field" defaultValue="Sawgrass Country Club" />
        </label>
        <label className="label">
          Home club address
          <input name="homeAddress" className="field" placeholder="Street, city, state" />
        </label>
      </fieldset>
      {state?.error && <p role="alert" className="font-medium text-danger">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Setting up…" : "Create team and sign me in"}
      </button>
    </form>
  );
}
