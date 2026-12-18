// Pure helpers, safe on server and client. Dates are "YYYY-MM-DD", times "HH:MM".

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, dow };
}

export function dateBlock(iso: string) {
  const { m, d, dow } = parts(iso);
  return { mon: MONTHS[m - 1].toUpperCase(), day: String(d), dow: DAYS[dow] };
}

/** "Sat, Feb 7" */
export function shortDate(iso: string) {
  const { m, d, dow } = parts(iso);
  return `${DAYS[dow]}, ${MONTHS[m - 1]} ${d}`;
}

/** "Saturday, February 7, 2027" */
export function longDate(iso: string) {
  const { y, m, d, dow } = parts(iso);
  return `${DAYS_LONG[dow]}, ${MONTHS_LONG[m - 1]} ${d}, ${y}`;
}

/** "18:30" -> "6:30 PM" */
export function time12(hhmm: string | null | undefined) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function timeRange(start: string | null | undefined, end: string | null | undefined) {
  if (!start) return "";
  if (!end) return time12(start);
  const a = time12(start);
  const b = time12(end);
  // "6:30 – 8:00 PM" when both share AM/PM
  if (a.slice(-2) === b.slice(-2)) return `${a.slice(0, -3)} – ${b}`;
  return `${a} – ${b}`;
}

/** Today's date in the team's time zone as "YYYY-MM-DD". */
export function todayIso(timeZone = process.env.NEXT_PUBLIC_TEAM_TIMEZONE || "America/New_York") {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");
}

/** "Tom Daly" -> "Tom D" */
export function shortName(name: string) {
  const bits = name.trim().split(/\s+/);
  if (bits.length < 2) return name;
  return `${bits[0]} ${bits[bits.length - 1][0]}`;
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
}

export function mapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
