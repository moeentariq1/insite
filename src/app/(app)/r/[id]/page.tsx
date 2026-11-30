import type { Metadata } from 'next';
import { RunView } from '@/components/views/run/RunView';

export const metadata: Metadata = { title: 'Run' };

// Client-rendered from browser data; see (app)/layout.tsx.
export const instant = false;

export default function RunPage() {
  return <RunView />;
}
