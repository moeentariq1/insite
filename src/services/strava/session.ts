// The browser holds one encrypted, httpOnly cookie that names the athlete and their connection.
// Strava tokens never go to the browser: they live sealed in the token store (connections.ts).
import 'server-only';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { seal, unseal } from '../crypto';

export const SESSION_COOKIE = 'insite_session';
export const STATE_COOKIE = 'insite_oauth_state';
/** Re-ask after 90 days; the 2-day inactivity rule usually ends a connection long before. */
export const SESSION_MAX_AGE_S = 90 * 86_400;
export const STATE_MAX_AGE_S = 600;

const sessionSchema = z.object({
  athleteId: z.number().int(),
  firstName: z.string(),
  /** The token-store row this cookie belongs to. A reconnect after a removal makes a new row. */
  connectionId: z.uuid(),
  /** Unix seconds when the runner signed in. */
  signedInAt: z.number().int(),
});

export type StravaSession = z.infer<typeof sessionSchema>;

export function sealSession(session: StravaSession, key: Buffer): string {
  return seal(JSON.stringify(session), key);
}

/** Null for a missing, tampered or outdated cookie (including the old token-carrying format). */
export function openSession(sealed: string | undefined, key: Buffer): StravaSession | null {
  if (!sealed) return null;
  const json = unseal(sealed, key);
  if (json === null) return null;
  try {
    const parsed = sessionSchema.safeParse(JSON.parse(json));
    if (!parsed.success) return null;
    const ageS = Date.now() / 1000 - parsed.data.signedInAt;
    return ageS >= 0 && ageS <= SESSION_MAX_AGE_S ? parsed.data : null;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function newOAuthState(): string {
  return randomBytes(16).toString('hex');
}
