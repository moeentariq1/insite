// Daily job (Vercel Schedules, see vercel.json): disconnects every athlete who has not opened
// Insite for INACTIVE_DAYS, and deletes connection events older than a year. Only Vercel's
// scheduler knows CRON_SECRET.
import { logged } from '@/services/route-log';
import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { errorMessage } from '@/services/log';
import { getStravaConfig } from '@/services/strava/config';
import { disconnectAthlete } from '@/services/strava/access';
import { deleteEventsBefore, listInactive } from '@/services/strava/connections';
import { INACTIVE_DAYS } from '@/core/legal';

/** Each removal is two Strava calls; this keeps a run well inside the function time limit. */
const MAX_PER_RUN = 50;
/** A day past the year, so the database's own one-year check always agrees. */
const EVENT_RETENTION_DAYS = 366;

function authorised(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? '');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export const GET = logged('cron-disconnect-inactive', async (log, request: NextRequest) => {
  const cfg = getStravaConfig();
  if (!cfg?.cronSecret || !authorised(request.headers.get('authorization'), cfg.cronSecret)) {
    log.warn('refused: missing or wrong secret');
    return new NextResponse(null, { status: 401 });
  }
  try {
    const cutoff = new Date(Date.now() - INACTIVE_DAYS * 86_400_000);
    const athletes = await listInactive(cfg, cutoff, MAX_PER_RUN, log);
    let removed = 0, kept = 0;
    // One at a time: Strava's rate limit is per app, shared with everyone using Insite right now.
    for (const athleteId of athletes) {
      try {
        const r = await disconnectAthlete(cfg, athleteId, 'disconnected_inactive', log, true);
        if (r.removed) removed++; else kept++;
      } catch (err) {
        kept++;
        log.error('could not disconnect an inactive athlete', { athleteId, err: errorMessage(err) });
      }
    }
    // Retention: one year, as the privacy notice says. A failure here never undoes the removals.
    const yearAgo = new Date(Date.now() - EVENT_RETENTION_DAYS * 86_400_000);
    await deleteEventsBefore(cfg, yearAgo, log).catch(err => log.error('old events not deleted', { err: errorMessage(err) }));
    log.info('run finished', { found: athletes.length, removed, kept, cutoff: cutoff.toISOString() });
    return NextResponse.json({ found: athletes.length, removed, kept }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    log.error('run failed', { err: errorMessage(err) });
    return NextResponse.json({ error: 'upstream' }, { status: 500 });
  }
});
