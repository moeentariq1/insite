'use client';
// The terms agreement and Strava's official button, together. Connecting needs the box ticked;
// the server checks the terms version again before starting sign-in.
import { useId, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { INACTIVE_DAYS } from '@/core/legal';
import { ConnectWithStrava } from './ConnectWithStrava';

export function ConnectWithTerms({ onConnect, disabled = false }: { onConnect(): void; disabled?: boolean }) {
  const id = useId();
  const box = useRef<HTMLButtonElement>(null);
  const [agreed, setAgreed] = useState(false);
  const [nudge, setNudge] = useState(false);

  const toggle = () => { setAgreed(a => !a); setNudge(false); };
  // Tapping the sentence ticks the box too, except when the tap was on one of its links.
  const onText = (e: MouseEvent) => { if (!(e.target instanceof Element && e.target.closest('a'))) toggle(); };
  const connect = () => {
    if (agreed) { onConnect(); return; }
    setNudge(true);
    box.current?.focus();
  };

  return (
    <div className="connect-terms">
      <div className={`agree${nudge ? ' agree-nudge' : ''}`}>
        <button
          ref={box} type="button" role="checkbox" aria-checked={agreed} className="agree-box"
          aria-labelledby={`${id}-t`} aria-describedby={nudge ? `${id}-e` : undefined} onClick={toggle}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
        </button>
        <p id={`${id}-t`} onClick={onText}>
          I agree to the <Link href="/terms">Terms</Link> and the <Link href="/privacy">Privacy notice</Link>. Insite keeps my
          Strava sign-in, encrypted, and disconnects me after {INACTIVE_DAYS} days without opening it.
        </p>
      </div>
      {nudge && <p id={`${id}-e`} className="agree-error" role="alert">Tick the box to agree before connecting.</p>}
      <ConnectWithStrava onClick={connect} disabled={disabled} />
    </div>
  );
}
