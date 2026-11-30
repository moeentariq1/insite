import type { Metadata } from 'next';
import { TrendsView } from '@/components/views/trends/TrendsView';

export const metadata: Metadata = { title: 'Trends' };

// Client-rendered from browser data; see (app)/layout.tsx.
export const instant = false;

export default function TrendsPage() {
  return <TrendsView />;
}
