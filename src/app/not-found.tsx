import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="welcome" id="main">
      <div className="welcome-inner">
        <p className="num hero-time">404</p>
        <h1>Off course</h1>
        <p className="lede">This page does not exist. Your runs are still where you left them.</p>
        <Link className="btn btn-primary" href="/">Back to Insite</Link>
      </div>
    </main>
  );
}
