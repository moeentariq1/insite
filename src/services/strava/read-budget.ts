// Insite's own limits on Strava reads, under Strava's limit for the whole app (200 per 15 minutes,
// 2,000 a day since the 10-athlete upgrade, seen on the API settings page 2026-12-01): a share per athlete, so one runner or a script can't use
// it all, and an app-wide ceiling, so several runners at once get Insite's "busy" rather than Strava's.
import 'server-only';
import { z } from 'zod';
import { dbRpc } from '../db/rest';
import type { Logger } from '../log';
import type { StravaConfig } from './config';

/** One sync is 1 list read plus 2 reads for each of 20 runs, so it fits in one window. */
export const READS_PER_WINDOW = 50;
/** Low enough that seven accounts can't use up the app's day. */
export const READS_PER_DAY = 250;
export const APP_READS_PER_WINDOW = 180;
export const APP_READS_PER_DAY = 1800;

const FIFTEEN_MIN_S = 15 * 60;
const outcomeSchema = z.enum(['ok', 'window', 'day', 'app_window', 'app_day', 'missing']);
export type BudgetOutcome = z.infer<typeof outcomeSchema>;

export function takeReads(cfg: StravaConfig, athleteId: number, reads: number, log: Logger): Promise<BudgetOutcome> {
  return dbRpc(cfg.store, 'take_strava_reads', {
    p_athlete: athleteId, p_reads: reads,
    p_window_max: READS_PER_WINDOW, p_day_max: READS_PER_DAY,
    p_app_window_max: APP_READS_PER_WINDOW, p_app_day_max: APP_READS_PER_DAY,
  }, outcomeSchema, log);
}

/** Seconds until the limit refills: the next quarter hour, or midnight UTC for a daily one. */
export function budgetRetryAfterS(outcome: Exclude<BudgetOutcome, 'ok' | 'missing'>, now = new Date()): number {
  if (outcome === 'day' || outcome === 'app_day') {
    return Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 1000);
  }
  const s = Math.floor(now.getTime() / 1000);
  return FIFTEEN_MIN_S - (s % FIFTEEN_MIN_S);
}
