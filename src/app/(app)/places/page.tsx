import type { Metadata } from 'next';
import { PlacesView } from '@/components/views/places/PlacesView';

export const metadata: Metadata = { title: 'Places' };

// Client-rendered from browser data; see (app)/layout.tsx.
export const instant = false;

export default function PlacesPage() {
  return <PlacesView />;
}
