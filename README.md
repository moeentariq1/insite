# Insite

Every PB attempt, lined up. Bests from 1k to the marathon, or any distance you type,
how they have moved over time, and any two runs side by side, km by km.

Phone-first, with a real desktop layout. Built with Next.js 16 and the Strava API.

## Three ways in

1. **Try the sample.** Open the site and press "Try with sample data". A made-up runner with
   six months of runs, no account needed.
2. **Connect Strava** on the hosted site. Strava currently limits a new API app to a handful
   of athletes, so this is open to a few people at a time.
3. **Run your own copy** with your own Strava API app (below). Takes about five minutes.

## What it does

| Screen | Answers |
|---|---|
| Home | How did my latest run compare with the last similar one? Did it set a best? Am I running more than usual this week? |
| Bests (per distance) | Every attempt at 5k (or 1k, 10k, half), ranked, including the fastest 5k inside a longer run. Progression chart, filters by period, route, race, heat. |
| Compare | Two runs lined up by distance: who was ahead where, km splits, and two lights racing along the route. A bracket on the km splits picks any stretch of whole km to compare, the same km of both runs or a different stretch of each. |
| Runs, run detail | Splits, pace over the run, bests inside it. Mark a race, hide a run with bad GPS, confirm a fast stretch is real. |
| Trends | Rough fitness and fatigue from pace alone, and what your 5k suggests for 10k and the half. |
| Places | What share of your runs, km and time start in each town, by period. Rename any place ("Home", "Work"). |

Bests are worked out from distance-over-time, not taken from Strava's own best efforts, so
filters (route, period, races only, hot days out) recompute the ranking instead of hiding rows.
A stretch that looks too fast for the rest of the run (usually a GPS jump) is kept out of your
bests until you confirm it.

## Privacy and the Strava API policy

- **Runs never touch the server's storage.** The only thing stored server side is each athlete's
  Strava sign-in keys, sealed with AES-256-GCM before they reach the database (Supabase), with
  the athlete number, connect and last-visit dates, and the terms version agreed to. The browser
  holds an encrypted, http-only cookie naming its connection, never a token.
- **Terms before connecting.** The Strava button works only after the runner ticks the agreement
  to the [Terms](src/app/terms/page.tsx) and Privacy notice; the server checks the version again.
- **Places are shared** (Strava caps how many athletes an app may connect). A daily job
  disconnects anyone who hasn't opened Insite for 2 days, and the owner can free a place at
  `/admin`. Either way the keys are deleted and that browser wipes its runs on the next visit.
- **Runs live in your browser** (IndexedDB) and each one is fetched again from Strava within
  7 days or deleted (policy §6.2). The full run list is re-read at least daily, so a run you
  delete on Strava disappears here within a day (§6.3).
- **Only you see your runs** (§2.3). No analytics, no tracking, no AI (§5.3).
- **Disconnect** in Settings revokes the app's access on Strava and wipes everything in this
  browser at once (§2.5, §7.4).
- The server sends the browser only the fields it needs, and reduces each GPS stream to time
  at every 10 m before it leaves the server.

Design notes and trade-offs: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run your own copy

You need Node 20+ and a Strava account with API access (a Strava subscription is required for
API apps since June 2026).

1. Create an API app at <https://www.strava.com/settings/api>. Set **Authorization Callback
   Domain** to `localhost` for local use (or your deployed domain).
2. Copy the env file and fill it in:

   ```bash
   cp .env.example .env.local
   openssl rand -base64 32   # paste as SESSION_SECRET
   ```

   | Variable | Where from |
   |---|---|
   | `STRAVA_CLIENT_ID` | Your Strava API app page |
   | `STRAVA_CLIENT_SECRET` | Your Strava API app page |
   | `SESSION_SECRET` | `openssl rand -base64 32` |
   | `SUPABASE_URL` | Your Supabase project's URL |
   | `SUPABASE_SECRET_KEY` | `supabase projects api-keys --reveal` (the `sb_secret_` key) |
   | `TOKEN_KEY` | `openssl rand -base64 32` (seals tokens; changing it disconnects everyone) |
   | `ADMIN_ATHLETE_ID` | Optional. Your Strava athlete id, to use `/admin` |
   | `CRON_SECRET` | Optional locally. 16+ random characters; Vercel sends it to the daily job |
   | `NEXT_PUBLIC_SITE_URL` | Optional. Your site's URL, for link previews |

3. Create the two tables: `supabase link --project-ref <ref>` then `supabase db push`
   (migrations in `supabase/migrations/`).
4. Install and run:

   ```bash
   npm install
   npm run dev
   ```

Without the Strava variables the app still runs, in sample mode only. With them, the Supabase
variables are required too.

### Deploy to Vercel

Import the repo, add the same variables under Project Settings, Environment Variables, and set
the Strava app's callback domain to your Vercel domain. `vercel.json` declares the daily
`disconnect-inactive` schedule (04:00 UTC); it runs only in production.

## Development

```bash
npm run typecheck   # tsc, strict
npm run lint
npm test            # vitest, the pure logic in src/core
npm run build
```

| Folder | What lives there |
|---|---|
| `src/core` | Pure functions: tracks, best efforts, rankings, compare, filters, trends. No React, no I/O. Tested. |
| `src/services` | Server only: Strava OAuth, API client, encrypted session, schemas. |
| `src/app/api` | Route handlers: sign in, callback, disconnect, activities, tracks. |
| `src/lib` | Browser: IndexedDB cache, sync, data provider. |
| `src/components` | Views, charts, motion, UI controls (all custom; no native selects or dialogs). |
| `prototype` | The static HTML prototype used to pick the visual direction before building. |

## Prior art

Other good projects in this space, which go wider than Insite does:
[Dreeve](https://github.com/dreeveapp/dreeve) (self-hosted Strava statistics),
[running_page](https://github.com/yihong0618/running_page) (a personal running home page),
[intervals.icu](https://intervals.icu) (training analysis). Insite stays narrow on purpose:
ranked times per distance and comparing two runs, with no setup for the person using it.

## Town names

Places names each run's start with the nearest town from [GeoNames](https://www.geonames.org/)
(`cities15000`, towns of 15,000 people or more, CC BY 4.0), split into 10-degree tiles under
`public/places/t/`. The matching happens in the browser; the server only serves the tiles a
runner's start points fall in. Rebuild the tiles with a fresh `cities15000.txt` and the same
format: `[lat x 100, lng x 100, name, country code]`, one JSON array per `floor(lat/10)_floor(lng/10)`.

## Licence

MIT. Compatible with Strava; not made or endorsed by Strava.
