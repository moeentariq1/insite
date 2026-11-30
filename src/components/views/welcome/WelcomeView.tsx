'use client';
// First screen: what the app does, the sample, and Strava sign-in with plain consent wording.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useData } from '@/lib/data/DataProvider';
import { BootScreen } from '@/components/shell/AppShell';
import { Runner } from '@/components/motion/Runner';
import { ConnectWithTerms } from './ConnectWithTerms';
import { INACTIVE_DAYS } from '@/core/legal';
import { DeleteNotice } from './DeleteNotice';
import { StretchMark } from '@/components/shell/Wordmark';
import { StravaAttribution } from '@/components/shell/StravaAttribution';

const ERRORS: Record<string, string> = {
  'not-configured': 'Strava sign-in is not switched on for this site yet. Try the sample for now.',
  denied: 'You chose not to connect. Nothing was shared.',
  scope: 'Insite needs permission to read your activities to show your runs. Try again and leave that box ticked.',
  expired: 'That sign-in link expired. Try again.',
  strava: 'Strava is busy or did not answer, so the sign-in did not finish. Try again in a few minutes.',
  terms: 'Tick the box to agree to the Terms before connecting.',
};

export function WelcomeView() {
  const { phase, configured, startSample, startDemo, connectStrava, lastDelete } = useData();
  const [demo, setDemo] = useState<'idle' | 'loading' | 'failed'>('idle');
  const openDemo = async () => {
    setDemo('loading');
    setDemo((await startDemo()) === 'failed' ? 'failed' : 'idle');
  };
  const router = useRouter();
  const error = useSearchParams().get('error');

  useEffect(() => {
    if (phase === 'ready') router.replace('/');
  }, [phase, router]);

  if (phase === 'booting') return <BootScreen />;

  return (
    <main className="welcome" id="main">
      <div className="welcome-inner">
        <p className="wordmark wordmark-static"><StretchMark />Insite</p>
        <h1>Every PB attempt, lined up.</h1>
        <p className="lede">Your bests from 1k to the marathon, or any distance you type, every attempt ranked, and any two runs side by side, km by km.</p>
        <div className="welcome-runner" aria-hidden="true"><Runner speed={0.6} showFrames={false} /></div>

        {lastDelete && <DeleteNotice outcome={lastDelete} />}
        {error && ERRORS[error] && <div className="notice" role="alert"><p>{ERRORS[error]}</p></div>}

        <div className="welcome-actions">
          {configured !== false && <ConnectWithTerms onConnect={connectStrava} disabled={configured === null} />}
          <button type="button" className="btn btn-primary magnetic" onClick={() => { void openDemo(); }} disabled={demo === 'loading'}>
            {demo === 'loading' ? 'Opening the demo' : "Check out the demo with Moeen's stats"}
          </button>
        </div>
        <p className="welcome-alt">
          The demo is Moeen&apos;s real runs, from his own Strava export. Start points are cut to the nearest city or town. No sign-in needed.{' '}
          <button type="button" className="link-btn" onClick={startSample}>Or try a made-up runner</button>
        </p>
        {demo === 'failed' && <div className="notice" role="alert"><p>The demo could not open. Try again in a moment, or try the made-up runner.</p></div>}

        <details className="consent">
          <summary>What connecting shares, and where it goes</summary>
          <ul>
            <li><b>What:</b> for each run, its name, date, distance, moving and elapsed time, start point, temperature if recorded, whether you marked it a race, distance over time with when you were stopped, and Strava&apos;s own best efforts. Runs only; rides and walks are skipped. Your first name, to greet you.</li>
            <li><b>How:</b> read from Strava with your permission, through Strava&apos;s official sign-in. We never see your password.</li>
            <li><b>Where:</b> your runs are kept only in this browser. Each run is fetched again within 7 days or deleted. Nobody else can see your runs. Start points are used to group routes and to name the nearest city or town, on your device.</li>
            <li><b>On our server:</b> your Strava athlete number and sign-in keys, encrypted, with the dates you connected and last opened Insite. No runs, no name.</li>
            <li><b>Stopping:</b> Settings, then Disconnect, removes our access and deletes everything at once. If you don&apos;t open Insite for {INACTIVE_DAYS} days, it disconnects you and deletes the keys; connect again any time. You can also revoke access on Strava under Settings, My Apps.</li>
          </ul>
          <p><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy notice</Link></p>
        </details>
        <p className="faint small attr-line"><StravaAttribution /> Not made or endorsed by Strava.</p>
      </div>
    </main>
  );
}
