import type { Metadata } from 'next';
import { SettingsView } from '@/components/views/settings/SettingsView';

export const metadata: Metadata = { title: 'Settings' };

// Client-rendered from browser data; see (app)/layout.tsx.
export const instant = false;

export default function SettingsPage() {
  return <SettingsView />;
}
