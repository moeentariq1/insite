'use client';
// "Good morning, Moeen": the time of day on this device, with the Strava first name when signed in.
// In the demo the visitor is not Moeen, so it names whose runs these are instead.
import { useData } from '@/lib/data/DataProvider';

function partOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function Greeting() {
  const { firstName, mode } = useData();
  if (mode === 'demo') return <p className="greeting">Moeen&apos;s runs</p>;
  const hello = partOfDay(new Date().getHours());
  return <p className="greeting">{firstName ? <>{hello}, <b>{firstName}</b></> : hello}</p>;
}
