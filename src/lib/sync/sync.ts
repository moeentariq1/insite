// Keeps the browser cache in step with Strava, inside the policy's 7-day and 48-hour limits.
import { z } from 'zod';
import { activitiesPageSchema, trackResponseSchema, type ClientActivity } from '@/services/strava/schemas';
import { clearAll, deleteMany, getAll, getMeta, putMany, setMeta, TRACK_FORMAT, type CachedActivity, type CachedTrack } from '../cache/idb';
import { isExpired, needsFullList, needsRefresh } from '../cache/expiry';

const PAGE_SIZE = 200;
const MAX_PAGES = 50;
const TRACK_CONCURRENCY = 2;
/**
 * Strava's rate limit is per app, shared by every runner. A long history is fetched in batches
 * so one new runner can't use it all; the next batch goes on the next periodic sync.
 * Each run costs two requests (streams and best efforts): 20 runs keeps a sync at 41 reads,
 * inside each runner's share of 50 per 15 minutes (src/services/strava/read-budget.ts).
 */
export const TRACKS_PER_SYNC = 20;
const LAST_FULL_LIST = 'lastFullListAt';
const LAST_SYNC = 'lastSyncAt';
/**
 * Opening or reloading Insite checks Strava at most this often, and the refresh button at most
 * once a minute. Strava's limit is shared by every runner; the server also caps each runner's share.
 */
export const MIN_SYNC_GAP_MS = 5 * 60_000;
export const MIN_MANUAL_GAP_MS = 60_000;
/**
 * A quick check asks for runs starting up to 30 days before the newest one kept, not only
 * after it: a run added later with an earlier date (a manual entry, a watch that synced late)
 * would otherwise wait for the daily full list. Still one read for almost anyone.
 */
const RECHECK_BACK_S = 30 * 86_400;

export type SyncResult =
  /** nextCheckAt: the refresh button was pressed within a minute of the last check, so Strava was not asked. */
  | { kind: 'done'; added: number; tracksLeft: number; nextCheckAt?: number }
  | { kind: 'signed_out' }
  /** The connection was removed (owner, inactivity or revoked on Strava): delete the local copy. */
  | { kind: 'removed' }
  /** own: this runner's share is used up, not Strava's limit for the whole app. */
  | { kind: 'rate_limited'; retryAt: number; remaining: number; own: boolean }
  | { kind: 'error'; message: string };

export interface SyncProgress { done: number; total: number }

/** Lets the caller stop a sync (disconnect, switch to sample) before it writes anything else. */
export type IsCancelled = () => boolean;

class SyncStop extends Error {
  constructor(readonly result: SyncResult) { super(result.kind); }
}
class Cancelled extends Error {}
class GoneOnStrava extends Error {}

const errorSchema = z.object({ error: z.string(), retryAfterS: z.number().nullish(), own: z.boolean().optional() });

async function getJson<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch {
    throw new SyncStop({ kind: 'error', message: 'No connection. Your saved runs are still here.' });
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = errorSchema.safeParse(body);
    if (res.status === 401) throw new SyncStop(err.success && err.data.error === 'removed' ? { kind: 'removed' } : { kind: 'signed_out' });
    if (res.status === 404) throw new GoneOnStrava();
    if (res.status === 429) {
      const wait = (err.success ? err.data.retryAfterS : null) ?? 900;
      throw new SyncStop({ kind: 'rate_limited', retryAt: Date.now() + wait * 1000, remaining: 0, own: err.success && err.data.own === true });
    }
    throw new SyncStop({ kind: 'error', message: 'Strava did not answer. Try again in a minute.' });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new SyncStop({ kind: 'error', message: 'Unexpected reply. Try again later.' });
  return parsed.data;
}

/**
 * Deletes anything past the 7-day limit, plus any track whose run is gone. Runs before every
 * read of the cache, on a timer while the app is open, and at the start of every sync.
 */
export async function purgeExpired(now = Date.now()): Promise<void> {
  const [acts, tracks] = await Promise.all([getAll('activities'), getAll('tracks')]);
  const keptActs = new Set(acts.filter(a => !isExpired(a.fetchedAt, now)).map(a => a.id));
  await deleteMany('activities', acts.filter(a => !keptActs.has(a.id)).map(a => a.id));
  await deleteMany('tracks', tracks.filter(t => isExpired(t.fetchedAt, now) || !keptActs.has(t.id)).map(t => t.id));
}

export async function readCache(): Promise<{ activities: CachedActivity[]; tracks: CachedTrack[] }> {
  await purgeExpired();
  const [activities, tracks] = await Promise.all([getAll('activities'), getAll('tracks')]);
  return { activities, tracks };
}

async function fetchList(after: number | null, cancelled: IsCancelled): Promise<{ list: ClientActivity[]; complete: boolean }> {
  const list: ClientActivity[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (cancelled()) throw new Cancelled();
    const q = new URLSearchParams({ page: String(page) });
    if (after !== null) q.set('after', String(after));
    const res = await getJson(`/api/strava/activities?${q}`, activitiesPageSchema);
    list.push(...res.activities);
    if (res.pageSize < PAGE_SIZE) return { list, complete: true };
  }
  console.warn('[sync] activity list cut off at', MAX_PAGES * PAGE_SIZE, 'activities');
  return { list, complete: false };
}

async function syncList(now: number, cancelled: IsCancelled): Promise<number> {
  const cached = await getAll('activities');
  const full = needsFullList(await getMeta(LAST_FULL_LIST), now) || cached.some(a => needsRefresh(a.fetchedAt, now));
  const newest = cached.reduce((m, a) => Math.max(m, Date.parse(a.activity.startDate) / 1000 || 0), 0);
  const { list, complete } = await fetchList(full || !newest ? null : Math.max(0, Math.floor(newest) - RECHECK_BACK_S), cancelled);
  if (cancelled()) throw new Cancelled();
  await putMany('activities', list.map(activity => ({ id: activity.id, activity, fetchedAt: now })));
  // Only a complete list can prove a run is gone; a cut-off list would delete the oldest runs.
  if (full && complete) {
    const live = new Set(list.map(a => a.id));
    const tracks = await getAll('tracks');
    await deleteMany('activities', cached.filter(a => !live.has(a.id)).map(a => a.id));
    await deleteMany('tracks', tracks.filter(t => !live.has(t.id)).map(t => t.id));
    await setMeta(LAST_FULL_LIST, now);
  }
  const before = new Set(cached.map(a => a.id));
  return list.filter(a => !before.has(a.id)).length;
}

/** Runs whose track is missing, from an older format, or due a refresh; newest first. */
async function tracksToFetch(now: number) {
  const [acts, tracks] = await Promise.all([getAll('activities'), getAll('tracks')]);
  const fresh = new Set(tracks.filter(t => t.v === TRACK_FORMAT && !needsRefresh(t.fetchedAt, now)).map(t => t.id));
  return acts.filter(a => !a.activity.manual && !fresh.has(a.id))
    .sort((a, b) => b.activity.startDate.localeCompare(a.activity.startDate));
}

async function syncTracks(now: number, onProgress: (p: SyncProgress) => void, cancelled: IsCancelled): Promise<number> {
  const todo = await tracksToFetch(now);
  const batch = todo.slice(0, TRACKS_PER_SYNC);
  let done = 0;
  let stopped = false;
  onProgress({ done, total: batch.length });
  const queue = [...batch];
  const worker = async () => {
    for (let next = queue.shift(); next && !stopped; next = queue.shift()) {
      if (cancelled()) throw new Cancelled();
      try {
        const { track, moving, bests } = await getJson(`/api/strava/activities/${next.id}/track`, trackResponseSchema);
        if (cancelled()) throw new Cancelled();
        await putMany('tracks', [{ id: next.id, track, moving, bests, v: TRACK_FORMAT, fetchedAt: Date.now() }]);
      } catch (err) {
        if (err instanceof GoneOnStrava) {
          // Deleted on Strava since the last list: drop it here too and carry on.
          await deleteMany('activities', [next.id]);
          await deleteMany('tracks', [next.id]);
        } else {
          stopped = true;
          if (err instanceof SyncStop && err.result.kind === 'rate_limited') {
            throw new SyncStop({ ...err.result, remaining: queue.length + 1 + (todo.length - batch.length) });
          }
          throw err;
        }
      }
      done++;
      onProgress({ done, total: batch.length });
    }
  };
  await Promise.all(Array.from({ length: TRACK_CONCURRENCY }, worker));
  return todo.length - batch.length;
}

/** Newest runs first, so the home screen fills in before the history does. */
/** force: the runner asked (refresh button, just connected); otherwise skipped within MIN_SYNC_GAP_MS of the last check. */
export async function syncWithStrava(onProgress: (p: SyncProgress) => void, cancelled: IsCancelled, force = false): Promise<SyncResult | null> {
  const now = Date.now();
  try {
    await purgeExpired(now);
    const last = await getMeta(LAST_SYNC);
    // A clock set back (last in the future) never blocks a check.
    const gap = force ? MIN_MANUAL_GAP_MS : MIN_SYNC_GAP_MS;
    if (last !== null && now >= last && now - last < gap) {
      const tracksLeft = (await tracksToFetch(now)).length;
      return force ? { kind: 'done', added: 0, tracksLeft, nextCheckAt: last + gap } : { kind: 'done', added: 0, tracksLeft };
    }
    await setMeta(LAST_SYNC, now);
    const added = await syncList(now, cancelled);
    const tracksLeft = await syncTracks(now, onProgress, cancelled);
    return { kind: 'done', added, tracksLeft };
  } catch (err) {
    if (err instanceof Cancelled) return null;
    if (err instanceof SyncStop) return err.result;
    if (err instanceof GoneOnStrava) return { kind: 'error', message: 'Strava did not answer. Try again in a minute.' };
    console.error('[sync] unexpected failure', err);
    return { kind: 'error', message: 'Something went wrong while updating. Try again.' };
  }
}

export async function deleteAllCachedData(): Promise<void> {
  await clearAll();
}
