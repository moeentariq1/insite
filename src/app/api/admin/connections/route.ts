// Owner only: who is connected, by Strava athlete id, with dates. No names or run data
// (Strava data may be shown only to the athlete it belongs to).
import { logged } from '@/services/route-log';
import { connection, NextResponse } from 'next/server';
import { errorMessage } from '@/services/log';
import { requireAdmin } from '@/services/strava/admin';
import { listConnections } from '@/services/strava/connections';

export const GET = logged('admin-connections', async (log) => {
  await connection();
  try {
    const gate = await requireAdmin(log);
    if (!gate.ok) return gate.response;
    const connections = await listConnections(gate.cfg, log);
    return NextResponse.json({ connections, you: gate.adminAthleteId }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    log.error('could not list connections', { err: errorMessage(err) });
    return NextResponse.json({ error: 'upstream' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
});
