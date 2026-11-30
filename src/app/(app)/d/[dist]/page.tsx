import type { Metadata } from 'next';
import { DistanceView } from '@/components/views/distance/DistanceView';

export const metadata: Metadata = { title: 'Bests' };

// Client-rendered from browser data; see (app)/layout.tsx.
export const instant = false;

export default function DistancePage() {
  return <DistanceView />;
}
