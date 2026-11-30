'use client';
import { useEffect } from 'react';
import Link from 'next/link';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[app-error]', error.message, { digest: error.digest });
  }, [error]);
  return (
    <div className="panel empty" role="alert">
      <h1>Something broke on this screen</h1>
      <p>Your runs are safe in this browser. Try again, or go back home.</p>
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
        <Link className="btn" href="/">Home</Link>
      </div>
    </div>
  );
}
