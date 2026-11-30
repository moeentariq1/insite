'use client';
// Home: the latest run in context, the bests board, this week.
import { useDataset } from '@/lib/data/DataProvider';
import { latestContext } from '@/core/latest';
import { LatestCard } from './LatestCard';
import { BestsBoard } from './BestsBoard';
import { ThisWeek } from './ThisWeek';
import { EmptyHome } from './EmptyHome';
import { Greeting } from './Greeting';

export function HomeView() {
  const { ds } = useDataset();
  const ctx = latestContext(ds);
  if (!ctx) return <><Greeting /><EmptyHome /></>;
  return (
    <div className="view-in home">
      <Greeting />
      <LatestCard ctx={ctx} />
      <div className="grid-2 section">
        <BestsBoard />
        <ThisWeek />
      </div>
    </div>
  );
}
