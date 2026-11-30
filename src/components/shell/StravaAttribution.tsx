/* eslint-disable @next/next/no-img-element -- Strava's official logo files, used unmodified per their brand guidelines */

/** Strava's official "Compatible with Strava" mark. Black on light themes, white on dark. */
export function StravaAttribution() {
  return (
    <span className="strava-attr">
      <img className="on-light" src="/strava/compatible-with-strava-black.svg" alt="Compatible with Strava" width={153} height={13} />
      <img className="on-dark" src="/strava/compatible-with-strava-white.svg" alt="" aria-hidden="true" width={153} height={13} />
    </span>
  );
}
