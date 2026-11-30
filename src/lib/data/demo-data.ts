// Moeen's own runs for the public demo, built from his Strava archive (not the API) by
// scripts/build-demo.ts. Each start there is the centre of the nearest town, never the real start point.
import { z } from 'zod';
import type { Run } from '@/core/types';

export const DEMO_URL = '/demo/moeen.json';

const demoSchema = z.object({
  exportedAt: z.iso.date(),
  runs: z.array(z.object({
    id: z.string().max(40),
    date: z.iso.datetime(),
    name: z.string().max(80),
    distM: z.number().positive(),
    elapsed: z.number().positive(),
    moving: z.number().positive(),
    tempC: z.number().nullable(),
    routeName: z.string().max(20).nullable(),
    start: z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]).nullable(),
    track: z.array(z.number()),
    movingTrack: z.array(z.number()).nullable(),
  })).max(2000),
});

export interface DemoData { runs: Run[]; now: Date; exportedAt: string }

/** Validates the demo file and turns it into runs. Null when the shape is wrong. */
export function parseDemo(json: unknown, now: Date): DemoData | null {
  const parsed = demoSchema.safeParse(json);
  if (!parsed.success) { console.error('[demo] unexpected file shape', parsed.error.issues[0]?.message); return null; }
  const runs: Run[] = parsed.data.runs.map(r => ({
    ...r, date: new Date(r.date), markedRace: false, stravaBests: null,
  }));
  return { runs, now, exportedAt: parsed.data.exportedAt };
}

/** Null when the file is missing or malformed; the caller shows the welcome screen again. */
export async function loadDemo(): Promise<DemoData | null> {
  try {
    const res = await fetch(DEMO_URL, { cache: 'no-store' });
    if (!res.ok) { console.error('[demo] file not available', res.status); return null; }
    return parseDemo(await res.json(), new Date());
  } catch (err) {
    console.error('[demo] could not load', err);
    return null;
  }
}
