/* eslint-disable @next/next/no-img-element -- Strava's official button artwork, used unmodified as their brand rules require */

/** Strava's official "Connect with Strava" button (brand guidelines §1.1: unmodified, 48px tall). */
export function ConnectWithStrava({ onClick, disabled = false }: { onClick(): void; disabled?: boolean }) {
  return (
    <button type="button" className="connect-strava" onClick={onClick} disabled={disabled}>
      <img src="/strava/connect-with-strava.svg" alt="Connect with Strava" width={237} height={48} />
    </button>
  );
}
