import { describe, expect, it } from 'vitest';
import { CACHE_MAX_AGE_MS, FULL_LIST_EVERY_MS, isExpired, needsFullList, needsRefresh, REFRESH_AFTER_MS } from './expiry';

const NOW = Date.parse('2026-11-30T12:00:00Z');

describe('cache expiry (Strava policy: 7-day cache, deletions within 48 h)', () => {
  it('expires at exactly 7 days and refreshes from 6', () => {
    expect(isExpired(NOW - CACHE_MAX_AGE_MS + 1000, NOW)).toBe(false);
    expect(isExpired(NOW - CACHE_MAX_AGE_MS, NOW)).toBe(true);
    expect(needsRefresh(NOW - REFRESH_AFTER_MS + 1000, NOW)).toBe(false);
    expect(needsRefresh(NOW - REFRESH_AFTER_MS, NOW)).toBe(true);
  });

  it('re-reads the full list daily, and on first sync', () => {
    expect(needsFullList(null, NOW)).toBe(true);
    expect(needsFullList(NOW - FULL_LIST_EVERY_MS + 1000, NOW)).toBe(false);
    expect(needsFullList(NOW - FULL_LIST_EVERY_MS, NOW)).toBe(true);
  });

  it('treats timestamps from a clock that ran ahead as stale, so data never outlives the limit', () => {
    const fromTheFuture = NOW + 30 * 86_400_000;
    expect(isExpired(fromTheFuture, NOW)).toBe(true);
    expect(needsRefresh(fromTheFuture, NOW)).toBe(true);
    expect(needsFullList(fromTheFuture, NOW)).toBe(true);
    expect(isExpired(NOW + 60_000, NOW)).toBe(false);
  });
});
