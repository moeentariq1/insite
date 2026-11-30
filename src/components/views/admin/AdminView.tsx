'use client';
// Owner only: who is connected, and a button to free a place. Athlete numbers and dates only:
// Strava data may be shown only to the athlete it belongs to, so no names or runs here.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ago, fmtDate } from '@/core/format';
import { INACTIVE_DAYS } from '@/core/legal';
import { ConfirmDialog } from '@/components/ui/Sheet';
import { fetchConnections, removeConnection, type ConnectionList } from './admin-calls';

const STRAVA_ATHLETE_URL = 'https://www.strava.com/athletes/';
const STRAVA_API_SETTINGS = 'https://www.strava.com/settings/api';

type Load = { kind: 'loading' } | { kind: 'denied' } | { kind: 'error' } | { kind: 'ready'; data: ConnectionList; at: Date };

/** The load time doubles as "now" for the relative dates, so render never reads the clock. */
function toLoad(r: ConnectionList | null | 'error'): Load {
  return r === null ? { kind: 'denied' } : r === 'error' ? { kind: 'error' } : { kind: 'ready', data: r, at: new Date() };
}

export function AdminView() {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [target, setTarget] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const r = await fetchConnections();
    setLoad(toLoad(r));
  }, []);

  useEffect(() => {
    let live = true;
    fetchConnections().then(r => {
      if (live) setLoad(toLoad(r));
    }, err => console.error('[admin] first load failed', err));
    return () => { live = false; };
  }, []);

  const confirmRemove = async () => {
    if (target === null) return;
    setBusy(true);
    const r = await removeConnection(target);
    setBusy(false);
    setTarget(null);
    setMessage(r === 'error' ? 'That did not work. Try again in a minute.'
      : r.removed ? `Athlete ${target} is disconnected${r.revoked ? '' : '. Strava did not confirm, so they may still appear under My Apps until they revoke it'}.`
      : 'Strava did not confirm. The connection is kept and the next try is in tonight\'s run.');
    await refresh();
  };

  return (
    <main className="welcome prose admin" id="main">
      <div className="welcome-inner">
        <p><Link className="back-link" href="/settings">Back to Settings</Link></p>
        <h1>Connected runners</h1>
        {load.kind === 'loading' && <p className="muted">Loading…</p>}
        {load.kind === 'denied' && <p className="muted">This page is only for the person who runs Insite.</p>}
        {load.kind === 'error' && <div className="notice" role="alert"><p>Could not load the list. Try again in a minute.</p></div>}
        {load.kind === 'ready' && (
          <>
            <p className="lede">
              {load.data.connections.length} connected. Anyone who hasn&apos;t opened Insite for {INACTIVE_DAYS} days is disconnected
              every night. Strava&apos;s limit for this app is on <a href={STRAVA_API_SETTINGS} target="_blank" rel="noopener noreferrer">your API settings</a>.
            </p>
            {message && <div className="notice good" role="status"><p>{message}</p></div>}
            <ul className="admin-list">
              {load.data.connections.map(c => {
                const seen = new Date(c.lastSeenAt);
                const you = c.athleteId === load.data.you;
                return (
                  <li key={c.athleteId} className="admin-row">
                    <div>
                      <p className="admin-who">
                        <a href={`${STRAVA_ATHLETE_URL}${c.athleteId}`} target="_blank" rel="noopener noreferrer">Athlete {c.athleteId}</a>
                        {you && <span className="admin-you">You</span>}
                      </p>
                      <p className="muted small">Last opened {ago(seen, load.at)} ({fmtDate(seen)}) · connected {fmtDate(new Date(c.connectedAt))}</p>
                    </div>
                    {!you && <button type="button" className="btn btn-danger" onClick={() => { setMessage(null); setTarget(c.athleteId); }}>Disconnect</button>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      <ConfirmDialog
        open={target !== null} busy={busy} onCancel={() => setTarget(null)} onConfirm={() => { void confirmRemove(); }}
        title={`Disconnect athlete ${target ?? ''}?`} confirmLabel="Disconnect"
        body={<p>Insite&apos;s access to their Strava account ends now and their keys are deleted. Their browser deletes its copy of their runs the next time they open Insite. They can connect again whenever a place is free.</p>}
      />
    </main>
  );
}
