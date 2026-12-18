import { getMatches, getRecentActivity, getRoster, getSeasonContext } from "@/lib/data";
import { shortDate } from "@/lib/format";

export const metadata = { title: "Activity" };

const ACTIONS: Record<string, string> = {
  "pin.created": "set their PIN",
  "pin.reset": "reset a PIN",
  "match.created": "added a match",
  "match.updated": "updated a match",
  "match.deleted": "deleted a match",
  "roster.added": "added a player",
  "roster.updated": "updated a player",
  "roster.removed": "removed a player",
  "season.updated": "changed season settings",
  "season.created": "started this season",
  "season.made_current": "made this the current season",
  "team.created": "created the team",
  "site.setup": "set up the site",
  "availability.set_for_player": "changed a player's answer",
};

export default async function ActivityPage({ params }: { params: Promise<{ team: string; season: string }> }) {
  const { team, season } = await params;
  const ctx = await getSeasonContext(team, season);
  const [rows, roster, matches] = await Promise.all([
    getRecentActivity(ctx.season.id, 100),
    getRoster(ctx.season.id),
    getMatches(ctx.season.id),
  ]);
  const nameOf = new Map(roster.map((r) => [r.id, r.name]));
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: process.env.NEXT_PUBLIC_TEAM_TIMEZONE || "America/New_York",
  });

  function detail(action: string, d: Record<string, unknown>) {
    const who = typeof d.personId === "string" ? nameOf.get(d.personId) ?? "a former player" : null;
    const vs = typeof d.opponent === "string" ? `vs ${d.opponent}` : "";
    const date = typeof d.date === "string" ? shortDate(d.date) : "";
    if (action === "availability.set_for_player") return `${who}: ${d.status ?? "cleared"} for ${vs} (${date})`;
    if (action.startsWith("match.")) return `${vs}, ${date}`;
    if (action.startsWith("roster.") || action === "pin.reset") return who ?? (typeof d.name === "string" ? d.name : "");
    return "";
  }

  return (
    <div className="card overflow-hidden">
      {rows.length === 0 ? (
        <p className="p-5 text-body">Nothing yet.</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap gap-x-4 gap-y-1 border-b border-hair px-5 py-3 last:border-0">
              <span className="w-36 text-sm text-muted">{fmt.format(r.createdAt)}</span>
              <span className="flex-1">
                <strong>{r.actor ?? "Someone"}</strong> {ACTIONS[r.action] ?? r.action}
                {(() => {
                  const d = detail(r.action, r.details);
                  return d ? <span className="text-body"> · {d}</span> : null;
                })()}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-hair px-5 py-3 text-sm text-muted">
        Players changing their own answers aren&apos;t listed here; the team grid always shows the latest. {matches.length} matches this season.
      </p>
    </div>
  );
}
