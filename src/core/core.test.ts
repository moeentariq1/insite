import { describe, expect, it } from 'vitest';
import { buildSampleData } from './sample-data';
import { createDataset } from './dataset';
import { distanceByKey } from './distances';
import { bestSummary, ranked, progression } from './rankings';
import { latestContext } from './latest';
import { defaultFilters, applyFilters } from './filters';
import { trackFromStreams, movingTrackFromStreams, bestWindow, gpsSuspect } from './track';
import { compareRuns } from './compare';
import { kmColumn, defaultBracket, dragBracket, linkBracket, isLinked, stretchOf, rangeLabel, cellLabel } from './stretch';
import { fmtTime, fmtGap, fmtSecs, fmtStretch, ordinal, fmtDate } from './format';
import { customDistance } from './distances';
import type { Run } from './types';

const STORY_DATE = new Date('2026-12-03T20:00:00');
const sample = buildSampleData(STORY_DATE);
const ds = createDataset(sample.runs, sample.edits, sample.now);
const fiveK = distanceByKey('5k')!;
const tenK = distanceByKey('10k')!;

function runWith(track: number[], overrides: Partial<Run> = {}): Run {
  return {
    id: 'x', date: new Date('2026-11-01T07:00:00'), name: 'Test', distM: (track.length - 1) * 10,
    elapsed: track[track.length - 1], moving: track[track.length - 1], tempC: null, markedRace: false,
    start: null, track, movingTrack: null, stravaBests: null, routeName: null, ...overrides,
  };
}

describe('trackFromStreams', () => {
  it('interpolates time at every 10 m', () => {
    const track = trackFromStreams([0, 20, 40], [0, 10, 20]);
    expect(track).toEqual([0, 5, 10, 15, 20]);
  });

  it('keeps a pause as a jump in time at the same distance', () => {
    const track = trackFromStreams([0, 10, 10, 20], [0, 5, 65, 70]);
    expect(track?.[2]).toBe(70);
  });

  it('rejects streams of different lengths', () => {
    expect(trackFromStreams([0, 10], [0])).toBeNull();
  });
});

describe('best efforts', () => {
  it('finds the fastest window inside a run', () => {
    const run = runWith([0, 5, 8, 11, 20]);
    expect(bestWindow(run, 20)).toEqual({ time: 6, startM: 10 });
  });

  it('ranks a half marathon of exactly 21,097 m, adding the leftover 7 m', () => {
    const steady = Array.from({ length: 2110 }, (_, i) => i * 3); // 3 s per 10 m, 2109 steps = 21,090 m
    const run = runWith(steady, { distM: 21097 });
    const half = distanceByKey('half')!;
    const w = bestWindow(run, half.m);
    expect(w?.time).toBeCloseTo(2109 * 3 + 0.7 * 3, 5);
    const one = createDataset([run], { ...sample.edits, hidden: [] }, new Date('2026-11-02T00:00:00'));
    expect(ranked(one, half, defaultFilters()).count).toBe(1);
  });

  it('lists a run just short of a distance as near, never dropping it', () => {
    const steady = Array.from({ length: 500 }, (_, i) => i * 3);
    const run = runWith(steady, { distM: 4999.5 });
    const five = distanceByKey('5k')!;
    expect(bestWindow(run, five.m)).toBeNull();
    const one = createDataset([run], { ...sample.edits, hidden: [] }, new Date('2026-11-02T00:00:00'));
    const rows = ranked(one, five, defaultFilters()).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0].near).toBe(true);
  });

  it('returns null when the run is shorter than the distance', () => {
    expect(bestWindow(runWith([0, 5]), 1000)).toBeNull();
  });

  it('flags a 1 km stretch far faster than the run pace as a GPS error', () => {
    const glitch = ds.runs.find(r => r.name === 'Evening run' && r.distM === 6100)!;
    expect(gpsSuspect(glitch, ds.confirmed)).toBe(true);
    expect(gpsSuspect(glitch, new Set([glitch.id]))).toBe(false);
  });
});

describe('sample runner', () => {
  it('never dates a run after the real date, before or after the story date', () => {
    for (const realNow of [new Date('2026-11-30T12:00:00'), new Date('2027-03-15T08:00:00')]) {
      const s = buildSampleData(realNow);
      expect(s.now.getTime()).toBeLessThanOrEqual(realNow.getTime());
      expect(Math.max(...s.runs.map(r => r.date.getTime()))).toBeLessThanOrEqual(realNow.getTime());
    }
  });

  it('sets a new 5k best on the latest run', () => {
    const ctx = latestContext(ds)!;
    expect(ctx.run.name).toBe('Lake path 5k');
    const five = ctx.inside.find(x => x.dist.key === '5k')!;
    expect(five.newBest).toBe(true);
    expect(five.beat).toBeGreaterThan(0);
    expect(bestSummary(ds, fiveK)!.run.id).toBe(ctx.run.id);
  });

  it('compares the latest run with the last run on the same route', () => {
    const ctx = latestContext(ds)!;
    expect(ctx.prev?.routeName).toBe('Lake path');
    expect(ctx.paceDiff).toBeGreaterThan(0);
  });

  it('keeps GPS-suspect runs out of the progression and ranks them last', () => {
    const list = ranked(ds, distanceByKey('1k')!, defaultFilters());
    const suspect = list.rows.filter(r => r.suspect);
    expect(suspect.length).toBeGreaterThan(0);
    expect(suspect.every(r => r.rank === null)).toBe(true);
    expect(progression(ds, distanceByKey('1k')!).some(p => p.run.name === 'Evening run' && p.run.distM === 6100)).toBe(false);
  });

  it('shows the 4.95 km tempo as a near-miss, never a best', () => {
    const row = ranked(ds, fiveK, defaultFilters()).rows.find(r => r.run.name === 'Lake path tempo')!;
    expect(row.near).toBe(true);
    expect(row.rank).toBeNull();
  });

  it('hides hidden runs unless asked', () => {
    const tunnel = (f = defaultFilters()) => applyFilters(ds, f).some(r => r.name === 'Tunnel run');
    expect(tunnel()).toBe(false);
    expect(tunnel({ ...defaultFilters(), showHidden: true })).toBe(true);
  });

  it('gives the Bests hero the best of the filtered runs', () => {
    const all = bestSummary(ds, fiveK)!;
    const old = bestSummary(ds, fiveK, { ...defaultFilters(), type: 'race' });
    expect(old === null || old.time >= all.time).toBe(true);
    expect(bestSummary(ds, fiveK, defaultFilters())?.time).toBe(all.time);
  });

  it('finds 10k efforts and the marked race', () => {
    const races = ranked(ds, tenK, { ...defaultFilters(), type: 'race' });
    expect(races.rows.map(r => r.run.name)).toEqual(['City 10K']);
  });
});

describe('compare', () => {
  it('reports seconds ahead along the way and per km', () => {
    const a = runWith(Array.from({ length: 201 }, (_, i) => i * 3));
    const b = runWith(Array.from({ length: 201 }, (_, i) => i * 3.1), { id: 'y' });
    const c = compareRuns(a, b)!;
    expect(c.lenM).toBe(2000);
    expect(c.total).toBeCloseTo(20, 5);
    expect(c.kmRows).toHaveLength(2);
    expect(c.kmRows[0].diff).toBeCloseTo(10, 5);
  });

  it('returns null when a run has no track', () => {
    expect(compareRuns(runWith([0, 1, 2]), runWith([0, 1], { track: null }))).toBeNull();
  });
});

describe('stretch bracket', () => {
  // 5.3 km at 3 s per 10 m and 7 km at 3.1 s per 10 m.
  const short = Array.from({ length: 531 }, (_, i) => i * 3);
  const long = Array.from({ length: 701 }, (_, i) => i * 3.1);
  const cols = { a: kmColumn(short), b: kmColumn(long) };

  it('cuts a run into whole km with the leftover as a tail', () => {
    expect(cols.a.cells).toHaveLength(5);
    expect(cols.a.cells[1]).toEqual({ startM: 1000, time: 300 });
    expect(cols.a.tail).toEqual({ lenM: 300, time: 90 });
    expect(cols.b.tail).toBeNull();
  });

  it('lines km up on the start of a best stretch', () => {
    const col = kmColumn(long, 2100);
    expect(col.lead).toBe(2);
    expect(col.cells[0].startM).toBe(100);
    expect(col.cells[col.lead].startM).toBe(2100);
    expect(col.cells).toHaveLength(6);
    expect(col.tail?.lenM).toBe(900);
    expect(cellLabel(col, 2)).toBe('2.1');
    expect(rangeLabel(col, 2, 2)).toBe('2.1 to 4.1 km');
  });

  it('starts over as much as both runs share, or the distance compared', () => {
    expect(defaultBracket(cols, null)).toEqual({ a: 0, b: 0, len: 5 });
    expect(defaultBracket(cols, 3)).toEqual({ a: 0, b: 0, len: 3 });
    expect(defaultBracket({ a: kmColumn([0, 1, 2]), b: cols.b }, null)).toBeNull();
    expect(defaultBracket(cols, 0.4)).toBeNull();
  });

  it('slides and resizes both sides together when linked, one km at a time, inside both runs', () => {
    const start = { a: 0, b: 0, len: 2 };
    expect(dragBracket(cols, start, 'a', 'body', 1, true)).toEqual({ a: 1, b: 1, len: 2 });
    expect(dragBracket(cols, start, 'b', 'body', 9, true)).toEqual({ a: 3, b: 3, len: 2 });
    expect(dragBracket(cols, start, 'a', 'body', -4, true)).toEqual(start);
    expect(dragBracket(cols, start, 'a', 'end', 9, true)).toEqual({ a: 0, b: 0, len: 5 });
    expect(dragBracket(cols, start, 'a', 'end', -9, true)).toEqual({ a: 0, b: 0, len: 1 });
    expect(dragBracket(cols, { a: 2, b: 2, len: 2 }, 'b', 'start', -1, true)).toEqual({ a: 1, b: 1, len: 3 });
    expect(dragBracket(cols, { a: 2, b: 2, len: 2 }, 'b', 'start', 5, true)).toEqual({ a: 3, b: 3, len: 1 });
  });

  it('slides each side on its own when unlinked, keeping the same length', () => {
    const start = { a: 0, b: 0, len: 5 };
    const lastFive = dragBracket(cols, start, 'b', 'body', 9, false);
    expect(lastFive).toEqual({ a: 0, b: 2, len: 5 });
    expect(isLinked(cols, lastFive)).toBe(false);
    // Growing one side past the room the other has left slides the other side back.
    expect(dragBracket(cols, { a: 0, b: 5, len: 2 }, 'a', 'end', 2, false)).toEqual({ a: 0, b: 3, len: 4 });
    // A side can never grow past the other run's whole length.
    expect(dragBracket(cols, { a: 0, b: 0, len: 5 }, 'b', 'end', 2, false)).toEqual({ a: 0, b: 0, len: 5 });
    expect(linkBracket(cols, lastFive)).toEqual({ a: 0, b: 0, len: 5 });
    expect(linkBracket(cols, { a: 1, b: 5, len: 2 })).toEqual({ a: 1, b: 1, len: 2 });
  });

  it('adds up the bracketed km of each run and pairs them in order', () => {
    const s = stretchOf(cols, { a: 0, b: 5, len: 2 });
    expect(s.timeA).toBeCloseTo(600, 5);
    expect(s.timeB).toBeCloseTo(620, 5);
    expect(s.diff).toBeCloseTo(20, 5);
    expect(s.pairs.map(p => [p.a.startM, p.b.startM])).toEqual([[0, 5000], [1000, 6000]]);
    expect(rangeLabel(cols.b, 5, 2)).toBe('km 6 to 7');
    expect(rangeLabel(cols.a, 1, 1)).toBe('km 2');
  });
});

describe('format', () => {
  it('spells September in full and shortens only Sept', () => {
    expect(fmtDate(new Date('2026-09-14T12:00:00'), { month: 'long', year: 'numeric' })).toBe('September 2026');
    expect(fmtDate(new Date('2026-09-14T12:00:00'))).toBe('14 Sep');
  });

  it('formats times, gaps and ordinals', () => {
    expect(fmtTime(1620)).toBe('27:00');
    expect(fmtTime(3650)).toBe('1:00:50');
    expect(fmtGap(-32)).toBe('-32s');
    expect(fmtGap(65)).toBe('+1:05');
    expect(fmtGap(0.2)).toBe('level');
    expect(fmtSecs(32.4)).toBe('32s');
    expect(fmtSecs(-332)).toBe('5:32');
    expect([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st']);
  });
});

describe('distances', () => {
  it('describes where a best stretch sits in a longer run', () => {
    expect(fmtStretch('5k', 5000, 7000, 0, 'km')).toBe('First 5k of a 7.0 km run');
    expect(fmtStretch('5k', 5000, 10300, 5290, 'km')).toBe('Last 5k of a 10.3 km run');
    expect(fmtStretch('5k', 5000, 10300, 2100, 'km')).toBe('5k from 2.1 km of a 10.3 km run');
  });

  it('accepts typed-in distances in range and reuses a standard one', () => {
    expect(customDistance(8000)?.label).toBe('8k');
    expect(customDistance(12500)?.label).toBe('12.5k');
    expect(customDistance(800)?.label).toBe('800 m');
    expect(customDistance(5000)?.key).toBe('5k');
    expect(customDistance(150)).toBeNull();
    expect(customDistance(Number.NaN)).toBeNull();
    expect(customDistance(200_000)).toBeNull();
  });
});

describe('timing', () => {
  it('uses Strava\'s own best effort when it has one for the distance', () => {
    const run = runWith(Array.from({ length: 101 }, (_, i) => i * 3), { stravaBests: { 1000: { time: 297, startM: 0 } } });
    expect(bestWindow(run, 1000)).toEqual({ time: 297, startM: 0 });
    expect(bestWindow(run, 500)?.time).toBe(150);
  });

  it('takes Strava\'s stopped seconds out of the slowest moments first', () => {
    // A 60 s pause at 10 m; Strava says 60 s stopped.
    expect(movingTrackFromStreams([0, 10, 10, 20], [0, 5, 65, 70], 60)).toEqual([0, 5, 10]);
    // Strava says only 20 s stopped: the pause keeps 40 s.
    expect(movingTrackFromStreams([0, 10, 10, 20], [0, 5, 65, 70], 20)).toEqual([0, 5, 50]);
    // Nothing stopped: same as elapsed.
    expect(movingTrackFromStreams([0, 10, 20], [0, 5, 10], 0)).toEqual([0, 5, 10]);
  });

  it('switches every run to its moving clock in a moving-time dataset', () => {
    const run = runWith([0, 5, 70], { elapsed: 70, moving: 10, movingTrack: [0, 5, 10], stravaBests: { 20: { time: 70, startM: 0 } } });
    const moving = createDataset([run], { ...sample.edits, hidden: [], timing: 'moving' }, new Date('2026-11-02T00:00:00'));
    expect(moving.runs[0].elapsed).toBe(10);
    expect(bestWindow(moving.runs[0], 20)?.time).toBe(10);
    const elapsed = createDataset([run], { ...sample.edits, hidden: [], timing: 'elapsed' }, new Date('2026-11-02T00:00:00'));
    expect(bestWindow(elapsed.runs[0], 20)?.time).toBe(70);
  });
});
