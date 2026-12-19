import Link from "next/link";
import { redirect } from "next/navigation";
import { adminExists, getSeasonContext } from "@/lib/data";
import { SiteHeader } from "@/components/site-header";
import { signOut } from "@/lib/actions";
import { firstName } from "@/lib/format";

export default async function SeasonLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ team: string; season: string }>;
}) {
  const { team, season } = await params;
  // Nobody can sign in until the site's first captain has claimed it at /setup.
  if (!(await adminExists())) redirect("/setup");
  const ctx = await getSeasonContext(team, season);
  return (
    <div className="min-h-dvh">
      <SiteHeader ctx={ctx} />
      {children}
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 pb-10 text-sm text-muted sm:px-6">
        <a href={`${ctx.base}/calendar.ics`} className="underline underline-offset-2">
          {ctx.season.name} calendar
        </a>
        <Link href="/" className="underline underline-offset-2">
          All teams and seasons
        </Link>
        {ctx.person && (
          // For a shared device: forget who this is so someone else can sign in.
          <form action={signOut} className="ml-auto">
            <input type="hidden" name="redirectTo" value={ctx.base} />
            <button className="py-2 underline underline-offset-2">Not {firstName(ctx.person.name)}? Sign out</button>
          </form>
        )}
      </footer>
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  return { title: `${ctx.team.name} · ${ctx.season.name}` };
}
