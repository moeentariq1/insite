// Who is signed in on this request: the session cookie, checked against the token store.
// Also records the visit, which is what the 2-day inactivity rule measures.
import 'server-only';
import { cookies } from 'next/headers';
import type { Logger } from '../log';
import { errorMessage } from '../log';
import type { StravaConfig } from './config';
import { getConnection, markSeen, type Connection } from './connections';
import { openSession, SESSION_COOKIE, type StravaSession } from './session';

/** Writing last_seen_at on every track fetch would be noise; once per 10 minutes is plenty. */
const SEEN_EVERY_MS = 10 * 60_000;

export type Current =
  | { kind: 'none' }
  /** The cookie was valid but its connection is gone: removed by the owner, for inactivity, or on Strava. */
  | { kind: 'removed'; session: StravaSession }
  | { kind: 'ok'; session: StravaSession; conn: Connection };

export async function currentConnection(cfg: StravaConfig, log: Logger): Promise<Current> {
  const jar = await cookies();
  const session = openSession(jar.get(SESSION_COOKIE)?.value, cfg.sessionKey);
  if (!session) return { kind: 'none' };
  const conn = await getConnection(cfg, session.athleteId, log);
  if (!conn || conn.id !== session.connectionId) return { kind: 'removed', session };
  if (Date.now() - conn.lastSeenAt.getTime() > SEEN_EVERY_MS) {
    // A missed visit stamp must never block the request itself.
    await markSeen(cfg, conn.athleteId, log).catch(err => log.warn('visit not recorded', { err: errorMessage(err) }));
  }
  return { kind: 'ok', session, conn };
}

export function isAdmin(cfg: StravaConfig, current: Current): boolean {
  return current.kind === 'ok' && cfg.adminAthleteId !== null && current.session.athleteId === cfg.adminAthleteId;
}
