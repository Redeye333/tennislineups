# Sawgrass Tennis

Match schedules and availability for Sawgrass Country Club tennis teams. Players see every match, mark themselves **In / Maybe / Out**, and captains manage matches, courts, rosters and seasons.

Live: https://sawgrass-tennis.vercel.app (Vercel project `sawgrass-tennis`, deploys automatically on every push to `main`).

## How it's organized

- **Teams** (one per league) each have **seasons**. Addresses look like `/sawgrass-35/winter-2027`.
- `/sawgrass-35` always opens that team's current season; `/` lists every team and season.
- **People** are shared across teams and seasons: one name, one PIN, whatever leagues they play in.
- Starting a new season (Manage → Season) can copy the roster and captains; past seasons stay viewable.

## Sign-in

- Players pick their name and enter a 4-digit PIN. The first time, the PIN they choose becomes theirs.
- The device is remembered (a secure cookie, renewed on each visit, up to 400 days). No accounts or emails.
- A PIN only lets someone change **their own** answers. Captains can change anyone's (logged under Manage → Activity).
- 5 wrong PINs lock that name for 15 minutes. Captains can reset a PIN (Manage → Players & PINs); the player picks a new one next time.
- PINs are stored hashed (scrypt), never in plain text.

## What captains can do (Manage)

- **Matches:** add/edit opponent, date, start/end/arrive-by times, home/away, address, courts (each with its own times), "courts confirmed", and a note to the team.
- **Players & PINs:** add players (email and mobile optional, for reminders later), make captains, reset PINs, remove from a season.
- **Season:** rename, players needed per match, home club and address, start a new season, switch the current season, share link, calendar subscription link. Site admins can add another team (another league).
- **Team grid:** everyone's answers for every match; captains click a cell to change it. "Copy reminder" builds a message naming everyone who hasn't answered.
- **Calendar:** each match has "Add to calendar"; `/<team>/<season>/calendar.ics` is a subscribable feed of the whole season.

## Finishing the setup on Vercel (one time)

1. **Connect the database.** Neon's Marketplace terms need your OK, so this is the one step left for you:
   open https://vercel.com/johns-projects-d7231939/~/integrations/accept-terms/neon?source=cli and accept, or run
   ```bash
   vercel integration accept-terms neon
   ```
   then create the database and connect it to the project:
   ```bash
   vercel integration add neon --name sawgrass-tennis-db --no-claim
   ```
2. **Redeploy** so the build creates the tables: `vercel --prod`, or push any commit.
3. **Claim the site:** open https://sawgrass-tennis.vercel.app/setup. It asks for the setup code (stored in Vercel as `SETUP_CODE`), your name and PIN, and creates **Sawgrass 3.5 · Winter 2027** with you as captain and site admin.
4. Add players and matches under **Manage**, or hand over the schedule to be imported.

### Custom domain

Vercel → project `sawgrass-tennis` → Settings → Domains → add the domain and follow the DNS instructions (or `vercel domains add <domain>`). Every page keeps the same `/team/season` paths.

## Running it locally

```bash
npm install
npm run db:seed:demo   # sample Sawgrass 3.5 · Winter 2027 data in a local database (.data/)
npm run dev            # http://localhost:3000
```

`vercel env pull` writes the live database address into `.env.local`; `.env.development.local` blanks it so `npm run dev` stays on local data. Without `DATABASE_URL` the app uses a built-in local Postgres (PGlite) stored in `.data/`. The demo captain is **Tom Daly** with the PIN in `scripts/seed-demo.ts` (`DEMO_PIN`, default `1234`); other demo players choose a PIN on first sign-in. Stop `npm run dev` before re-running the seed.

## Tech

Next.js 16 (App Router, Server Actions) · Postgres via Drizzle ORM (Neon on Vercel, PGlite locally) · Tailwind CSS.

| Path | What |
| --- | --- |
| `src/db/schema.ts` | Tables: teams, seasons, people, season_members, matches, match_courts, availability, sessions, audit_log |
| `drizzle/` | SQL migrations, applied by `scripts/migrate.ts` before each build |
| `src/lib/auth.ts` | PIN hashing and remembered-device sessions |
| `src/lib/actions.ts` | Every change (sign-in, availability, matches, roster, seasons), each checking permissions |
| `src/lib/data.ts` | Read queries |
| `src/app/[team]/[season]/` | Player pages, team grid, `manage/` captain pages, calendar feeds |

Changing the schema: edit `src/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`.

## Later

- Reminders: people already have optional email/mobile fields, and the team grid knows who hasn't answered. A scheduled job (Vercel Schedules) or an agent can send nudges from that.
- Lineups: who plays which court, built from the "In" list.
