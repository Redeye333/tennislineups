"use client";

import { useActionState } from "react";
import { createSeason, createTeam, updateSeason } from "@/lib/actions";

function Msg({ state }: { state?: { error?: string; ok?: string } }) {
  if (state?.error) return <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>;
  if (state?.ok) return <p role="status" className="text-sm font-medium text-in">{state.ok}</p>;
  return null;
}

export function SeasonSettingsForm(props: {
  seasonId: string;
  name: string;
  playersNeeded: number;
  teamName: string;
  homeVenueName: string;
  homeAddress: string;
}) {
  const [state, action, pending] = useActionState(updateSeason, undefined);
  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      <h2 className="font-display text-lg font-bold">Season settings</h2>
      <input type="hidden" name="seasonId" value={props.seasonId} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="label">
          Team name
          <input name="teamName" className="field" defaultValue={props.teamName} required />
        </label>
        <label className="label">
          Season name
          <input name="name" className="field" defaultValue={props.name} required />
        </label>
        <label className="label">
          Players needed per match
          <input name="playersNeeded" type="number" min={1} max={30} className="field" defaultValue={props.playersNeeded} required />
        </label>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="label">
          Home club
          <input name="homeVenueName" className="field" defaultValue={props.homeVenueName} />
        </label>
        <label className="label">
          Home club address
          <input name="homeAddress" className="field" defaultValue={props.homeAddress} placeholder="Street, city, state" />
        </label>
      </div>
      <p className="text-sm text-muted">Renaming doesn&apos;t change the page address, so links people already have keep working.</p>
      <Msg state={state} />
      <button className="btn btn-primary self-start" disabled={pending}>
        Save
      </button>
    </form>
  );
}

export function NewSeasonForm({ seasonId }: { seasonId: string }) {
  const [state, action, pending] = useActionState(createSeason, undefined);
  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      <h2 className="font-display text-lg font-bold">Start a new season</h2>
      <input type="hidden" name="seasonId" value={seasonId} />
      <label className="label">
        Season name
        <input name="name" className="field" placeholder="e.g. Summer 2027" required />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="copyRoster" defaultChecked className="h-5 w-5 accent-brand" /> Copy this season&apos;s roster and captains
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="makeCurrent" defaultChecked className="h-5 w-5 accent-brand" /> Make it the current season
      </label>
      <p className="text-sm text-muted">Players keep their PINs. Past seasons stay viewable.</p>
      <Msg state={state} />
      <button className="btn btn-primary self-start" disabled={pending}>
        Create season
      </button>
    </form>
  );
}

export function NewTeamForm() {
  const [state, action, pending] = useActionState(createTeam, undefined);
  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      <h2 className="font-display text-lg font-bold">Add another team</h2>
      <p className="text-sm text-muted">For another league at the club. Each team gets its own address, roster and seasons. Site admins only.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="label">
          Team name
          <input name="teamName" className="field" placeholder="e.g. Sawgrass 40" required />
        </label>
        <label className="label">
          First season
          <input name="seasonName" className="field" placeholder="e.g. Winter 2027" required />
        </label>
        <label className="label">
          <span>
            Page address <span className="font-normal text-muted">(optional)</span>
          </span>
          <input name="slug" className="field" placeholder="sawgrass-40" />
        </label>
        <label className="label">
          Home club
          <input name="homeVenueName" className="field" defaultValue="Sawgrass Country Club" />
        </label>
      </div>
      <label className="label">
        Home club address
        <input name="homeAddress" className="field" />
      </label>
      <Msg state={state} />
      <button className="btn btn-secondary self-start" disabled={pending}>
        Create team
      </button>
    </form>
  );
}
