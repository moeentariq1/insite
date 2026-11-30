// OAuth calls to Strava: authorize URL, code exchange, refresh, deauthorize.
import 'server-only';
import type { Logger } from '../log';
import { errorMessage } from '../log';
import { z } from 'zod';
import { STRAVA_OAUTH_URL, STRAVA_SCOPE, type StravaConfig } from './config';
import { tokenResponseSchema, type TokenResponse } from './schemas';
import type { Tokens } from './connections';

/** Refresh a little before expiry so a request never goes out with a token about to lapse. */
const REFRESH_MARGIN_S = 120;
/** Strava normally answers in well under a second; don't let a hang hold the function open. */
export const STRAVA_TIMEOUT_MS = 10_000;

export class StravaAuthError extends Error {
  /**
   * True only when Strava said the refresh token or code itself is invalid (revoked or already
   * used). A bad client secret or any other 400 is not that, and must never end a connection.
   */
  readonly invalidGrant: boolean;
  constructor(message: string, readonly status: number, invalidGrant = false) {
    super(message);
    this.name = 'StravaAuthError';
    this.invalidGrant = invalidGrant;
  }
}

const tokenErrorSchema = z.object({ errors: z.array(z.object({ resource: z.string().optional(), field: z.string().optional(), code: z.string().optional() })) });

/** Strava answers a dead refresh token with errors like [{ resource: 'RefreshToken', field: 'refresh_token', code: 'invalid' }]. */
function namesInvalidGrant(body: unknown): boolean {
  const parsed = tokenErrorSchema.safeParse(body);
  if (!parsed.success) return false;
  return parsed.data.errors.some(e => e.code === 'invalid' && (e.field === 'refresh_token' || e.field === 'code' || e.resource === 'RefreshToken' || e.resource === 'AuthorizationCode'));
}

export function authorizeUrl(cfg: StravaConfig, redirectUri: string, state: string): string {
  const q = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    approval_prompt: 'auto',
    scope: STRAVA_SCOPE,
    state,
  });
  return `${STRAVA_OAUTH_URL}/authorize?${q}`;
}

async function tokenRequest(cfg: StravaConfig, params: Record<string, string>, log: Logger): Promise<TokenResponse> {
  const body = new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, ...params });
  let res: Response;
  try {
    res = await fetch(`${STRAVA_OAUTH_URL}/token`, { method: 'POST', body, cache: 'no-store', signal: AbortSignal.timeout(STRAVA_TIMEOUT_MS) });
  } catch (err) {
    log.error('token request failed to send', { grant: params.grant_type, err: errorMessage(err) });
    throw new StravaAuthError('Could not reach Strava', 502);
  }
  if (!res.ok) {
    const invalidGrant = namesInvalidGrant(await res.json().catch(() => null));
    log.warn('token request rejected', { grant: params.grant_type, status: res.status, invalidGrant });
    if (res.status === 429) throw new StravaAuthError('Strava rate limit reached', 429);
    throw new StravaAuthError('Strava rejected the sign-in', res.status === 401 || res.status === 400 ? 401 : 502, invalidGrant);
  }
  const parsed = tokenResponseSchema.safeParse(await res.json());
  if (!parsed.success) {
    log.error('token response had an unexpected shape', { grant: params.grant_type });
    throw new StravaAuthError('Unexpected reply from Strava', 502);
  }
  return parsed.data;
}

export interface SignIn {
  athleteId: number;
  firstName: string;
  tokens: Tokens;
}

export async function exchangeCode(cfg: StravaConfig, code: string, log: Logger): Promise<SignIn> {
  const t = await tokenRequest(cfg, { code, grant_type: 'authorization_code' }, log);
  if (!t.athlete) throw new StravaAuthError('Strava did not return the athlete', 502);
  return {
    athleteId: t.athlete.id,
    firstName: t.athlete.firstname ?? '',
    tokens: { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: t.expires_at },
  };
}

/** True while the access token has more than a couple of minutes left. */
export function isFresh(tokens: Tokens): boolean {
  return tokens.expiresAt - REFRESH_MARGIN_S > Date.now() / 1000;
}

/** Strava invalidates the old refresh token as soon as it returns a new one. */
export async function refreshTokens(cfg: StravaConfig, refreshToken: string, log: Logger): Promise<Tokens> {
  const t = await tokenRequest(cfg, { refresh_token: refreshToken, grant_type: 'refresh_token' }, log);
  log.info('access token refreshed');
  return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: t.expires_at };
}

/** Revokes our access at Strava. Failure is logged, not thrown: the local sign-out still happens. */
export async function deauthorize(accessToken: string, log: Logger): Promise<boolean> {
  try {
    // Strava documents access_token as a form parameter on this endpoint.
    const res = await fetch(`${STRAVA_OAUTH_URL}/deauthorize`, {
      method: 'POST',
      body: new URLSearchParams({ access_token: accessToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(STRAVA_TIMEOUT_MS),
    });
    if (!res.ok) log.warn('deauthorize rejected', { status: res.status });
    return res.ok;
  } catch (err) {
    log.error('deauthorize failed to send', { err: errorMessage(err) });
    return false;
  }
}
