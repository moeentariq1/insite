import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WelcomeView } from '@/components/views/welcome/WelcomeView';
import { BootScreen } from '@/components/shell/AppShell';

export const metadata: Metadata = { title: 'Welcome' };

export default function WelcomePage() {
  return (
    <Suspense fallback={<BootScreen />}>
      <WelcomeView />
    </Suspense>
  );
}
