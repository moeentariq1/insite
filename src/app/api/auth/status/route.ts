// Tells the client whether Strava is set up here, whether this browser is signed in, and whether
// its connection was removed (so it deletes its copy of the runs, then clears the cookie through
// /api/auth/disconnect). Opening the app counts as a visit.
import { logged } from '@/services/route-log';
import { connection, NextResponse } from 'next/server';
import { errorMessage } from '@/services/log';
import { getStravaConfig } from '@/services/strava/config';
import { currentConnection, isAdmin, type Current } from '@/services/strava/current';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

export const GET = logged('strava-status', async (log) => {
  // Per request, never prerendered: the answer depends on this browser's cookie.
  await connection();
  const cfg = getStravaConfig();
  if (!cfg) return NextResponse.json({ configured: false, connected: false, removed: false, firstName: null, admin: false }, { headers: NO_STORE });
  let current: Current;
  try {
    current = await currentConnection(cfg, log);
  } catch (err) {
    // Store down: report signed in from the cookie alone, never "removed", so nothing is deleted by mistake.
    log.error('could not check the connection', { err: errorMessage(err) });
    return NextResponse.json({ configured: true, connected: false, removed: false, firstName: null, admin: false, unavailable: true }, { status: 503, headers: NO_STORE });
  }
  return NextResponse.json({
    configured: true,
    connected: current.kind === 'ok',
    removed: current.kind === 'removed',
    firstName: current.kind === 'ok' ? current.session.firstName : null,
    admin: isAdmin(cfg, current),
  }, { headers: NO_STORE });
});
