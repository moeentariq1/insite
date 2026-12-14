// Small values kept in localStorage: which mode the app is in, and the runner's own edits.
import { z } from 'zod';
import { DISTANCE_KEYS, type Edits, type Run } from '@/core/types';
import { EMPTY_EDITS } from '@/core/dataset';
import type { CachedActivity, CachedTrack } from '../cache/idb';

const MODE_KEY = 'insite.mode';
const editsKey = (mode: Mode) => `insite.edits.${mode}`;

/** sample: a made-up runner. demo: Moeen's own runs from his export. strava: the visitor's own runs. */
export type Mode = 'sample' | 'demo' | 'strava';
/** 'disconnected' is written after a delete, so boot never re-imports from a leftover session. */
export type StoredMode = Mode | 'disconnected';
export const MODE_STORAGE_KEY = MODE_KEY;

// Each field falls back on its own, so one new field in a later version doesn't wipe the rest.
const editsSchema = z.object({
  hidden: z.array(z.string()).catch(EMPTY_EDITS.hidden),
  raceMarks: z.record(z.string(), z.boolean()).catch(EMPTY_EDITS.raceMarks),
  confirmed: z.array(z.string()).catch(EMPTY_EDITS.confirmed),
  shownDistances: z.array(z.enum(DISTANCE_KEYS)).catch(EMPTY_EDITS.shownDistances),
  units: z.enum(['km', 'mi']).catch(EMPTY_EDITS.units),
  placeNames: z.record(z.string().max(120), z.string().max(40)).catch(EMPTY_EDITS.placeNames),
  timing: z.enum(['elapsed', 'moving']).catch(EMPTY_EDITS.timing),
});

/** localStorage throws when disabled or full (some private modes). The app still runs, unsaved. */
function safely<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (err) {
    console.warn('[local-state] storage unavailable', err);
    return fallback;
  }
}

export function readMode(): StoredMode | null {
  const v = safely(() => localStorage.getItem(MODE_KEY), null);
  return v === 'sample' || v === 'demo' || v === 'strava' || v === 'disconnected' ? v : null;
}

export function writeMode(mode: StoredMode | null): void {
  safely(() => (mode ? localStorage.setItem(MODE_KEY, mode) : localStorage.removeItem(MODE_KEY)), undefined);
}

/** Edits are kept per mode so the sample runner's choices never touch real runs. */
export function readEdits(mode: Mode, fallback: Edits = EMPTY_EDITS): Edits {
  try {
    const raw = localStorage.getItem(editsKey(mode));
    if (!raw) return fallback;
    const parsed = editsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function writeEdits(mode: Mode, edits: Edits): void {
  safely(() => localStorage.setItem(editsKey(mode), JSON.stringify(edits)), undefined);
}

export function clearEdits(mode: Mode): void {
  safely(() => localStorage.removeItem(editsKey(mode)), undefined);
}

function stravaBestsOf(t: CachedTrack | undefined): Run['stravaBests'] {
  if (!t?.bests?.length) return null;
  return Object.fromEntries(t.bests.map(b => [b.m, { time: b.time, startM: b.startM }]));
}

export function runsFromCache(activities: CachedActivity[], tracks: CachedTrack[]): Run[] {
  const trackById = new Map(tracks.map(t => [t.id, t]));
  return activities.map(({ activity: a }) => ({
    id: a.id,
    date: new Date(a.startDate),
    name: a.name,
    distM: a.distM,
    elapsed: a.elapsed,
    moving: a.moving,
    tempC: a.tempC,
    markedRace: a.race,
    start: a.start,
    track: trackById.get(a.id)?.track ?? null,
    movingTrack: trackById.get(a.id)?.moving ?? null,
    stravaBests: stravaBestsOf(trackById.get(a.id)),
    routeName: null,
  }));
}

const hintKey = (name: string) => `insite.hint.${name}`;

/** True once the runner has closed a one-time tip, so it never comes back on this device. */
export function readHintClosed(name: string): boolean {
  return safely(() => localStorage.getItem(hintKey(name)) === '1', false);
}

export function writeHintClosed(name: string): void {
  safely(() => localStorage.setItem(hintKey(name), '1'), undefined);
}
