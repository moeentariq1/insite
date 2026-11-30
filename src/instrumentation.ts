// Checks the Strava settings once at server start, so a bad value shows up in the logs straight away
// instead of quietly turning sign-in off. It logs rather than throws: sample mode should stay up.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { getStravaConfig } = await import('./services/strava/config');
  try {
    const cfg = getStravaConfig();
    console.info(`[startup] Strava sign-in ${cfg ? 'configured' : 'not configured (sample mode only)'}`);
  } catch (err) {
    console.error('[startup] Strava sign-in is OFF because of a bad setting:', err instanceof Error ? err.message : err);
  }
}
