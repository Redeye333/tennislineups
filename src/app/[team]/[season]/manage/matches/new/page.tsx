import { getSeasonContext } from "@/lib/data";
import { MatchForm } from "@/components/match-form";

export const metadata = { title: "New match" };

export default async function NewMatch({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  return (
    <MatchForm
      seasonId={ctx.season.id}
      home={{ name: ctx.team.homeVenueName, address: ctx.team.homeAddress }}
      backHref={`${ctx.base}/manage/matches`}
      initial={{
        opponent: "",
        matchDate: "",
        startTime: "18:30",
        endTime: "20:00",
        arriveBy: "",
        isHome: true,
        locationName: "",
        address: "",
        courtsConfirmed: false,
        notes: "",
        courts: [],
      }}
    />
  );
}
