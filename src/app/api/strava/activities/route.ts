// One page of the runner's activities, runs only, trimmed to the fields the app uses.
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { fetchActivitiesPage } from '@/services/strava/api';
import { apiError, withStravaToken } from '@/services/strava/route-helpers';
import { logged } from '@/services/route-log';

const MAX_PAGES = 50;
const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGES).default(1),
  after: z.coerce.number().int().min(0).optional(),
});

export const GET = logged('strava-activities', async (log, request: NextRequest) => {
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError('bad_request', 400);
  const { page, after } = parsed.data;
  return withStravaToken(log, 1, token => fetchActivitiesPage(token, page, after ?? null, log));
});
