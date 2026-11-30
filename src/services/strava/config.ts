// Server-only configuration. Missing Strava keys put the app in demo-only mode instead of failing.
import 'server-only';
import { z } from 'zod';

const base64Key = (name: string) => z.string().refine(v => Buffer.from(v, 'base64').length === 32, `${name} must be 32 bytes, base64`);

const stravaEnv = z.object({
  STRAVA_CLIENT_ID: z.string().regex(/^\d+$/, 'STRAVA_CLIENT_ID must be the numeric client id'),
  STRAVA_CLIENT_SECRET: z.string().min(20),
  SESSION_SECRET: base64Key('SESSION_SECRET'),
  SUPABASE_URL: z.url().startsWith('https://'),
  SUPABASE_SECRET_KEY: z.string().regex(/^[A-Za-z0-9._-]{20,}$/, 'SUPABASE_SECRET_KEY looks masked or incomplete'),
  TOKEN_KEY: base64Key('TOKEN_KEY'),
  ADMIN_ATHLETE_ID: z.string().regex(/^\d+$/).optional(),
  CRON_SECRET: z.string().min(16).optional(),
});

export interface StravaConfig {
  clientId: string;
  clientSecret: string;
  sessionKey: Buffer;
  store: { url: string; secretKey: string; tokenKey: Buffer };
  /** The one Strava athlete who may see and remove connections. Null: nobody. */
  adminAthleteId: number | null;
  /** Shared secret Vercel's scheduler sends to the daily job. Null: the job refuses to run. */
  cronSecret: string | null;
}

/** Null when the Strava keys are not set yet. Throws when anything set is malformed, so a typo is loud. */
export function getStravaConfig(): StravaConfig | null {
  const env = (k: string) => process.env[k] || undefined;
  const raw = Object.fromEntries(Object.keys(stravaEnv.shape).map(k => [k, env(k)]));
  if (!raw.STRAVA_CLIENT_ID && !raw.STRAVA_CLIENT_SECRET) return null;
  const parsed = stravaEnv.safeParse(raw);
  if (!parsed.success) {
    const fields = parsed.error.issues.map(i => i.path.join('.')).join(', ');
    throw new Error(`[strava-config] Invalid environment: ${fields}. See .env.example.`);
  }
  const e = parsed.data;
  return {
    clientId: e.STRAVA_CLIENT_ID,
    clientSecret: e.STRAVA_CLIENT_SECRET,
    sessionKey: Buffer.from(e.SESSION_SECRET, 'base64'),
    store: { url: e.SUPABASE_URL.replace(/\/$/, ''), secretKey: e.SUPABASE_SECRET_KEY, tokenKey: Buffer.from(e.TOKEN_KEY, 'base64') },
    adminAthleteId: e.ADMIN_ATHLETE_ID ? Number(e.ADMIN_ATHLETE_ID) : null,
    cronSecret: e.CRON_SECRET ?? null,
  };
}

export const STRAVA_OAUTH_URL = 'https://www.strava.com/oauth';
export const STRAVA_API_URL = 'https://www.strava.com/api/v3';
/** read: profile basics. activity:read_all: the runner's own activities, private ones included. */
export const STRAVA_SCOPE = 'read,activity:read_all';
