// The runner's own disconnect: revokes access at Strava, deletes the stored tokens and clears the
// session. The client deletes its cached runs (Policy §7.4).
import { cookies } from 'next/headers';
import { logged } from '@/services/route-log';
import { NextResponse, type NextRequest } from 'next/server';
import { errorMessage } from '@/services/log';
import { getStravaConfig } from '@/services/strava/config';
import { disconnectAthlete } from '@/services/strava/access';
import { currentConnection } from '@/services/strava/current';
import { SESSION_COOKIE } from '@/services/strava/session';
import { fromSameOrigin } from '@/services/strava/route-helpers';

export const POST = logged('strava-disconnect', async (log, request: NextRequest) => {
  if (!fromSameOrigin(request, request.nextUrl.origin)) {
    log.warn('disconnect refused from another origin', { origin: request.headers.get('origin') });
    return NextResponse.json({ error: 'bad_request' }, { status: 403 });
  }
  const cfg = getStravaConfig();
  const jar = await cookies();
  // Null when there was nothing to revoke, so the client can tell that apart from a failure.
  let revoked: boolean | null = null;
  let had = 'none';
  if (cfg) {
    try {
      // Only this cookie's own connection: an old cookie must never end a newer connection
      // the same athlete made on another device.
      const current = await currentConnection(cfg, log);
      had = current.kind;
      if (current.kind === 'ok') revoked = (await disconnectAthlete(cfg, current.session.athleteId, 'disconnected_by_athlete', log)).revoked;
    } catch (err) {
      revoked = false;
      log.error('disconnect did not finish', { err: errorMessage(err) });
    }
  }
  jar.delete(SESSION_COOKIE);
  log.info('signed out', { had, revoked });
  return NextResponse.json({ ok: true, revoked }, { headers: { 'Cache-Control': 'no-store' } });
});
