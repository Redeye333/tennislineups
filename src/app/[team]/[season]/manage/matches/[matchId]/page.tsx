import { notFound } from "next/navigation";
import { getMatches, getSeasonContext } from "@/lib/data";
import { MatchForm } from "@/components/match-form";

export const metadata = { title: "Edit match" };

export default async function EditMatch({
  params,
  searchParams,
}: {
  params: Promise<{ team: string; season: string; matchId: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { team, season, matchId } = await params;
  const { saved } = await searchParams;
  const ctx = await getSeasonContext(team, season);
  const m = (await getMatches(ctx.season.id)).find((x) => x.id === matchId);
  if (!m) notFound();
  return (
    <MatchForm
      key={`${m.id}-${m.updatedAt.getTime()}`}
      seasonId={ctx.season.id}
      home={{ name: ctx.team.homeVenueName, address: ctx.team.homeAddress }}
      backHref={`${ctx.base}/manage/matches`}
      saved={saved === "1"}
      initial={{
        id: m.id,
        opponent: m.opponent,
        matchDate: m.matchDate,
        startTime: m.startTime,
        endTime: m.endTime ?? "",
        arriveBy: m.arriveBy ?? "",
        isHome: m.isHome,
        locationName: m.locationName === ctx.team.homeVenueName && m.isHome ? "" : m.locationName,
        address: m.address === ctx.team.homeAddress && m.isHome ? "" : m.address,
        courtsConfirmed: m.courtsConfirmed,
        notes: m.notes,
        courts: m.courts.map((c) => ({ label: c.label, startTime: c.startTime ?? "", endTime: c.endTime ?? "" })),
      }}
    />
  );
}
