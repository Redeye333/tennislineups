import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { adminExists, getTeamsWithSeasons } from "@/lib/data";

export default async function Home() {
  await connection(); // always read fresh from the database
  if (!(await adminExists())) redirect("/setup");
  const teams = await getTeamsWithSeasons();

  return (
    <div className="min-h-dvh">
      <header className="bg-brand-dark text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-6 py-10">
          <img
            src="/brand/sawgrass-badge.png"
            alt="Sawgrass Country Club"
            className="h-20 w-auto rounded-md border-2 border-white/90"
          />
          <div>
            <h1 className="font-display text-3xl font-bold leading-tight">Sawgrass Tennis</h1>
            <p className="mt-1 text-[#e3f0e6]">Schedules and availability for every team.</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-8">
        <h2 className="eyebrow mb-3">Teams</h2>
        {teams.length === 0 ? (
          <p className="text-body">No teams yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {teams.map(({ team, current, seasons }) => (
              <li key={team.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-display text-xl font-bold">{team.name}</div>
                    <div className="text-sm text-muted">
                      {current ? current.name : "No season yet"}
                      {seasons.length > 1 ? ` · ${seasons.length} seasons` : ""}
                    </div>
                  </div>
                  {current && (
                    <Link href={`/${team.slug}/${current.slug}`} className="btn btn-primary">
                      Open {current.name}
                    </Link>
                  )}
                </div>
                {seasons.length > 1 && (
                  <div className="mt-3 flex flex-wrap gap-2 text-sm">
                    {seasons
                      .filter((s) => s.id !== current?.id)
                      .map((s) => (
                        <Link key={s.id} href={`/${team.slug}/${s.slug}`} className="rounded-full bg-mist px-3 py-1.5 text-brand">
                          {s.name}
                        </Link>
                      ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
