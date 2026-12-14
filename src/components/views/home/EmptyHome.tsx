'use client';
import { fmtClock } from '@/core/format';
import Link from 'next/link';
import { useData } from '@/lib/data/DataProvider';
import { nextMinute } from '@/components/shell/SyncStatus';
import { Runner } from '@/components/motion/Runner';
import { Leds } from '@/components/motion/Lights';

/** No runs yet: either the first sync is still running, or the account has no runs. */
export function EmptyHome() {
  const { sync, resync } = useData();
  if (sync.phase === 'syncing') {
    const progress = sync.total ? sync.done / sync.total : 0;
    return (
      <section className="panel load-card" aria-live="polite">
        <h1>Getting your runs</h1>
        <Runner speed={progress} />
        <Leds count={20} progress={progress} />
        <p className="muted">{sync.total ? `Run ${sync.done} of ${sync.total}` : 'Asking Strava for your run list'}. Newest first, so this screen fills in as it goes.</p>
      </section>
    );
  }
  if (sync.phase === 'signed_out' || sync.phase === 'rate_limited' || sync.phase === 'error') {
    return (
      <section className="panel empty" role="status">
        <h1>{sync.phase === 'rate_limited' ? (sync.own ? 'Update limit reached' : 'Strava is busy') : 'Your runs could not load'}</h1>
        <p>
          {sync.phase === 'signed_out' ? 'Strava signed you out. Reconnect in Settings to fetch your runs.'
            : sync.phase === 'rate_limited'
              ? `${sync.own ? 'Each runner can fetch a set number of runs from Strava every 15 minutes and every day, and you have reached it for now.' : 'Strava limits how often apps can ask for runs, and Insite has hit that limit for now.'} Nothing is wrong with your account. Try again ${sync.daily ? 'tomorrow' : 'in a few minutes'}, after ${fmtClock(new Date(sync.retryAt))}. If you leave this page open, your runs load by themselves.`
            : sync.message}
        </p>
        {sync.phase === 'signed_out'
          ? <Link className="btn btn-primary" href="/settings">Go to Settings</Link>
          : sync.phase === 'error' && <button type="button" className="btn" onClick={resync}>Try again</button>}
      </section>
    );
  }
  return (
    <section className="panel empty">
      <h1>No runs yet</h1>
      <p>Nothing on Strava counts as a run yet. Rides and walks are left out. Record a run and it shows up here.</p>
      {sync.phase === 'idle' && sync.nextCheckAt && <p className="muted" role="status">Strava can be checked again after {nextMinute(sync.nextCheckAt)}.</p>}
      <button type="button" className="btn" onClick={resync}>Check again</button>
    </section>
  );
}
