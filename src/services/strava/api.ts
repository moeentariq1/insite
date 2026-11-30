// Reads from the Strava API on behalf of the signed-in runner. Returns only what the app needs.
import 'server-only';
import type { Logger } from '../log';
import { errorMessage } from '../log';
import { movingTrackFromStreams, trackFromStreams } from '@/core/track';
import { STRAVA_API_URL } from './config';
import { STRAVA_TIMEOUT_MS } from './oauth';
import {
  activityDetailSchema, isRun, STRAVA_BEST_EFFORT_M, streamsSchema, summaryActivitySchema, toClientActivity,
  type ActivitiesPage, type TrackResponse,
} from './schemas';
import { z } from 'zod';

export const ACTIVITIES_PAGE_SIZE = 200;
const FIFTEEN_MIN_S = 900;

export class StravaApiError extends Error {
  constructor(message: string, readonly status: number, readonly retryAfterS: number | null = null) {
    super(message);
    this.name = 'StravaApiError';
  }
}

/** Strava's short-term limit resets on the quarter hour. */
function secondsToNextQuarterHour(): number {
  const now = Math.floor(Date.now() / 1000);
  return FIFTEEN_MIN_S - (now % FIFTEEN_MIN_S);
}

/**
 * Strava sends "short,daily" pairs in x-ratelimit-limit / -usage (and x-readratelimit-* for reads).
 * When the daily limit is the one used up, waiting for the quarter hour would just fail again.
 */
function retryAfterS(h: Headers): number {
  const pair = (name: string) => (h.get(name) ?? '').split(',').map(Number);
  const [, dailyLimit] = pair(h.has('x-readratelimit-limit') ? 'x-readratelimit-limit' : 'x-ratelimit-limit');
  const [, dailyUsed] = pair(h.has('x-readratelimit-usage') ? 'x-readratelimit-usage' : 'x-ratelimit-usage');
  if (dailyLimit > 0 && dailyUsed >= dailyLimit) {
    const now = new Date();
    return Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 1000);
  }
  return secondsToNextQuarterHour();
}

async function stravaGet(path: string, token: string, log: Logger): Promise<unknown> {
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(`${STRAVA_API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(STRAVA_TIMEOUT_MS) });
  } catch (err) {
    log.error('strava request failed to send', { path: path.split('?')[0], err: errorMessage(err) });
    throw new StravaApiError('Could not reach Strava', 502);
  }
  const usage = res.headers.get('x-readratelimit-usage') ?? res.headers.get('x-ratelimit-usage');
  log.info('strava request', { path: path.split('?')[0], status: res.status, ms: Date.now() - started, usage });
  if (res.status === 429) throw new StravaApiError('Strava rate limit reached', 429, retryAfterS(res.headers));
  if (res.status === 401) throw new StravaApiError('Strava access was revoked', 401);
  if (res.status === 404) throw new StravaApiError('Not found on Strava', 404);
  if (!res.ok) throw new StravaApiError(`Strava replied ${res.status}`, 502);
  return res.json();
}

export async function fetchActivitiesPage(token: string, page: number, afterEpochS: number | null, log: Logger): Promise<ActivitiesPage> {
  const q = new URLSearchParams({ per_page: String(ACTIVITIES_PAGE_SIZE), page: String(page) });
  if (afterEpochS !== null) q.set('after', String(afterEpochS));
  const raw = await stravaGet(`/athlete/activities?${q}`, token, log);
  const list = z.array(z.unknown()).safeParse(raw);
  if (!list.success) throw new StravaApiError('Unexpected activities reply', 502);
  const activities = list.data.flatMap(item => {
    const parsed = summaryActivitySchema.safeParse(item);
    if (!parsed.success) { log.warn('skipped an activity with an unexpected shape'); return []; }
    return isRun(parsed.data) ? [toClientActivity(parsed.data)] : [];
  });
  return { activities, pageSize: list.data.length };
}

/**
 * Distance and time streams, reduced on the server to seconds-at-every-10-m (about 10x
 * smaller), plus Strava's own best efforts from the activity, so standard distances match Strava.
 * Two requests per run.
 */
export async function fetchTrack(token: string, activityId: string, log: Logger): Promise<TrackResponse> {
  const [rawStreams, rawDetail] = await Promise.all([
    stravaGet(`/activities/${activityId}/streams?keys=distance,time&key_by_type=true`, token, log),
    stravaGet(`/activities/${activityId}?include_all_efforts=false`, token, log),
  ]);
  const streams = streamsSchema.safeParse(rawStreams);
  if (!streams.success || !streams.data.distance || !streams.data.time) return { track: null, moving: null, bests: [] };
  const distance = streams.data.distance.data;
  const time = streams.data.time.data;
  const track = trackFromStreams(distance, time);
  const detail = activityDetailSchema.safeParse(rawDetail);
  if (!detail.success) log.warn('activity detail had an unexpected shape; bests worked out from the track');
  const moving = detail.success ? movingTrackFromStreams(distance, time, detail.data.elapsed_time - detail.data.moving_time) : null;
  const bests = (detail.success ? detail.data.best_efforts ?? [] : []).flatMap(e => {
    const m = STRAVA_BEST_EFFORT_M[e.name];
    if (!m) return [];
    const startM = Math.max(0, Math.round((distance[e.start_index] ?? 0) - distance[0]));
    return [{ m, time: e.elapsed_time, startM }];
  });
  return { track: track ? [...track] : null, moving: moving ? [...moving] : null, bests };
}
