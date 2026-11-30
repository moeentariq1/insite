import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const { seal, unseal } = await import('./crypto');
const { openSession, sealSession } = await import('./strava/session');

const key = Buffer.alloc(32, 7);
const other = Buffer.alloc(32, 8);

describe('sealing', () => {
  it('round-trips and refuses another key or tampering', () => {
    const s = seal('refresh-token', key);
    expect(unseal(s, key)).toBe('refresh-token');
    expect(unseal(s, other)).toBeNull();
    expect(unseal(s.slice(0, -2) + (s.endsWith('A') ? 'BB' : 'AA'), key)).toBeNull();
    expect(seal('same', key)).not.toBe(seal('same', key));
  });
});

describe('session cookie', () => {
  const session = { athleteId: 1, firstName: 'Sam', connectionId: '5c4b3e8e-6f0a-4b8a-9d55-0d6c0f5a1e2b', signedInAt: Math.floor(Date.now() / 1000) };

  it('opens a current cookie', () => {
    expect(openSession(sealSession(session, key), key)).toEqual(session);
  });

  it('treats the old token-carrying cookie as signed out', () => {
    const old = seal(JSON.stringify({ athleteId: 1, firstName: 'Sam', accessToken: 'a', refreshToken: 'r', expiresAt: 1, signedInAt: session.signedInAt }), key);
    expect(openSession(old, key)).toBeNull();
  });

  it('expires after 90 days', () => {
    const stale = { ...session, signedInAt: session.signedInAt - 91 * 86_400 };
    expect(openSession(sealSession(stale, key), key)).toBeNull();
  });
});
