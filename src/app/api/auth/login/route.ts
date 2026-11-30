// Starts the Strava OAuth flow, only after the runner has agreed to the current terms.
// The state cookie guards the callback against forged requests.
import { cookies } from 'next/headers';
import { logged } from '@/services/route-log';
import { NextResponse, type NextRequest } from 'next/server';
import { getStravaConfig } from '@/services/strava/config';
import { authorizeUrl } from '@/services/strava/oauth';
import { newOAuthState, sessionCookieOptions, STATE_COOKIE, STATE_MAX_AGE_S } from '@/services/strava/session';
import { TERMS_VERSION } from '@/core/legal';

export const GET = logged('strava-login', async (log, request: NextRequest) => {
  const origin = request.nextUrl.origin;
  const cfg = getStravaConfig();
  if (!cfg) {
    log.warn('sign-in attempted before Strava keys were set');
    return NextResponse.redirect(new URL('/welcome?error=not-configured', origin));
  }
  // The callback records TERMS_VERSION as agreed; it can only be reached through this check.
  // A link from another site (Sec-Fetch-Site: cross-site) can't stand in for ticking the box.
  const site = request.headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin' && site !== 'none') {
    log.warn('sign-in started from another site', { site });
    return NextResponse.redirect(new URL('/welcome', origin));
  }
  if (request.nextUrl.searchParams.get('terms') !== TERMS_VERSION) {
    log.info('sign-in without agreeing to the current terms');
    return NextResponse.redirect(new URL('/welcome?error=terms', origin));
  }
  const state = newOAuthState();
  (await cookies()).set(STATE_COOKIE, state, sessionCookieOptions(STATE_MAX_AGE_S));
  log.info('redirecting to Strava');
  return NextResponse.redirect(authorizeUrl(cfg, `${origin}/api/auth/callback`, state));
});
