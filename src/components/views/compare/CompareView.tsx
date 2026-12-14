'use client';
// The Compare page: two runs from the URL (/c/<a>/<b>, or /c/<a>/best-<distance>).
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useDataset } from '@/lib/data/DataProvider';
import { customDistance, distanceByKey } from '@/core/distances';
import { distanceHref } from '@/lib/filters-url';
import { bestSummary } from '@/core/rankings';
import type { Distance, Run } from '@/core/types';
import { Icon } from '@/components/ui/Icon';
import { ComparePair } from './ComparePair';

/** Changing a run keeps the page where it is: the pickers stay in view, so there is nothing to scroll back to. */
const STAY = { scroll: false } as const;

function NotFound({ message }: { message: string }) {
  return (
    <div className="panel empty">
      <h1>Can&apos;t compare these</h1>
      <p>{message}</p>
      <Link className="btn" href="/runs">All runs</Link>
    </div>
  );
}

export function CompareView() {
  const { ds } = useDataset();
  const params = useParams<{ a: string; b: string }>();
  const search = useSearchParams();
  const router = useRouter();

  const a = ds.runs.find(r => r.id === params.a);
  let dist: Distance | null = null;
  let b: Run | undefined;
  if (params.b.startsWith('best-')) {
    dist = distanceByKey(params.b.slice(5));
    b = dist ? bestSummary(ds, dist)?.run : undefined;
  } else {
    b = ds.runs.find(r => r.id === params.b);
    dist = search.has('m') ? customDistance(Number(search.get('m'))) : null;
  }
  if (!a || !b) return <NotFound message="One of these runs is no longer here. It may have been deleted on Strava." />;

  const keepDist = dist ? `?m=${dist.m}` : '';
  const bParam = params.b.startsWith('best-') ? params.b : b.id;
  const bId = b.id;
  const aId = a.id;
  const fiveK = distanceByKey('5k');
  const bestFiveKId = fiveK ? bestSummary(ds, fiveK)?.run.id : undefined;

  return (
    <div className="view-in compare">
      <Link className="btn btn-quiet back" href={dist ? distanceHref(dist) : `/r/${a.id}`}><Icon name="back" size={18} /> Back</Link>
      <ComparePair
        a={a} b={b} dist={dist} headingLevel={1}
        actions={{
          pickA: id => router.push(`/c/${id}/${bParam}${bParam === bId ? keepDist : ''}`, STAY),
          pickB: id => router.push(`/c/${aId}/${id}${keepDist}`, STAY),
          swap: () => router.push(`/c/${bId}/${aId}${keepDist}`, STAY),
          bestFiveK: bestFiveKId && bestFiveKId !== aId && bestFiveKId !== bId ? () => router.push(`/c/${aId}/best-5k`, STAY) : undefined,
          lastSimilar: id => router.push(`/c/${aId}/${id}`, STAY),
        }}
      />
    </div>
  );
}
