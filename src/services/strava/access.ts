// Fresh access tokens from the token store, and disconnecting an athlete. Used by the API routes,
// the admin routes and the daily inactivity job.
import 'server-only';
import type { Logger } from '../log';
import { errorMessage } from '../log';
import type { StravaConfig } from './config';
import { deauthorize, isFresh, refreshTokens, StravaAuthError } from './oauth';
import {
  deleteConnection, deleteUnreadable, getConnection, logEvent, markDisconnectFailed, replaceTokens, UnreadableTokens,
  type Connection, type ConnectionEventKind,
} from './connections';

/** How long to wait before re-reading the row after a refused refresh (the token store can take seconds). */
const RACE_WAITS_MS = [0, 1_500, 4_000];

/** Strava itself refuses this connection's tokens: revoked on Strava's side. */
export class ConnectionGone extends Error {
  constructor() {
    super('Strava connection is gone');
    this.name = 'ConnectionGone';
  }
}

/**
 * A usable access token for this connection, refreshing it if needed. Only Strava naming the
 * refresh token invalid ends a connection; and even then, if another request rotated it a moment
 * ago, that request's token is used instead.
 */
export async function freshAccessToken(cfg: StravaConfig, conn: Connection, log: Logger): Promise<string> {
  if (isFresh(conn.tokens)) return conn.tokens.accessToken;
  let refreshed;
  try {
    refreshed = await refreshTokens(cfg, conn.tokens.refreshToken, log);
  } catch (err) {
    if (!(err instanceof StravaAuthError && err.invalidGrant)) throw err;
    for (const waitMs of RACE_WAITS_MS) {
      if (waitMs) await new Promise(r => setTimeout(r, waitMs));
      const latest = await getConnection(cfg, conn.athleteId, log);
      if (!latest || latest.id !== conn.id) throw new ConnectionGone();
      if (latest.refreshSealed !== conn.refreshSealed) return freshAccessToken(cfg, latest, log);
    }
    throw new ConnectionGone();
  }
  if (await replaceTokens(cfg, conn, refreshed, log)) return refreshed.accessToken;
  // Another request saved first. Our new token works too, but the stored one is the one to keep.
  const latest = await getConnection(cfg, conn.athleteId, log);
  if (!latest) throw new ConnectionGone();
  return latest.tokens.accessToken;
}

export interface DisconnectResult {
  /** True: Strava confirmed. False: it did not. Null: there was no stored connection. */
  revoked: boolean | null;
  /** Whether the stored tokens were deleted. */
  removed: boolean;
}

/**
 * Revokes access at Strava and deletes the stored tokens. With `keepIfUnconfirmed`, a revoke
 * Strava did not confirm leaves the row (marked, so the nightly job retries tomorrow) for admin
 * and inactivity removals. An athlete's own disconnect always deletes: they asked us to forget them.
 */
export async function disconnectAthlete(
  cfg: StravaConfig, athleteId: number, kind: Exclude<ConnectionEventKind, 'connected'>, log: Logger, keepIfUnconfirmed = false,
): Promise<DisconnectResult> {
  let conn: Connection | null;
  try {
    conn = await getConnection(cfg, athleteId, log);
  } catch (err) {
    if (!(err instanceof UnreadableTokens)) throw err;
    // Can't be used or revoked by us; Strava drops unused grants on its own side eventually.
    await deleteUnreadable(cfg, athleteId, log);
    await logEvent(cfg, athleteId, kind, false, log);
    return { revoked: false, removed: true };
  }
  if (!conn) return { revoked: null, removed: false };
  let revoked = false;
  try {
    revoked = await deauthorize(await freshAccessToken(cfg, conn, log), log);
  } catch (err) {
    // Gone means Strava already refuses these tokens: access has ended either way.
    if (err instanceof ConnectionGone) revoked = true;
    else log.warn('could not get a token to revoke with', { athleteId, err: errorMessage(err) });
  }
  if (!revoked && keepIfUnconfirmed) {
    log.warn('revoke not confirmed, keeping the connection for a retry', { athleteId, kind });
    await markDisconnectFailed(cfg, conn, log).catch(e => log.error('retry marker not saved', { athleteId, err: errorMessage(e) }));
    return { revoked, removed: false };
  }
  await deleteConnection(cfg, conn, log);
  await logEvent(cfg, athleteId, kind, revoked, log);
  log.info('athlete disconnected', { athleteId, kind, revoked });
  return { revoked, removed: true };
}

/** Forgets a connection Strava no longer honours (revoked on Strava's side). */
export async function forgetRevoked(cfg: StravaConfig, conn: Connection, log: Logger): Promise<void> {
  await deleteConnection(cfg, conn, log);
  await logEvent(cfg, conn.athleteId, 'revoked_on_strava', null, log);
  log.info('connection forgotten after Strava refused it', { athleteId: conn.athleteId });
}
