import type { Metadata } from 'next';
import { CompareView } from '@/components/views/compare/CompareView';

export const metadata: Metadata = { title: 'Compare' };

// Client-rendered from browser data; see (app)/layout.tsx.
export const instant = false;

export default function ComparePage() {
  return <CompareView />;
}
