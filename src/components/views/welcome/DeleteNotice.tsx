import type { DeleteOutcome } from '@/lib/data/DataProvider';
import { Icon } from '@/components/ui/Icon';
import { INACTIVE_DAYS } from '@/core/legal';

const STRAVA_APPS_URL = 'https://www.strava.com/settings/apps';

/** Says plainly what "delete everything" did, and what to do by hand if part of it failed. */
export function DeleteNotice({ outcome }: { outcome: DeleteOutcome }) {
  if (outcome.reason === 'removed') {
    return (
      <div className="notice" role="status">
        <Icon name="alert" />
        <div>
          <p><b>Insite disconnected your Strava account.</b> That happens after {INACTIVE_DAYS} days without opening it, or when the site&apos;s owner frees a place. Your runs are deleted from this browser{outcome.wiped ? '' : ' (clear this site\'s data in your browser settings to finish)'}. Connect again any time.</p>
        </div>
      </div>
    );
  }
  const ok = outcome.wiped && outcome.revoked !== false;
  return (
    <div className={`notice ${ok ? 'good' : ''}`} role="status">
      <Icon name={ok ? 'check' : 'alert'} />
      <div>
        {outcome.wiped
          ? <p><b>Everything in this browser is deleted.</b>{outcome.revoked === true && ' Insite no longer has access to your Strava account.'}</p>
          : <p><b>Some saved runs could not be deleted.</b> Clear this site&apos;s data in your browser settings to remove them.</p>}
        {outcome.revoked === false && (
          <p>
            Strava did not confirm the disconnect. Remove Insite under{' '}
            <a className="view-on-strava" href={STRAVA_APPS_URL} target="_blank" rel="noopener noreferrer">My Apps on Strava</a>.
          </p>
        )}
      </div>
    </div>
  );
}
