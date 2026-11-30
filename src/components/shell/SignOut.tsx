'use client';
// Log out: disconnects Strava and deletes this browser's copy, after one confirm.
// Logging back in always goes through Strava again, so a log-out that kept the connection would protect nothing.
import { useState } from 'react';
import { useData } from '@/lib/data/DataProvider';
import { ConfirmDialog } from '../ui/Sheet';
import { Icon } from '../ui/Icon';

/** Shown in every mode: "Log out" with Strava, "Exit demo" or "Exit sample" otherwise. */
export function SignOutButton({ label, className = 'btn btn-quiet', icon = false }: { label?: string; className?: string; icon?: boolean }) {
  const { mode, deleteEverything } = useData();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const strava = mode === 'strava';

  // deleteEverything never throws and reports what it could not do; the shell then moves to welcome.
  const onConfirm = async () => {
    setBusy(true);
    try {
      await deleteEverything();
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => setConfirm(true)}>
        {icon && <Icon name="logout" size={22} />}
        <span>{label ?? (strava ? 'Log out' : mode === 'demo' ? 'Exit demo' : 'Exit sample')}</span>
      </button>
      <ConfirmDialog
        open={confirm} busy={busy} onCancel={() => setConfirm(false)} onConfirm={() => { void onConfirm(); }}
        title={strava ? 'Log out?' : mode === 'demo' ? 'Leave the demo?' : 'Leave the sample?'}
        confirmLabel={strava ? 'Log out' : 'Leave'}
        body={strava
          ? <p>This disconnects Insite from your Strava account and deletes every run, track and setting kept in this browser. Your runs on Strava are not touched. To come back, connect again.</p>
          : <p>Goes back to the start screen. Nothing of yours is stored.</p>}
      />
    </>
  );
}
