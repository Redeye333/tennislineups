import Link from "next/link";
import { getRoster, getSeasonContext } from "@/lib/data";
import { SignIn } from "@/components/sign-in";
import { NavTabs } from "@/components/nav-tabs";

export default async function ManageLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ team: string; season: string }>;
}) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  if (!ctx.person) {
    const roster = await getRoster(ctx.season.id);
    return <SignIn seasonId={ctx.season.id} players={roster.map((r) => ({ id: r.id, name: r.name, hasPin: r.hasPin, role: r.role }))} />;
  }
  if (!ctx.isCaptain) {
    return (
      <main className="mx-auto max-w-md px-6 py-12 text-center">
        <h1 className="font-display text-2xl font-bold">Captains only</h1>
        <p className="mt-2 text-body">This part of the site is for the team&apos;s captains.</p>
        <Link href={ctx.base} className="btn btn-primary mt-5">
          Back to my matches
        </Link>
      </main>
    );
  }
  const m = `${ctx.base}/manage`;
  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Manage</h1>
        <NavTabs
          links={[
            { href: `${m}/matches`, label: "Matches" },
            { href: `${m}/players`, label: "Players & PINs" },
            { href: `${m}/season`, label: "Season" },
            { href: `${m}/activity`, label: "Activity" },
          ]}
        />
      </div>
      {children}
    </main>
  );
}
