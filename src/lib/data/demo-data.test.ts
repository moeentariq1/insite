import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDemo } from './demo-data';
import { createDataset, EMPTY_EDITS } from '../../core/dataset';
import { bestSummary } from '../../core/rankings';
import { distanceByKey } from '../../core/distances';

const file: unknown = JSON.parse(readFileSync(join(process.cwd(), 'public/demo/moeen.json'), 'utf8'));

describe('demo file', () => {
  it('parses, carries only town-centre starts and no Strava ids, and ranks a 5k', () => {
    const demo = parseDemo(file, new Date('2026-12-01T12:00:00Z'));
    expect(demo).not.toBeNull();
    expect(demo!.runs.length).toBeGreaterThan(0);
    expect(demo!.runs.every(r => /^demo-\d+$/.test(r.id))).toBe(true);
    // Town tiles store coordinates to 2 decimals; anything finer would be a real start point.
    const twoDp = (x: number) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-6;
    expect(demo!.runs.every(r => r.start === null || (twoDp(r.start[0]) && twoDp(r.start[1])))).toBe(true);
    const ds = createDataset(demo!.runs, EMPTY_EDITS, demo!.now);
    expect(bestSummary(ds, distanceByKey('5k')!)).not.toBeNull();
  });

  it('rejects a file of the wrong shape', () => {
    expect(parseDemo({ runs: [{ id: 1 }] }, new Date())).toBeNull();
  });
});
