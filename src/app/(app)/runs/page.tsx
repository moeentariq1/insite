import type { Metadata } from 'next';
import { RunsView } from '@/components/views/runs/RunsView';

export const metadata: Metadata = { title: 'Runs' };

// Client-rendered from browser data; see (app)/layout.tsx.
export const instant = false;

export default function RunsPage() {
  return <RunsView />;
}
