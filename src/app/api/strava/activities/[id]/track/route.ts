// One run's track: time at every 10 m, built on the server from Strava's streams.
import type { NextRequest } from 'next/server';
import { fetchTrack } from '@/services/strava/api';
import { apiError, withStravaToken } from '@/services/strava/route-helpers';
import { logged } from '@/services/route-log';

const ACTIVITY_ID = /^\d{1,20}$/;

export const GET = logged('strava-track', async (log, _request: NextRequest, ctx: RouteContext<'/api/strava/activities/[id]/track'>) => {
  const { id } = await ctx.params;
  if (!ACTIVITY_ID.test(id)) return apiError('bad_request', 400);
  // Two reads: the streams and the activity (for Strava's best efforts and stopped time).
  return withStravaToken(log, 2, token => fetchTrack(token, id, log));
});
