// Each athlete's share of Insite's Strava read limit, so one runner (or a script) can't use it up for everyone.
// Strava allows the whole app 100 reads per 15 minutes and 1,000 a day (headers checked 2026-12-01).
import 'server-only';
import { z } from 'zod';
import { dbRpc } from '../db/rest';
import type { Logger } from '../log';
import type { StravaConfig } from './config';

/** One sync is 1 list read plus 2 reads for each of 20 runs, so it fits in one window. */
export const READS_PER_WINDOW = 50;
export const READS_PER_DAY = 400;

const FIFTEEN_MIN_S = 15 * 60;
const outcomeSchema = z.enum(['ok', 'window', 'day', 'missing']);
export type BudgetOutcome = z.infer<typeof outcomeSchema>;

export function takeReads(cfg: StravaConfig, athleteId: number, reads: number, log: Logger): Promise<BudgetOutcome> {
  return dbRpc(cfg.store, 'take_strava_reads', {
    p_athlete: athleteId, p_reads: reads, p_window_max: READS_PER_WINDOW, p_day_max: READS_PER_DAY,
  }, outcomeSchema, log);
}

/** Seconds until the share refills: the next quarter hour, or midnight UTC for the daily share. */
export function budgetRetryAfterS(outcome: 'window' | 'day', now = new Date()): number {
  if (outcome === 'day') {
    return Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 1000);
  }
  const s = Math.floor(now.getTime() / 1000);
  return FIFTEEN_MIN_S - (s % FIFTEEN_MIN_S);
}
