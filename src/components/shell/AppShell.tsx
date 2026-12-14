'use client';
// Frame around every app screen: boot loader until data is ready, nav, top bar with sync state.
import { Suspense, useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useData } from '@/lib/data/DataProvider';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/icon-paths';
import { FinishLine, useIntroDone } from '../motion/FinishLine';
import { usePointerEffects } from '../motion/usePointerEffects';
import { SyncStatus } from './SyncStatus';
import { Wordmark } from './Wordmark';
import { StravaAttribution } from './StravaAttribution';
import { SignOutButton } from './SignOut';

/** `wide` items show in the desktop sidebar only; the phone bar keeps five. */
const NAV: readonly { href: string; label: string; icon: IconName; match: (p: string) => boolean; wide?: boolean }[] = [
  { href: '/', label: 'Home', icon: 'home', match: p => p === '/' },
  { href: '/d/5k', label: 'Bests', icon: 'bests', match: p => p.startsWith('/d/') || p.startsWith('/c/') },
  { href: '/runs', label: 'Runs', icon: 'runs', match: p => p.startsWith('/runs') || p.startsWith('/r/') },
  { href: '/trends', label: 'Trends', icon: 'trends', match: p => p.startsWith('/trends') },
  { href: '/places', label: 'Places', icon: 'route', match: p => p.startsWith('/places'), wide: true },
  { href: '/settings', label: 'Settings', icon: 'settings', match: p => p.startsWith('/settings') },
];

export function BootScreen({ label = 'Opening' }: { label?: string }) {
  return (
    <div className="boot" role="status" aria-live="polite">
      <FinishLine />
      <p>{label}</p>
    </div>
  );
}

/**
 * The phone top bar. Publishes its height as --topbar-h so anything else that sticks
 * (the run pickers in a comparison) can sit just under it; 0 on desktop, where the bar is hidden.
 */
function TopBar() {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const publish = () => document.documentElement.style.setProperty('--topbar-h', `${el.offsetHeight}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <header className="topbar" ref={bar}>
      <Wordmark />
      <div className="topbar-end">
        <SyncStatus compact />
        <SignOutButton className="btn btn-quiet topbar-signout" />
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { phase, ds } = useData();
  const pathname = usePathname();
  const router = useRouter();
  usePointerEffects();
  const introDone = useIntroDone();

  useEffect(() => {
    if (phase === 'welcome') router.replace('/welcome');
  }, [phase, router]);

  if (phase !== 'ready' || !ds || !introDone) return <BootScreen />;

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="shell">
        <nav className="nav" aria-label="Main" data-bottom-bar>
          <Wordmark />
          {NAV.map(item => (
            <Link key={item.href} href={item.href} className={item.wide ? 'nav-wide' : undefined} aria-current={item.match(pathname) ? 'page' : undefined}>
              <Icon name={item.icon} size={22} />
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="side-extra"><SyncStatus compact={false} /></div>
          <SignOutButton className="nav-logout" icon />
        </nav>
        <main className="main" id="main" tabIndex={-1}>
          <TopBar />
          <Suspense fallback={<div className="skel" style={{ height: 180 }}><div className="bone big" /><div className="bone" /></div>}>
            {children}
          </Suspense>
          <footer className="app-foot">
            <StravaAttribution />
            <span className="foot-links"><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></span>
          </footer>
        </main>
      </div>
    </div>
  );
}
