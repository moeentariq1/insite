import { describe, expect, it } from 'vitest';
import { nearestTown, summarisePlaces, tilesFor, NO_GPS_KEY, AWAY_KEY, type TownRow } from './places';
import type { Run } from './types';

const ROWS: TownRow[] = [
  [5124, -57, 'Guildford', 'GB'],
  [5119, -61, 'Godalming', 'GB'],
  [5151, -13, 'London', 'GB'],
];

function run(id: string, start: readonly [number, number] | null, distM = 5000, moving = 1500): Run {
  return { id, date: new Date('2026-11-01T07:00:00'), name: id, distM, elapsed: moving, moving, tempC: null, markedRace: false, start, track: null, movingTrack: null, stravaBests: null, routeName: null };
}

describe('nearestTown', () => {
  it('picks the closest town', () => {
    expect(nearestTown([51.234, -0.571], ROWS)?.name).toBe('Guildford');
    expect(nearestTown([51.186, -0.611], ROWS)?.name).toBe('Godalming');
  });

  it('gives no town when every town is over 40 km away', () => {
    expect(nearestTown([52.5, -0.57], ROWS)).toBeNull();
  });
});

describe('summarisePlaces', () => {
  it('counts runs, distance and share per town, most runs first, with no-GPS and away runs apart', () => {
    const places = summarisePlaces([
      run('a', [51.234, -0.571]), run('b', [51.236, -0.572], 10000, 3000), run('c', [51.186, -0.611]),
      run('d', null), run('e', [55, 3]),
    ], ROWS);
    expect(places.map(p => p.town?.name ?? p.key)).toEqual(['Guildford', 'Godalming', AWAY_KEY, NO_GPS_KEY]);
    expect(places[0]).toMatchObject({ runs: 2, share: 0.4, distM: 15000, moving: 4500 });
  });
});

describe('tilesFor', () => {
  it('asks for both tiles when a start sits near a tile edge', () => {
    expect(tilesFor([run('x', [49.8, -0.2])])).toEqual(['4_-1', '4_0', '5_-1', '5_0']);
    expect(tilesFor([run('y', null)])).toEqual([]);
  });
});
