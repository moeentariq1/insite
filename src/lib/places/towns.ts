'use client';
// Fetches the town tiles a set of runs needs from this site's own /places/t/ files.
// Coordinates never leave the device: only tile names (a 10-degree square) are requested.
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { tilesFor, type TownRow } from '@/core/places';
import type { Run } from '@/core/types';

const tileSchema = z.array(z.tuple([z.number(), z.number(), z.string(), z.string()]));
const cache = new Map<string, Promise<TownRow[]>>();

async function fetchTile(key: string): Promise<TownRow[]> {
  const res = await fetch(`/places/t/${encodeURIComponent(key)}.json`);
  // Open sea and empty land have no tile.
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`tile ${key}: HTTP ${res.status}`);
  return tileSchema.parse(await res.json());
}

function loadTile(key: string): Promise<TownRow[]> {
  const hit = cache.get(key);
  if (hit) return hit;
  const p = fetchTile(key).catch((err: unknown) => {
    cache.delete(key); // let a retry fetch it again
    throw err;
  });
  cache.set(key, p);
  return p;
}

export type TownsState = { status: 'loading' } | { status: 'ready'; rows: TownRow[] } | { status: 'error' };

/** Town rows around the given runs' start points. `retry` re-requests failed tiles. */
export function useTownRows(runs: readonly Run[]): { state: TownsState; retry: () => void } {
  const keys = tilesFor(runs).join(',');
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ for: string; state: TownsState } | null>(null);

  useEffect(() => {
    let live = true;
    const tiles = keys ? keys.split(',') : [];
    Promise.all(tiles.map(loadTile))
      .then(parts => { if (live) setLoaded({ for: `${keys}#${attempt}`, state: { status: 'ready', rows: parts.flat() } }); })
      .catch((err: unknown) => {
        console.warn('[places] town tiles failed', err);
        if (live) setLoaded({ for: `${keys}#${attempt}`, state: { status: 'error' } });
      });
    return () => { live = false; };
  }, [keys, attempt]);

  const state: TownsState = loaded?.for === `${keys}#${attempt}` ? loaded.state : { status: 'loading' };
  return { state, retry: () => setAttempt(a => a + 1) };
}
