// Gate for the owner-only routes. Anyone else gets a plain 404, so the routes don't advertise themselves.
import 'server-only';
import { NextResponse } from 'next/server';
import type { Logger } from '../log';
import { getStravaConfig, type StravaConfig } from './config';
import { currentConnection, isAdmin } from './current';

export type AdminGate = { ok: true; cfg: StravaConfig; adminAthleteId: number } | { ok: false; response: NextResponse };

const notFound = () => NextResponse.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function requireAdmin(log: Logger): Promise<AdminGate> {
  const cfg = getStravaConfig();
  if (!cfg || cfg.adminAthleteId === null) return { ok: false, response: notFound() };
  const current = await currentConnection(cfg, log);
  if (!isAdmin(cfg, current)) {
    log.warn('admin route refused', { signedIn: current.kind === 'ok' });
    return { ok: false, response: notFound() };
  }
  return { ok: true, cfg, adminAthleteId: cfg.adminAthleteId };
}
