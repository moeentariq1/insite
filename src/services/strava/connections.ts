// The token store: one row per connected athlete, tokens sealed with TOKEN_KEY, plus the
// append-only event log. All database access for Strava connections goes through here.
import 'server-only';
import { z } from 'zod';
import type { Logger } from '../log';
import { seal, unseal } from '../crypto';
import { dbDelete, dbInsert, dbSelect, dbUpdate, DbError } from '../db/rest';
import type { StravaConfig } from './config';

const CONNECTIONS = 'strava_connections';
const EVENTS = 'connection_events';

export type ConnectionEventKind =
  | 'connected' | 'disconnected_by_athlete' | 'disconnected_by_admin' | 'disconnected_inactive' | 'revoked_on_strava';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  /** Unix seconds. */
  expiresAt: number;
}

export interface Connection {
  id: string;
  athleteId: number;
  tokens: Tokens;
  /** The stored ciphertext, used as a version stamp so two refreshes can't overwrite each other. */
  refreshSealed: string;
  connectedAt: Date;
  lastSeenAt: Date;
}

/** What the admin page may see: no tokens, no names (Strava data is shown only to its athlete). */
export interface ConnectionSummary {
  athleteId: number;
  connectedAt: string;
  lastSeenAt: string;
  termsVersion: string;
}

const rowSchema = z.object({
  id: z.uuid(),
  athlete_id: z.number().int(),
  access_token_sealed: z.string(),
  refresh_token_sealed: z.string(),
  access_expires_at: z.string(),
  connected_at: z.string(),
  last_seen_at: z.string(),
});
const summarySchema = z.object({ athlete_id: z.number().int(), connected_at: z.string(), last_seen_at: z.string(), terms_version: z.string() });
const idSchema = z.object({ id: z.uuid() });
const athleteSchema = z.object({ athlete_id: z.number().int() });
const ROW_COLUMNS = 'id,athlete_id,access_token_sealed,refresh_token_sealed,access_expires_at,connected_at,last_seen_at';

/** Stored tokens can't be opened (TOKEN_KEY changed). The row is useless and is deleted. */
export class UnreadableTokens extends Error {
  constructor(readonly athleteId: number) {
    super('Stored tokens unreadable');
    this.name = 'UnreadableTokens';
  }
}

function toConnection(row: z.infer<typeof rowSchema>, cfg: StravaConfig, log: Logger): Connection {
  const accessToken = unseal(row.access_token_sealed, cfg.store.tokenKey);
  const refreshToken = unseal(row.refresh_token_sealed, cfg.store.tokenKey);
  if (accessToken === null || refreshToken === null) {
    // Only happens if TOKEN_KEY changed: the athlete has to connect again.
    log.error('stored tokens could not be opened', { athleteId: row.athlete_id });
    throw new UnreadableTokens(row.athlete_id);
  }
  return {
    id: row.id,
    athleteId: row.athlete_id,
    tokens: { accessToken, refreshToken, expiresAt: Math.floor(Date.parse(row.access_expires_at) / 1000) },
    refreshSealed: row.refresh_token_sealed,
    connectedAt: new Date(row.connected_at),
    lastSeenAt: new Date(row.last_seen_at),
  };
}

const iso = (unixS: number) => new Date(unixS * 1000).toISOString();

export async function getConnection(cfg: StravaConfig, athleteId: number, log: Logger): Promise<Connection | null> {
  const rows = await dbSelect(cfg.store, CONNECTIONS, { select: ROW_COLUMNS, athlete_id: `eq.${athleteId}` }, rowSchema, log);
  return rows[0] ? toConnection(rows[0], cfg, log) : null;
}

/** Creates the row, or replaces the tokens of an existing one (same id, so other devices stay signed in). */
export async function saveConnection(cfg: StravaConfig, athleteId: number, tokens: Tokens, termsVersion: string, log: Logger): Promise<string> {
  const now = new Date().toISOString();
  const rows = await dbInsert(cfg.store, CONNECTIONS, {
    athlete_id: athleteId,
    access_token_sealed: seal(tokens.accessToken, cfg.store.tokenKey),
    refresh_token_sealed: seal(tokens.refreshToken, cfg.store.tokenKey),
    access_expires_at: iso(tokens.expiresAt),
    last_seen_at: now,
    terms_version: termsVersion,
    terms_accepted_at: now,
  }, idSchema, log, 'athlete_id');
  if (!rows[0]) throw new DbError('Connection not saved');
  return rows[0].id;
}

/** Writes refreshed tokens only if nobody else refreshed first. False means another request won. */
export async function replaceTokens(cfg: StravaConfig, conn: Connection, tokens: Tokens, log: Logger): Promise<boolean> {
  const write = () => dbUpdate(cfg.store, CONNECTIONS,
    { id: `eq.${conn.id}`, refresh_token_sealed: `eq.${conn.refreshSealed}`, select: 'id' },
    {
      access_token_sealed: seal(tokens.accessToken, cfg.store.tokenKey),
      refresh_token_sealed: seal(tokens.refreshToken, cfg.store.tokenKey),
      access_expires_at: iso(tokens.expiresAt),
    }, idSchema, log);
  // Strava has already killed the old refresh token, so losing this write loses the connection: try twice.
  const rows = await write().catch(err => {
    if (!(err instanceof DbError)) throw err;
    log.warn('token write failed, retrying once');
    return write();
  });
  return rows.length > 0;
}

export async function markSeen(cfg: StravaConfig, athleteId: number, log: Logger): Promise<void> {
  await dbUpdate(cfg.store, CONNECTIONS, { athlete_id: `eq.${athleteId}`, select: 'id' }, { last_seen_at: new Date().toISOString() }, idSchema, log);
}

/** Deletes exactly the row that was read: a reconnect in between made a new row, which stays. */
export async function deleteConnection(cfg: StravaConfig, conn: Pick<Connection, 'id'>, log: Logger): Promise<void> {
  await dbDelete(cfg.store, CONNECTIONS, { id: `eq.${conn.id}` }, log);
}

/** For rows whose tokens can't be opened: nothing else can be done with them. */
export async function deleteUnreadable(cfg: StravaConfig, athleteId: number, log: Logger): Promise<void> {
  await dbDelete(cfg.store, CONNECTIONS, { athlete_id: `eq.${athleteId}` }, log);
}

/** Marks a removal Strava did not confirm, so the nightly job tries other athletes first. */
export async function markDisconnectFailed(cfg: StravaConfig, conn: Pick<Connection, 'id'>, log: Logger): Promise<void> {
  await dbUpdate(cfg.store, CONNECTIONS, { id: `eq.${conn.id}`, select: 'id' }, { disconnect_failed_at: new Date().toISOString() }, idSchema, log);
}

export async function listConnections(cfg: StravaConfig, log: Logger): Promise<ConnectionSummary[]> {
  const rows = await dbSelect(cfg.store, CONNECTIONS, { select: 'athlete_id,connected_at,last_seen_at,terms_version', order: 'last_seen_at.desc' }, summarySchema, log);
  return rows.map(r => ({ athleteId: r.athlete_id, connectedAt: r.connected_at, lastSeenAt: r.last_seen_at, termsVersion: r.terms_version }));
}

/**
 * Athletes whose last visit is older than `before`, oldest first. Rows whose removal failed
 * in the last day are skipped, so a few stuck ones can't fill every batch.
 */
export async function listInactive(cfg: StravaConfig, before: Date, limit: number, log: Logger): Promise<number[]> {
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const rows = await dbSelect(cfg.store, CONNECTIONS, {
    select: 'athlete_id', last_seen_at: `lt.${before.toISOString()}`,
    or: `(disconnect_failed_at.is.null,disconnect_failed_at.lt.${dayAgo})`,
    order: 'last_seen_at.asc', limit: String(limit),
  }, athleteSchema, log);
  return rows.map(r => r.athlete_id);
}

/** Append-only. A failed write is logged and never blocks the action it records. */
export async function logEvent(cfg: StravaConfig, athleteId: number, kind: ConnectionEventKind, stravaConfirmed: boolean | null, log: Logger): Promise<void> {
  try {
    await dbInsert(cfg.store, EVENTS, { athlete_id: athleteId, kind, strava_confirmed: stravaConfirmed }, idSchema, log);
  } catch {
    log.error('connection event not recorded', { athleteId, kind });
  }
}

/** Connection events are kept for one year (privacy notice); the database refuses younger deletes. */
export async function deleteEventsBefore(cfg: StravaConfig, before: Date, log: Logger): Promise<void> {
  await dbDelete(cfg.store, EVENTS, { at: `lt.${before.toISOString()}` }, log);
}
