import type { MatchWithCourts } from "./data";
import { timeRange } from "./format";

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function stamp(date: string, hhmm: string) {
  return `${date.replace(/-/g, "")}T${hhmm.replace(":", "")}00`;
}

function addMinutes(hhmm: string, mins: number) {
  const [h, m] = hhmm.split(":").map(Number);
  const t = Math.min(h * 60 + m + mins, 23 * 60 + 59);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** An iCalendar file. Times are "floating" (local to wherever the match is). */
export function buildIcs(opts: { calName: string; teamName: string; url: string; matches: MatchWithCourts[] }) {
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sawgrass Tennis//Availability//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(opts.calName)}`,
  ];
  for (const m of opts.matches) {
    const end = m.endTime ?? addMinutes(m.startTime, 90);
    const courts = m.courts.length
      ? `Courts: ${m.courts.map((c) => `${c.label}${c.startTime ? ` (${timeRange(c.startTime, c.endTime)})` : ""}`).join(", ")}`
      : "";
    const desc = [m.isHome ? "Home match" : "Away match", courts, m.notes, opts.url].filter(Boolean).join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${m.id}@sawgrass-tennis`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(m.matchDate, m.arriveBy ?? m.startTime)}`,
      `DTEND:${stamp(m.matchDate, end)}`,
      `SUMMARY:${esc(`${opts.teamName} ${m.isHome ? "vs" : "at"} ${m.opponent}`)}`,
      `LOCATION:${esc([m.locationName, m.address].filter(Boolean).join(", "))}`,
      `DESCRIPTION:${esc(desc)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  // Fold long lines per RFC 5545.
  return lines
    .map((l) => (l.length <= 74 ? l : l.match(/.{1,73}/g)!.join("\r\n ")))
    .join("\r\n");
}
