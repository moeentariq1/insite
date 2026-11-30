import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, REPO_URL } from '@/lib/site';
import { INACTIVE_DAYS, TERMS_UPDATED } from '@/core/legal';

export const metadata: Metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <main className="welcome prose" id="main">
      <div className="welcome-inner">
        <p><Link className="back-link" href="/">Back to Insite</Link></p>
        <h1>Privacy</h1>
        <p className="lede">Insite shows your own runs back to you. Your runs stay in your browser; the server keeps only your encrypted Strava sign-in.</p>
        <p className="faint small">Last updated {TERMS_UPDATED}. See also the <Link href="/terms">Terms</Link>.</p>

        <h2>What Insite reads from Strava</h2>
        <p>Only after you connect, and only with your permission: your first name, and for each run its name, date, distance, moving and elapsed time, start point, temperature if recorded, whether you marked it a race, distance over time with when you were stopped, and Strava&apos;s own best efforts. Rides, walks and other activities are skipped.</p>

        <h2>Where it is kept</h2>
        <ul>
          <li>Your runs are stored in this browser only (IndexedDB). Each one is fetched again from Strava within 7 days, or deleted.</li>
          <li>Your Strava sign-in keys are kept on Insite&apos;s server, encrypted, in a database hosted by Supabase in London. Next to them: your Strava athlete number, when you connected, when you last opened Insite, and which version of the terms you agreed to. No runs, no name.</li>
          <li>
            Cookies and storage: Insite sets two cookies, both needed for signing in. <code>insite_session</code> is encrypted and
            http-only and says which connection is yours; it holds no keys. <code>insite_oauth_state</code> lasts only while you are on
            Strava&apos;s sign-in page, to stop a forged sign-in. This browser also keeps your settings (units, theme, timing, hidden
            runs) and which mode you chose. Nothing is used for tracking or advertising, so there is no cookie banner.
          </li>
          <li>Request logs, kept by our host Vercel for a short time, record your athlete number with each request, never your name or runs.</li>
          <li>A log records when each athlete number connected and was disconnected, and how. Entries are deleted after one year.</li>
          <li>There are no analytics and no tracking. Nobody else can see your runs, including the person who runs this site. That person can see the list of connected athlete numbers and dates, and nothing else.</li>
          <li>Place names are worked out in this browser: each run&apos;s start point is matched to the nearest city or town in a list served by this site. Your coordinates are never sent anywhere; only which 10-degree map square to load is requested, from this site. Names you give places stay in this browser.</li>
          <li>Your runs are never used to train or feed any AI model.</li>
        </ul>

        <h2>Why the keys are kept</h2>
        <p>To fetch your runs when you open Insite, and so that access can be ended for you: Strava limits how many people can connect, so Insite disconnects anyone who hasn&apos;t opened it for {INACTIVE_DAYS} days, and its owner can free a place by disconnecting an account. The legal basis is your agreement when you connect, and keeping the service working within Strava&apos;s limit.</p>

        <h2>Deleting everything</h2>
        <p>In Settings, &ldquo;Disconnect and delete my data&rdquo; removes Insite&apos;s access on Strava, deletes your keys from the server and deletes every run and setting from this browser straight away. After {INACTIVE_DAYS} days without a visit, or if the owner disconnects you, the keys are deleted from the server at once and your browser&apos;s copy of the runs the next time you open Insite (or within 7 days). Revoking access on Strava (Settings, My Apps) also stops all access; the keys are deleted the next time Insite tries them.</p>
        <p>A run you delete on Strava disappears from Insite the next time it checks, at most a day later.</p>

        <h2>Contact</h2>
        <p>Questions or problems: open an issue on <a href={`${REPO_URL}/issues`}>the project&apos;s GitHub page</a>, or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. The code is open, so you can check all of this yourself.</p>

        <p className="faint small">Compatible with Strava. Insite is not made or endorsed by Strava.</p>
      </div>
    </main>
  );
}
