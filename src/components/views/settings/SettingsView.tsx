'use client';
// Units, distances shown, theme, account and data.
import { useState } from 'react';
import { useDataset } from '@/lib/data/DataProvider';
import { DISTANCES } from '@/core/distances';
import { fmtDate } from '@/core/format';
import type { Units } from '@/core/types';
import { Segmented, Switch } from '@/components/ui/Controls';
import Link from 'next/link';
import { ConnectWithTerms } from '@/components/views/welcome/ConnectWithTerms';
import { INACTIVE_DAYS } from '@/core/legal';
import { SignOutButton } from '@/components/shell/SignOut';
import { TIMING_HINT, TimingControl } from '@/components/ui/TimingControl';

type Theme = 'system' | 'light' | 'dark';
const THEME_KEY = 'insite.theme';

/** Light unless the runner chose dark or "Match device". */
function readTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'dark' || saved === 'system' ? saved : 'light';
}

function applyTheme(t: Theme) {
  if (t === 'light') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}

export function SettingsView() {
  const { edits, updateEdits, mode, configured, connectStrava, sync, admin, demoExportedAt } = useDataset();
  // Only rendered after the data boot on the client, so localStorage is available here.
  const [theme, setTheme] = useState<Theme>(readTheme);

  const chooseTheme = (t: Theme) => {
    setTheme(t);
    applyTheme(t);
    if (t === 'light') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  };


  return (
    <div className="view-in settings">
      <h1 className="page-title">Settings</h1>

      <section className="section panel" aria-labelledby="display-h">
        <h2 id="display-h" className="panel-title">Display</h2>
        <div className="field">
          <span className="field-label">Units</span>
          <Segmented<Units> label="Units" value={edits.units} options={[['km', 'Kilometres'], ['mi', 'Miles']]} onChange={units => updateEdits(e => ({ ...e, units }))} />
        </div>
        <div className="field">
          <span className="field-label">Theme</span>
          <Segmented<Theme> label="Theme" value={theme} options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'Match device']]} onChange={chooseTheme} />
        </div>
        <div className="field">
          <span className="field-label">Time</span>
          <TimingControl value={edits.timing} onChange={timing => updateEdits(e => ({ ...e, timing }))} />
          <p className="field-hint">{TIMING_HINT} Used for every time, pace and best.</p>
        </div>
        <div className="field">
          <span className="field-label">Distances shown</span>
          <p className="field-hint">Which bests get a card on Home. Every distance you have run stays on the Bests page, and Custom ranks any distance you type.</p>
          {DISTANCES.map(d => (
            <Switch
              key={d.key} title={d.label} checked={edits.shownDistances.includes(d.key)}
              onChange={on => updateEdits(e => ({
                ...e,
                shownDistances: on ? DISTANCES.map(x => x.key).filter(k => k === d.key || e.shownDistances.includes(k)) : e.shownDistances.filter(k => k !== d.key),
              }))}
            />
          ))}
        </div>
      </section>

      <section className="section panel" aria-labelledby="data-h">
        <h2 id="data-h" className="panel-title">Your data</h2>
        {mode === 'strava' && sync.phase === 'signed_out' ? (
          <div className="reconnect">
            <p>You&apos;re signed out of Strava, so your runs can&apos;t update. The runs saved here are deleted within 7 days unless you connect again.</p>
            <ConnectWithTerms onConnect={connectStrava} />
          </div>
        ) : mode === 'strava' ? (
          <p className="muted">
            Your runs are kept only in this browser and refreshed from Strava at least every 7 days. Our server keeps only your
            encrypted Strava sign-in. If you don&apos;t open Insite for {INACTIVE_DAYS} days, it disconnects you and deletes it.
          </p>
        ) : mode === 'demo' ? (
          <p className="muted">
            You are looking at Moeen&apos;s real runs, from his own Strava export{demoExportedAt ? ` on ${fmtDate(new Date(`${demoExportedAt}T12:00:00`), { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}.
            Start points are cut to the nearest town. Bests are worked out from the GPS files, so they can be a few seconds off
            Strava&apos;s own. {configured ? 'Connect Strava to see your own runs.' : ''}
          </p>
        ) : (
          <p className="muted">You are looking at a made-up runner. {configured ? 'Connect Strava to see your own runs.' : 'Strava sign-in is not switched on for this site yet.'}</p>
        )}
        <div className="btn-row" style={{ marginTop: 14 }}>
          {mode !== 'strava' && configured && <ConnectWithTerms onConnect={connectStrava} />}
          <SignOutButton className="btn btn-danger" label={mode === 'strava' ? 'Log out and delete my data' : mode === 'demo' ? 'Leave the demo' : 'Leave the sample'} />
        </div>
      </section>

      {admin && (
        <section className="section panel" aria-labelledby="owner-h">
          <h2 id="owner-h" className="panel-title">Owner</h2>
          <p className="muted">See who is connected and free a place.</p>
          <div className="btn-row" style={{ marginTop: 14 }}><Link className="btn" href="/admin">Connected runners</Link></div>
        </section>
      )}

    </div>
  );
}
