import { Suspense } from 'react';
import { AppShell, BootScreen } from '@/components/shell/AppShell';

// Runs live in this browser's IndexedDB, so the server can only send the boot screen;
// pages render on the client once the data loads. Nothing here can be validated as instant.
export const instant = false;

// The shell reads the URL (nav state), so it streams in after the static boot screen.
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<BootScreen />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
