import { redirect } from "next/navigation";

export default async function ManageIndex({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  redirect(`/${team}/${season}/manage/matches`);
}
