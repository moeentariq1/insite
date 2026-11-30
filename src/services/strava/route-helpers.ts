// Shared plumbing for the /api/strava routes: session, token refresh, error mapping.
import 'server-only';
import { NextResponse } from 'next/server';
import { errorMessage, type Logger } from '../log';
import { DbError } from '../db/rest';
import { getStravaConfig } from './config';
import { StravaAuthError } from './oauth';
import { StravaApiError } from './api';
import { ConnectionGone, forgetRevoked, freshAccessToken } from './access';
import { currentConnection } from './current';
import { budgetRetryAfterS, takeReads } from './read-budget';

export type ApiErrorCode = 'not_configured' | 'signed_out' | 'removed' | 'rate_limited' | 'upstream' | 'not_found' | 'bad_request';

export function apiError(code: ApiErrorCode, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: code, ...extra }, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** Same-origin check for state-changing POSTs; the session cookie is SameSite=Lax as a second guard. */
export function fromSameOrigin(request: Request, origin: string): boolean {
  return request.headers.get('origin') === origin;
}

/**
 * Runs `handler` with a fresh access token from the token store. A connection that is gone
 * answers 401 `removed`, so the client deletes its copy of the runs (Policy §7.4).
 * `reads` is how many Strava reads the handler makes; they come out of this athlete's share first.
 */
export async function withStravaToken(log: Logger, reads: number, handler: (token: string) => Promise<unknown>): Promise<NextResponse> {
  const cfg = getStravaConfig();
  if (!cfg) return apiError('not_configured', 503);
  try {
    const current = await currentConnection(cfg, log);
    if (current.kind === 'none') return apiError('signed_out', 401);
    // The cookie stays until the browser has wiped its runs and called /api/auth/disconnect,
    // so a lost response can't turn "removed" into a plain "signed out" that keeps the runs.
    if (current.kind === 'removed') return apiError('removed', 401);
    const budget = await takeReads(cfg, current.session.athleteId, reads, log);
    if (budget === 'missing') return apiError('removed', 401);
    if (budget !== 'ok') {
      const own = budget === 'window' || budget === 'day';
      log.warn(own ? 'athlete read share used' : 'app read ceiling reached', { athleteId: current.session.athleteId, limit: budget });
      return apiError('rate_limited', 429, { retryAfterS: budgetRetryAfterS(budget), own });
    }
    try {
      const body = await handler(await freshAccessToken(cfg, current.conn, log));
      return NextResponse.json(body, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch (err) {
      // Strava refusing the refresh token, or the API refusing the access token: revoked on Strava.
      if (err instanceof ConnectionGone || (err instanceof StravaApiError && err.status === 401)) {
        await forgetRevoked(cfg, current.conn, log);
        return apiError('removed', 401);
      }
      throw err;
    }
  } catch (err) {
    if (err instanceof StravaApiError || err instanceof StravaAuthError) {
      if (err.status === 429) return apiError('rate_limited', 429, { retryAfterS: err instanceof StravaApiError ? err.retryAfterS : null });
      if (err.status === 404) return apiError('not_found', 404);
      return apiError('upstream', 502);
    }
    if (err instanceof DbError) return apiError('upstream', 503);
    log.error('unexpected failure', { err: errorMessage(err) });
    return apiError('upstream', 500);
  }
}
