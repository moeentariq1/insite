'use client';
import { useEffect } from 'react';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[global-error]', error.message, { digest: error.digest });
  }, [error]);
  return (
    <html lang="en-GB">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: 24, background: '#0b0b0b', color: '#f2f2f0', minHeight: '100dvh' }}>
        <title>Something broke · Insite</title>
        <h1>Something broke</h1>
        <p>The page hit an error. Your runs are safe in this browser.</p>
        <button type="button" onClick={reset} style={{ marginTop: 16, minHeight: 44, padding: '0 16px', background: '#ffe600', color: '#0d0d0d', border: '2px solid #f2f2f0', fontWeight: 700 }}>Try again</button>
      </body>
    </html>
  );
}
