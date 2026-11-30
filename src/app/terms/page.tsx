import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, REPO_URL } from '@/lib/site';
import { INACTIVE_DAYS, TERMS_UPDATED } from '@/core/legal';

export const metadata: Metadata = { title: 'Terms' };

export default function TermsPage() {
  return (
    <main className="welcome prose" id="main">
      <div className="welcome-inner">
        <p><Link className="back-link" href="/">Back to Insite</Link></p>
        <h1>Terms</h1>
        <p className="lede">The rules for using Insite with your Strava account. Plain English, and short.</p>
        <p className="faint small">Last updated {TERMS_UPDATED}.</p>

        <h2>1. What Insite is</h2>
        <p>Insite is a free, personal project that shows you your own runs from Strava: bests at each distance, comparisons between runs and where you run. It is not made, endorsed or supported by Strava. Anyone can try it with made-up sample data without connecting anything.</p>

        <h2>2. Connecting Strava</h2>
        <ul>
          <li>You connect with your own Strava account, through Strava&apos;s official sign-in. You must be allowed to use that account and must keep to Strava&apos;s own terms.</li>
          <li>You give Insite permission to read your activities, as described in the <Link href="/privacy">Privacy notice</Link>. Insite never posts to Strava or changes anything there.</li>
          <li>Insite keeps your Strava sign-in keys on its server, encrypted, so it can fetch your runs and disconnect you when asked. Your runs themselves stay in your browser.</li>
        </ul>

        <h2>3. Limited places, and disconnection</h2>
        <ul>
          <li>Strava limits how many people can connect to Insite at once, so places are shared.</li>
          <li>If you don&apos;t open Insite for {INACTIVE_DAYS} days, it disconnects you automatically and deletes your sign-in keys. Your runs are deleted from your browser the next time you open it.</li>
          <li>The person who runs Insite can disconnect any account at any time, for example to free a place, without notice.</li>
          <li>You can reconnect whenever a place is free. You can disconnect yourself at any time in Settings, or on Strava under Settings, My Apps.</li>
        </ul>

        <h2>4. Using it fairly</h2>
        <p>Use Insite for your own runs. Don&apos;t try to read anyone else&apos;s data, overload the service, get around its limits, or interfere with its security. Insite may disconnect anyone who does.</p>

        <h2>5. The numbers</h2>
        <p>Times, bests and comparisons are worked out from the GPS data Strava provides. GPS is sometimes wrong, so the numbers can be too. Insite is not medical or coaching advice; listen to your body and a professional before changing how you train.</p>

        <h2>6. No guarantees</h2>
        <p>Insite is provided as it is, free of charge, and may change, pause or stop at any time. To the extent the law allows, the person who runs it is not liable for any loss from using it or from it being unavailable. Nothing in these terms limits liability that cannot be limited by law, such as for death or personal injury caused by negligence, or for fraud.</p>

        <h2>7. Changes to these terms</h2>
        <p>If these terms change, the date above changes, and you will be asked to agree again the next time you connect.</p>

        <h2>8. Law</h2>
        <p>These terms are governed by the law of England and Wales.</p>

        <h2>9. Contact</h2>
        <p>Questions or problems: open an issue on <a href={`${REPO_URL}/issues`}>the project&apos;s GitHub page</a>, or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>

        <p className="faint small">Compatible with Strava. Insite is not made or endorsed by Strava.</p>
      </div>
    </main>
  );
}
