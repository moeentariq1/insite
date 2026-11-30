// Strava sends the runner back here. Checks state and scope, swaps the code, stores the tokens
// sealed in the token store, and sets a session cookie that names the connection.
import { cookies } from 'next/headers';
import { logged } from '@/services/route-log';
import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { errorMessage } from '@/services/log';
import { getStravaConfig } from '@/services/strava/config';
import { deauthorize, exchangeCode, type SignIn } from '@/services/strava/oauth';
import { logEvent, saveConnection } from '@/services/strava/connections';
import { sealSession, sessionCookieOptions, SESSION_COOKIE, SESSION_MAX_AGE_S, STATE_COOKIE } from '@/services/strava/session';
import { TERMS_VERSION } from '@/core/legal';

const REQUIRED_SCOPE = 'activity:read_all';

/** newOAuthState() makes 32 hex characters; anything else is rejected before comparing bytes. */
const STATE_FORMAT = /^[0-9a-f]{32}$/;

function sameState(a: string | undefined, b: string | null): boolean {
  if (!a || !b || !STATE_FORMAT.test(a) || !STATE_FORMAT.test(b)) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export const GET = logged('strava-callback', async (log, request: NextRequest) => {
  const origin = request.nextUrl.origin;
  const fail = (reason: string) => NextResponse.redirect(new URL(`/welcome?error=${reason}`, origin));
  const cfg = getStravaConfig();
  if (!cfg) return fail('not-configured');

  const q = request.nextUrl.searchParams;
  const jar = await cookies();
  const expectedState = jar.get(STATE_COOKIE)?.value;
  jar.delete(STATE_COOKIE);

  if (q.get('error') === 'access_denied') { log.info('runner declined on Strava'); return fail('denied'); }
  if (!sameState(expectedState, q.get('state'))) { log.warn('state mismatch on callback'); return fail('expired'); }
  const scopes = (q.get('scope') ?? '').split(',');
  if (!scopes.includes(REQUIRED_SCOPE)) { log.info('runner did not grant activity access', { scope: q.get('scope') }); return fail('scope'); }
  const code = q.get('code');
  if (!code) return fail('expired');

  let signIn: SignIn | null = null;
  try {
    signIn = await exchangeCode(cfg, code, log);
    // The state cookie proves this sign-in started at /api/auth/login, which checked the terms.
    const connectionId = await saveConnection(cfg, signIn.athleteId, signIn.tokens, TERMS_VERSION, log);
    await logEvent(cfg, signIn.athleteId, 'connected', null, log);
    const session = { athleteId: signIn.athleteId, firstName: signIn.firstName, connectionId, signedInAt: Math.floor(Date.now() / 1000) };
    jar.set(SESSION_COOKIE, sealSession(session, cfg.sessionKey), sessionCookieOptions(SESSION_MAX_AGE_S));
    log.info('signed in', { athleteId: signIn.athleteId });
    return NextResponse.redirect(new URL('/?connected=1', origin));
  } catch (err) {
    log.error('sign-in failed', { err: errorMessage(err) });
    // Strava granted access but it wasn't stored: revoke it, or it holds a place nobody can free.
    if (signIn) await deauthorize(signIn.tokens.accessToken, log);
    return fail('strava');
  }
});
