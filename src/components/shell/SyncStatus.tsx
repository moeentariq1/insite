'use client';
// Where the data stands: sample, updating, up to date, paused by Strava's limit, or signed out.
// Strava sign-in itself only ever happens through the official button (in Settings and Welcome).
import Link from 'next/link';
import { useData, type SyncState } from '@/lib/data/DataProvider';
import { fmtClock } from '@/core/format';
import { Leds } from '../motion/Lights';
import { Icon } from '../ui/Icon';

/** The clock minute by which a check is allowed again, rounded up so "after 14:47" is never early. */
export function nextMinute(at: number): string {
  return fmtClock(new Date(Math.ceil(at / 60_000) * 60_000));
}

function idleText(sync: Extract<SyncState, { phase: 'idle' }>, compact: boolean): string {
  if (sync.nextCheckAt) return compact ? `Again after ${nextMinute(sync.nextCheckAt)}` : `Strava can be checked again after ${nextMinute(sync.nextCheckAt)}.`;
  if (sync.added !== undefined) return sync.added === 0 ? 'No new runs' : `${sync.added} new run${sync.added === 1 ? '' : 's'}`;
  if (compact) return '';
  return sync.tracksLeft > 0 ? `${sync.tracksLeft} older runs still to fetch` : 'Up to date';
}

export function SyncStatus({ compact }: { compact: boolean }) {
  const { mode, sync, configured, resync } = useData();

  if (mode === 'demo') {
    return (
      <div className="sync-status">
        <span className="tag">Moeen&apos;s runs</span>
        {configured && !compact && <Link className="link" href="/settings">Use my own runs</Link>}
      </div>
    );
  }
  if (mode === 'sample') {
    return (
      <div className="sync-status">
        <span className="tag">Sample data</span>
        {configured && !compact && <Link className="link" href="/settings">Use my own runs</Link>}
      </div>
    );
  }

  switch (sync.phase) {
    case 'syncing':
      return (
        <div className="sync-status" role="status" aria-live="polite">
          <Leds count={compact ? 8 : 12} progress={sync.total ? sync.done / sync.total : undefined} />
          <span>{sync.total ? `Updating ${sync.done} of ${sync.total}` : 'Checking Strava'}</span>
        </div>
      );
    case 'rate_limited':
      return (
        <div className="sync-status" role="status">
          <span>{compact ? `Paused until ${fmtClock(new Date(sync.retryAt))}` : `${sync.own ? 'Update limit reached' : 'Strava is busy'}. Try again ${sync.daily ? 'tomorrow' : 'in a few minutes'}, after ${fmtClock(new Date(sync.retryAt))}.`}</span>
        </div>
      );
    case 'signed_out':
      return (
        <div className="sync-status">
          <Link className="link" href="/settings">Reconnect Strava</Link>
        </div>
      );
    case 'error':
      return (
        <div className="sync-status" role="status">
          <span className="behind-text">{compact ? 'Update failed' : sync.message}</span>
          <button type="button" className="btn btn-quiet" onClick={resync}>Try again</button>
        </div>
      );
    case 'idle':
      return (
        <div className="sync-status">
          <button type="button" className="icon-btn" onClick={resync} aria-label="Check Strava for new runs">
            <Icon name="refresh" size={20} />
          </button>
          <span className="muted" role="status">{idleText(sync, compact)}</span>
        </div>
      );
  }
}
