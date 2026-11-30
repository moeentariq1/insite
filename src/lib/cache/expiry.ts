// Strava API Policy §6.2: Strava Data may not stay in a cache longer than 7 days.
// §6.3: a run deleted on Strava must disappear here within 48 hours.
const DAY_MS = 86_400_000;

/** Hard limit: anything fetched this long ago is deleted, whether or not a refresh worked. */
export const CACHE_MAX_AGE_MS = 7 * DAY_MS;
/** Re-fetch a day before the hard limit so the runner never sees runs vanish. */
export const REFRESH_AFTER_MS = 6 * DAY_MS;
/** Re-read the full activity list this often, so deletions on Strava are mirrored well inside 48 h. */
export const FULL_LIST_EVERY_MS = DAY_MS;

/**
 * A timestamp this far in the future was written while the device clock was wrong. Treat it as
 * stale, or a clock fixed later would keep the data (and skip deletion checks) indefinitely.
 */
const CLOCK_SKEW_MS = 5 * 60_000;
const olderThan = (t: number, now: number, limit: number) => now - t >= limit || t > now + CLOCK_SKEW_MS;

export function isExpired(fetchedAt: number, now: number): boolean {
  return olderThan(fetchedAt, now, CACHE_MAX_AGE_MS);
}

export function needsRefresh(fetchedAt: number, now: number): boolean {
  return olderThan(fetchedAt, now, REFRESH_AFTER_MS);
}

export function needsFullList(lastFullListAt: number | null, now: number): boolean {
  return lastFullListAt === null || olderThan(lastFullListAt, now, FULL_LIST_EVERY_MS);
}
