'use client';
// Owner only: the connected-runners list on its own page. The same list is in Settings.
import Link from 'next/link';
import { ConnectedRunners } from './ConnectedRunners';

export function AdminView() {
  return (
    <main className="welcome prose admin" id="main">
      <div className="welcome-inner">
        <p><Link className="back-link" href="/settings">Back to Settings</Link></p>
        <h1>Connected runners</h1>
        <ConnectedRunners />
      </div>
    </main>
  );
}
