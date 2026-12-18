import { getSeasonContext } from "@/lib/data";
import { SiteHeader } from "@/components/site-header";

export default async function SeasonLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ team: string; season: string }>;
}) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  return (
    <div className="min-h-dvh">
      <SiteHeader ctx={ctx} />
      {children}
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  return { title: `${ctx.team.name} · ${ctx.season.name}` };
}
