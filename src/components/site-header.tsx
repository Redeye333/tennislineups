import Link from "next/link";
import type { SeasonContext } from "@/lib/data";
import { signOut } from "@/lib/actions";
import { NavLinks } from "./nav-links";

export function SiteHeader({ ctx }: { ctx: SeasonContext }) {
  const { team, season, person, role, isCaptain, base, seasons } = ctx;
  const member = !!role || !!person?.isAdmin;
  const links = member
    ? [
        { href: base, label: "My matches", exact: true },
        { href: `${base}/grid`, label: "Team grid" },
        ...(isCaptain ? [{ href: `${base}/manage`, label: "Manage" }] : []),
      ]
    : [];
  return (
    <header className="bg-brand-dark text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href={base} className="flex items-center gap-3 text-white no-underline">
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-white p-1">
            <img src="/brand/sawgrass-grass.png" alt="Sawgrass Country Club" className="h-full w-full object-contain" />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-lg font-bold">{team.name}</span>
            <span className="block text-sm text-[#e3f0e6]">
              {season.name}
              {!season.isCurrent && seasons.length > 1 ? " (past season)" : ""}
            </span>
          </span>
        </Link>
        {links.length > 0 && <NavLinks links={links} />}
        {person && (
          <form action={signOut} className="ml-auto flex items-center gap-2 text-sm text-[#e3f0e6]">
            <span>
              Signed in as <strong className="text-white">{person.name}</strong>
            </span>
            <input type="hidden" name="redirectTo" value={base} />
            <button className="rounded-lg px-2 py-2 text-white underline underline-offset-2 hover:bg-white/10">
              Switch
            </button>
          </form>
        )}
      </div>
    </header>
  );
}
