// The two calls the provider makes to our own server, outside the sync.
import { z } from 'zod';

const statusSchema = z.object({
  configured: z.boolean(),
  connected: z.boolean(),
  /** The server no longer has this browser's connection: the local copy of the runs must go. */
  removed: z.boolean().catch(false),
  firstName: z.string().max(60).nullable().catch(null),
  /** This runner owns the site and may manage connections. */
  admin: z.boolean().catch(false),
  /** The server could not check the connection (token store down). Not the same as signed out. */
  unavailable: z.boolean().catch(false).default(false),
});
export type AuthStatus = z.infer<typeof statusSchema>;
const SIGNED_OUT: AuthStatus = { configured: false, connected: false, removed: false, firstName: null, admin: false, unavailable: false };

/** Never throws. A server error reads as "not configured", and is logged so it isn't silent. */
export async function fetchStatus(): Promise<AuthStatus> {
  try {
    const res = await fetch('/api/auth/status', { cache: 'no-store' });
    if (!res.ok) console.error('[data] auth status failed', res.status);
    const parsed = statusSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : SIGNED_OUT;
  } catch (err) {
    console.error('[data] auth status unreachable', err);
    return SIGNED_OUT;
  }
}

const disconnectSchema = z.object({ revoked: z.boolean().nullable() });

/**
 * Asks the server to revoke access at Strava and clear the session cookie.
 * True: revoked. False: Strava did not confirm, or the call failed. Null: there was no session.
 */
export async function disconnectStrava(): Promise<boolean | null> {
  try {
    const res = await fetch('/api/auth/disconnect', { method: 'POST', cache: 'no-store' });
    if (!res.ok) {
      console.error('[data] disconnect refused', res.status);
      return false;
    }
    const parsed = disconnectSchema.safeParse(await res.json());
    return parsed.success ? parsed.data.revoked : false;
  } catch (err) {
    console.error('[data] disconnect failed', err);
    return false;
  }
}
