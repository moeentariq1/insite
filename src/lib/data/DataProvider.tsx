'use client';
// The app's single source of runs. Sample mode builds the made-up runner in memory;
// Strava mode reads the browser cache, then syncs in the background.
import { TERMS_VERSION } from '@/core/legal';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Dataset, Edits, Run } from '@/core/types';
import { createDataset, EMPTY_EDITS } from '@/core/dataset';
import { buildSampleData } from '@/core/sample-data';
import { loadDemo } from './demo-data';
import { deleteAllCachedData, purgeExpired, readCache, syncWithStrava, type SyncResult } from '../sync/sync';
import { clearEdits, MODE_STORAGE_KEY, readEdits, readMode, runsFromCache, writeEdits, writeMode, type Mode } from './local-state';
import { disconnectStrava, fetchStatus } from './server-calls';

export type SyncState =
  /**
   * nextCheckAt: a refresh came too soon after the last check; say when the next one can go.
   * added: how many new runs the last refresh found, so a press always ends with an answer.
   */
  | { phase: 'idle'; tracksLeft: number; nextCheckAt?: number; added?: number }
  | { phase: 'syncing'; done: number; total: number }
  | { phase: 'signed_out' }
  /** daily: Strava's day limit is used up, so the wait runs to the next day rather than minutes. */
  | { phase: 'rate_limited'; retryAt: number; remaining: number; daily: boolean; own: boolean }
  | { phase: 'error'; message: string };

type Phase = 'booting' | 'welcome' | 'ready';

/** What happened on the last "delete everything", shown on the welcome screen. */
export type DemoStart = 'opened' | 'failed' | 'cancelled';

export interface DeleteOutcome {
  /** True: Strava confirmed. False: it did not. Null: there was no Strava session to revoke. */
  revoked: boolean | null;
  /** False if this browser's run store could not be cleared. */
  wiped: boolean;
  /** Set when the server had already ended the connection (owner, inactivity or Strava). */
  reason?: 'removed';
}

interface DataContextValue {
  phase: Phase;
  mode: Mode | null;
  ds: Dataset | null;
  edits: Edits;
  sync: SyncState;
  /** Whether this deployment has Strava keys. Null until checked. */
  configured: boolean | null;
  /** The runner's first name from Strava, for the greeting. Null in sample mode. */
  firstName: string | null;
  lastDelete: DeleteOutcome | null;
  /** This runner owns the site and may manage connections. */
  admin: boolean;
  startSample(): void;
  /** Moeen's own runs (from his export). 'cancelled' when a newer start or delete took over. */
  startDemo(): Promise<DemoStart>;
  /** Export date of the demo runs, in demo mode only. */
  demoExportedAt: string | null;
  /** Only call after the runner has ticked the terms agreement. */
  connectStrava(): void;
  resync(): void;
  updateEdits(change: (e: Edits) => Edits): void;
  /** Disconnects Strava, deletes cached runs and edits, back to the welcome screen. Never throws. */
  deleteEverything(): Promise<DeleteOutcome>;
}

const DataContext = createContext<DataContextValue | null>(null);
/** Rebuild the screens every few tracks during a long first sync, not on every one. */
const RELOAD_EVERY_TRACKS = 8;
/** A wait longer than this means Strava's daily limit, not the 15-minute one. */
const DAILY_WAIT_MS = 20 * 60 * 1000;
/** While open, re-check this often: expiry, deletions on Strava, and the next batch of tracks. */
const TICK_MS = 15 * 60_000;
const IDLE: SyncState = { phase: 'idle', tracksLeft: 0 };
/** A check the runner asked for stays on screen at least this long, so it reads as a check, not a flicker. */
const MIN_CHECK_SHOWN_MS = 1200;
const pause = (ms: number) => new Promise<void>(resolve => { window.setTimeout(resolve, ms); });

function toSyncState(r: SyncResult): SyncState {
  switch (r.kind) {
    case 'done': return r.nextCheckAt ? { phase: 'idle', tracksLeft: r.tracksLeft, nextCheckAt: r.nextCheckAt } : { phase: 'idle', tracksLeft: r.tracksLeft };
    case 'signed_out': case 'removed': return { phase: 'signed_out' };
    case 'rate_limited': return { phase: 'rate_limited', retryAt: r.retryAt, remaining: r.remaining, daily: r.retryAt - Date.now() > DAILY_WAIT_MS, own: r.own };
    case 'error': return { phase: 'error', message: r.message };
  }
}

/** Removes ?connected=1 left by the OAuth callback. True when it was there. */
function consumeConnectedFlag(): boolean {
  const url = new URL(window.location.href);
  if (url.searchParams.get('connected') !== '1') return false;
  url.searchParams.delete('connected');
  history.replaceState(null, '', url);
  return true;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('booting');
  const [mode, setMode] = useState<Mode | null>(null);
  const [base, setBase] = useState<{ runs: readonly Run[]; now: Date } | null>(null);
  const [edits, setEdits] = useState<Edits | null>(null);
  const [sync, setSync] = useState<SyncState>(IDLE);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [demoExportedAt, setDemoExportedAt] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [lastDelete, setLastDelete] = useState<DeleteOutcome | null>(null);
  const syncing = useRef(false);
  const syncRef = useRef<SyncState>(IDLE);
  /** Bumped on delete or switching to the sample: any sync still running stops writing state. */
  const generation = useRef(0);

  useEffect(() => { syncRef.current = sync; }, [sync]);

  const loadStravaCache = useCallback(async (cancelled: () => boolean) => {
    const { activities, tracks } = await readCache();
    if (!cancelled()) setBase({ runs: runsFromCache(activities, tracks), now: new Date() });
  }, []);

  /** Deletes every run, track and edit in this browser and goes back to the welcome screen. */
  const wipeLocal = useCallback(async (outcome: DeleteOutcome): Promise<DeleteOutcome> => {
    generation.current++;
    let wiped = true;
    try {
      await deleteAllCachedData();
    } catch (err) {
      console.error('[data] could not clear the run store', err);
      wiped = false;
    }
    clearEdits('strava');
    clearEdits('sample');
    clearEdits('demo');
    writeMode('disconnected');
    // A removed connection's cookie is cleared only now, once this browser's copy is gone.
    if (outcome.reason === 'removed') await disconnectStrava();
    const done = { ...outcome, wiped };
    setLastDelete(done);
    setBase(null); setEdits(null); setMode(null); setSync(IDLE); setFirstName(null); setAdmin(false);
    setPhase('welcome');
    return done;
  }, []);

  const runSync = useCallback(async (force = false) => {
    if (syncing.current) return;
    syncing.current = true;
    const mine = generation.current;
    const cancelled = () => generation.current !== mine;
    setSync({ phase: 'syncing', done: 0, total: 0 });
    const started = Date.now();
    try {
      const result = await syncWithStrava(p => {
        if (cancelled()) return;
        setSync({ phase: 'syncing', ...p });
        if (p.done > 0 && (p.done % RELOAD_EVERY_TRACKS === 0 || p.done === p.total)) {
          loadStravaCache(cancelled).catch(err => console.error('[data] cache reload failed', err));
        }
      }, cancelled, force);
      if (cancelled() || result === null) return;
      await loadStravaCache(cancelled);
      if (cancelled()) return;
      if (result.kind === 'removed') {
        await wipeLocal({ revoked: true, wiped: true, reason: 'removed' });
        return;
      }
      const asked = force && !(result.kind === 'done' && result.nextCheckAt !== undefined);
      if (asked) {
        await pause(MIN_CHECK_SHOWN_MS - (Date.now() - started));
        if (cancelled()) return;
      }
      setSync(asked && result.kind === 'done' ? { phase: 'idle', tracksLeft: result.tracksLeft, added: result.added } : toSyncState(result));
    } catch (err) {
      console.error('[data] sync or reload failed', err);
      if (!cancelled()) setSync({ phase: 'error', message: 'Could not read your saved runs. Try again.' });
    } finally {
      syncing.current = false;
    }
  }, [loadStravaCache, wipeLocal]);

  /** force: check Strava now even if it was checked minutes ago (straight after connecting). */
  const enterStrava = useCallback(async (connected: boolean, force = false) => {
    writeMode('strava');
    setMode('strava');
    setEdits(readEdits('strava'));
    const mine = generation.current;
    await loadStravaCache(() => generation.current !== mine);
    setPhase('ready');
    if (connected) await runSync(force);
    else setSync({ phase: 'signed_out' });
  }, [loadStravaCache, runSync]);

  const startSample = useCallback(() => {
    generation.current++;
    const sample = buildSampleData();
    writeMode('sample');
    setMode('sample');
    setEdits(readEdits('sample', sample.edits));
    setBase({ runs: sample.runs, now: sample.now });
    setSync(IDLE);
    setPhase('ready');
  }, []);

  const startDemo = useCallback(async (): Promise<DemoStart> => {
    const mine = ++generation.current;
    const demo = await loadDemo();
    if (generation.current !== mine) return 'cancelled';
    if (!demo) return 'failed';
    writeMode('demo');
    setMode('demo');
    setEdits(readEdits('demo'));
    setBase({ runs: demo.runs, now: demo.now });
    setDemoExportedAt(demo.exportedAt);
    setSync(IDLE);
    setPhase('ready');
    return 'opened';
  }, []);

  useEffect(() => {
    const boot = async () => {
      const justConnected = consumeConnectedFlag();
      const stored = readMode();
      const status = await fetchStatus();
      setConfigured(status.configured);
      setFirstName(status.connected && status.firstName ? status.firstName.trim() || null : null);
      setAdmin(status.connected && status.admin);
      if (status.removed && stored === 'strava') {
        await wipeLocal({ revoked: true, wiped: true, reason: 'removed' });
        return;
      }
      // A leftover session only re-enters Strava mode on a first visit, never after a delete.
      if (justConnected || stored === 'strava' || (stored === null && status.connected)) {
        // Server unavailable: try the sync anyway, which reports the outage without the "signed out" advice.
        await enterStrava(status.connected || status.unavailable, justConnected);
      } else if (stored === 'sample') {
        startSample();
      } else if (stored === 'demo') {
        if ((await startDemo()) === 'failed') setPhase('welcome');
      } else {
        setPhase('welcome');
      }
    };
    boot().catch(err => { console.error('[data] boot failed', err); setPhase('welcome'); });
  }, [enterStrava, startSample, startDemo, wipeLocal]);

  // While open: purge on schedule (policy §6.2) and, when visible, sync (deletions, next batch).
  useEffect(() => {
    if (mode !== 'strava' || phase !== 'ready') return;
    const tick = () => {
      const s = syncRef.current;
      const blocked = s.phase === 'signed_out' || (s.phase === 'rate_limited' && Date.now() < s.retryAt);
      if (document.visibilityState === 'visible' && !blocked) {
        runSync().catch(err => console.error('[data] periodic sync failed', err));
        return;
      }
      const mine = generation.current;
      purgeExpired()
        .then(() => loadStravaCache(() => generation.current !== mine))
        .catch(err => console.error('[data] periodic purge failed', err));
    };
    const id = window.setInterval(tick, TICK_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [mode, phase, runSync, loadStravaCache]);

  // Another tab connected, disconnected or switched to the sample: start again from its state.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === MODE_STORAGE_KEY) window.location.reload(); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const connectStrava = useCallback(() => {
    // A Route Handler that redirects to Strava, so it needs a full page load, not client navigation.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/api/auth/login?terms=${TERMS_VERSION}`);
  }, []);

  const updateEdits = useCallback((change: (e: Edits) => Edits) => {
    if (!mode) return;
    setEdits(prev => (prev ? change(prev) : prev));
  }, [mode]);

  // Saved outside the state updater so a storage failure can't break the render.
  useEffect(() => { if (mode && edits) writeEdits(mode, edits); }, [mode, edits]);

  const deleteEverything = useCallback(async (): Promise<DeleteOutcome> => {
    generation.current++;
    // Always asked, whatever the mode: a session cookie can outlive the mode it was made in.
    const result = await disconnectStrava();
    const revoked = mode === 'strava' ? result : result === true ? true : null;
    return wipeLocal({ revoked, wiped: true });
  }, [mode, wipeLocal]);

  const resync = useCallback(() => {
    runSync(true).catch(err => console.error('[data] sync failed', err));
  }, [runSync]);

  const ds = useMemo(() => (base && edits ? createDataset(base.runs, edits, base.now) : null), [base, edits]);

  const value = useMemo<DataContextValue>(() => ({
    phase, mode, ds, edits: edits ?? EMPTY_EDITS, sync, configured, firstName: mode === 'strava' ? firstName : null, lastDelete, admin: mode === 'strava' && admin,
    startSample, startDemo, demoExportedAt: mode === 'demo' ? demoExportedAt : null, connectStrava, resync, updateEdits, deleteEverything,
  }), [phase, mode, ds, edits, sync, configured, firstName, lastDelete, admin, startSample, startDemo, demoExportedAt, connectStrava, resync, updateEdits, deleteEverything]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('[data] useData must be used inside DataProvider');
  return ctx;
}

/** For screens rendered only once runs are loaded (the shell guarantees it). */
export function useDataset(): Omit<DataContextValue, 'ds'> & { ds: Dataset } {
  const ctx = useData();
  if (!ctx.ds) throw new Error('[data] dataset not ready');
  return { ...ctx, ds: ctx.ds };
}
