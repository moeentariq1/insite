# Architecture

How Insite gets runs from Strava, where they live, and why. Read with the
[Strava API Agreement and Policy](https://www.strava.com/legal/api) open; section numbers below
refer to the policy as published for 2026.

## Shape

```text
Browser                                   Vercel (route handlers)            Strava
-------                                   -----------------------            ------
DataProvider ──fetch /api/strava/*──────▶ withStravaToken()
  │                                         opens encrypted cookie (athlete + connection id)
  │                                         reads sealed tokens ◀──▶ Supabase strava_connections
  │                                         refreshes token if < 2 min left ──▶ /oauth/token
  │                                         GET activities / streams ────────▶ /api/v3
  │◀──── minimal JSON (zod-checked) ─────── reduces streams to time per 10 m
  ▼
IndexedDB (activities, tracks, meta)
  │  expires 7 days after fetch, refreshed after 6
  ▼
src/core (pure): rankings, compare, trends ──▶ views
```

The only server-side store is the token store (`supabase/migrations/`): one row per connected
athlete with sealed tokens and dates, plus an append-only `connection_events` log kept for a
year. Row-level security is on with no policies, and the public roles have no grants, so only
the server's secret key reaches either table. No Strava activity data is stored server side;
the server holds it only for the length of one request.

Daily at 04:00 UTC, `/api/cron/disconnect-inactive` (Vercel Schedules, path target with
`CRON_SECRET`) disconnects every athlete whose `last_seen_at` is over 2 days old. A visit is
recorded by `/api/auth/status` on boot and by any API call, at most once per 10 minutes. A
browser whose connection is gone gets `removed` from status or the API and deletes its runs.

## Decisions

| Decision | Why | Rejected |
|---|---|---|
| Tokens in a server-side store, sealed with `TOKEN_KEY`; the cookie only names the connection (2026-12-01) | The owner must be able to disconnect athletes, manually and after 2 days idle, to share Strava's athlete cap. Revoking needs the athlete's token, so the server has to hold it. Strava invalidates the old refresh token on every refresh, so there must be one copy, not one in the cookie and one in the database | Tokens in the cookie only (the server could never revoke an absent athlete); both cookie and database (rotation makes one copy stale) |
| Supabase over PostgREST with `fetch`, no SDK | Five simple queries; no new dependency | `@supabase/supabase-js` |
| Refresh races settled with a conditional update on the old sealed refresh token | Two tabs refreshing at once: the loser re-reads and uses the winner's token instead of deleting a good connection | Locks; treating any refused refresh as a revoke |
| Owner sees athlete numbers and dates only | Strava data may be displayed only to the athlete it belongs to (Agreement, §2.3); names stay out of the database | Storing first names for the admin list |
| Schedule as a `path` target with `CRON_SECRET` | App Router routes don't map cleanly to a private `function` target's build-output path | Private function target |
| Runs cached in the browser, 7-day expiry | Policy §6.2 caps any cache at 7 days. Re-fetching on every visit would hit the app-wide rate limit, which every user shares, for anyone with more than a few dozen runs | Server-side store (needs a database and a deletion pipeline); no cache (rate limit) |
| Full activity list re-read at least daily | Deletions on Strava must show within 48 h (§6.3) | Webhooks (need a server-side store of who to notify) |
| Server reduces GPS streams to time at every 10 m | Smaller payload, and the browser never receives raw coordinates, only start point for route grouping | Sending raw streams |
| Best efforts computed locally from distance-over-time | Filters (route, period, races only, heat) must change the ranking, not just hide rows; Strava's own best efforts can't be re-ranked under a filter | Using Strava's `best_efforts` |
| Sample mode built in memory from a seeded generator | Anyone can try the app without a Strava account or a subscription | A recorded real account (would be real Strava data, shown to others: §2.3) |
| Client-rendered app shell (`instant = false` on app routes) | The data is in IndexedDB, so the server can't render it; the server sends a boot screen and the client takes over | Server components for views |

## Policy checklist

| Policy | How Insite meets it |
|---|---|
| §2.1 consent | Welcome screen says what is read, how, where it is kept, and how to stop; the Strava button needs the Terms box ticked, and `/api/auth/login` checks the terms version |
| §8.1 security | Tokens sealed with AES-256-GCM before storage; RLS on, no grants to public roles; secret key server only |
| §2.3 only the athlete sees their data | No sharing, no public pages, data only in that browser |
| §2.4, §7.3 support and privacy | `/privacy`, contact through GitHub issues |
| §2.5, §7.4 deletion | Disconnect calls Strava's deauthorize, deletes the stored tokens, and wipes IndexedDB and local settings. Owner and inactivity removals delete the tokens at once and the browser's copy on its next visit (or by the 7-day expiry) |
| §5.3 no AI | No model sees any data |
| §5.5 no persistent index | Nothing kept past 7 days |
| §6.2 cache limit | `src/lib/cache/expiry.ts`, purge on every boot |
| §6.3 deletions | Daily full-list read in `src/lib/sync/sync.ts` |
| Brand guidelines | Official "Connect with Strava" button, unmodified at 48 px; "View on Strava" links in Strava orange, bold, underlined; "Compatible with Strava" attribution; no "Strava" in the app name |

### Open question

§5.4 bars processing Strava data "for the purposes of analytics, analyses, customer insight
generation, or product or service improvements". Insite only shows a runner their own runs
back to them, which reads as the intended use of the API rather than analytics about users,
but the wording is broad. Worth confirming with Strava before opening the app to more athletes.

## Data model

`src/core/types.ts` holds the shapes. A `Run` carries summary fields and an optional `track`:
seconds since start at every 10 m. Everything in `src/core` is a pure function of runs, the
runner's own edits (hidden runs, race marks, confirmed fast stretches, units) and "now".

## Sharing the rate limit

Strava's rate limit is per app (200 reads per 15 minutes, 2,000 a day at the 10-athlete tier), so every runner shares it.

- **Batches.** Each run costs two reads (streams and the activity, for Strava's best efforts and
  stopped time). Runs are fetched newest first, 20 per sync (`TRACKS_PER_SYNC` in
  `src/lib/sync/sync.ts`); the rest follow on later syncs.
- **How often.** Opening or reloading checks Strava at most every 5 minutes, the refresh button at
  most once a minute, and an open tab every 15 minutes (`MIN_SYNC_GAP_MS`, `MIN_MANUAL_GAP_MS`).
  A refresh pressed sooner says when the next check can go instead of asking Strava.
- **Look-back.** A quick check asks for runs starting up to 30 days before the newest one kept
  (`RECHECK_BACK_S`), so a manual entry or a late watch upload with an earlier date still appears.
  The full list is read once a day, which also catches deletions.
- **Server-side limits.** Every Strava route takes its reads from a budget in Postgres first
  (`take_strava_reads`, `src/services/strava/read-budget.ts`): 50 per 15 minutes and 250 a day per
  athlete, and 180 and 1,800 for the whole app, so Insite answers "busy" before Strava does. Windows
  follow Strava's (quarter hours, UTC days).
- **When limited.** A 429 pauses syncing until the window resets, or midnight UTC for a daily limit.
  The runner sees whether it is their own share or the app as a whole.

## Security and failure modes

| Layer | Protection |
|---|---|
| Network | Vercel's platform DDoS mitigation (always on). WAF custom rules: exploit-probe paths denied; every `/api/` path limited to 300 requests a minute per IP (Hobby allows one rate-limit rule) |
| Routes | Every input zod-checked; ids are digits only; admin POST body capped at 256 bytes; state-changing POSTs same-origin only; sign-in only from our own pages and with the current terms version; OAuth `state` compared in constant time; cron secret compared in constant time |
| Database | No SQL is built from input: the server talks to PostgREST with values in URL parameters (numbers, ISO dates, base64url) and typed operators. RLS on both tables with restrictive deny-all policies for `anon` and `authenticated`, no grants to them, SSL enforced. Supabase security advisor: no findings (2026-12-01) |
| Secrets | Strava tokens sealed with `TOKEN_KEY` before storage, never sent to the browser or logged. All keys are server-only env vars (Sensitive on Vercel) |
| Headers | CSP (self only), HSTS, `frame-ancestors 'none'`, nosniff, COOP and CORP same-origin, no `x-powered-by` |
| Logs | Every API request logs `[module] done {status, ms, cid}`; the `cid` is returned as `x-request-id`. `LOG_LEVEL=debug` adds debug lines. Tokens, names and secrets are never logged |

What happens when something breaks:

| Failure | Result |
|---|---|
| Database down or slow | Status answers `unavailable`; nobody is signed out and no runs are deleted. Refreshed tokens are written twice before giving up |
| Strava down or rate-limited | Saved runs stay; the app shows the problem and retries later |
| Wrong Strava secret deployed | Strava answers "Application invalid", which never ends a connection; fix the secret and everyone continues |
| `TOKEN_KEY` lost or changed | Stored tokens can't be opened; those rows are deleted on the next removal attempt and runners connect again. Nothing leaks |
| Database contents leaked | Tokens are sealed; without `TOKEN_KEY` (only on Vercel) they are useless. Rotate it anyway (see below) |

Incident runbook:

1. **Suspected token leak:** on <https://www.strava.com/settings/api> reset the client secret and update `STRAVA_CLIENT_SECRET` on Vercel; rotate `TOKEN_KEY` and `SESSION_SECRET` (`openssl rand -base64 32`); redeploy. Everyone has to connect again.
2. **Abuse from a few IPs:** `vercel firewall ip-blocks block <ip>`, then `vercel firewall publish`.
3. **Flood:** turn on Attack Mode in the Vercel dashboard (Firewall).
4. **Something wrong after a deploy:** `vercel rollback`, or promote the previous deployment in the dashboard.
5. **Trace one failing request:** take its `x-request-id` and search Vercel's runtime logs for it.
