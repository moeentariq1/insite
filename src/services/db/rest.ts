// A small client for the Supabase REST API (PostgREST) with the secret key. Server only.
// Every response is validated with zod by the caller's schema. No SDK dependency needed.
import 'server-only';
import { z } from 'zod';
import { errorMessage, type Logger } from '../log';

const DB_TIMEOUT_MS = 8_000;

export class DbError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DbError';
  }
}

export interface DbConfig { url: string; secretKey: string }

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** Query values are always passed through URLSearchParams, so nothing is spliced into the URL by hand. */
async function request(db: DbConfig, method: Method, table: string, query: Record<string, string>, log: Logger, body?: unknown, prefer?: string): Promise<unknown> {
  const url = `${db.url}/rest/v1/${table}?${new URLSearchParams(query)}`;
  const headers: Record<string, string> = { apikey: db.secretKey, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(DB_TIMEOUT_MS) });
  } catch (err) {
    log.error('token store unreachable', { method, table, err: errorMessage(err) });
    throw new DbError('Token store unreachable');
  }
  if (!res.ok) {
    // PostgREST error bodies can echo values; log the status and code only.
    const code = await res.json().then((b: unknown) => (b && typeof b === 'object' && 'code' in b ? String(b.code) : null)).catch(() => null);
    log.error('token store rejected a request', { method, table, status: res.status, code });
    throw new DbError(`Token store error ${res.status}`);
  }
  return res.status === 204 ? [] : res.json();
}

export function dbSelect<T>(db: DbConfig, table: string, query: Record<string, string>, row: z.ZodType<T>, log: Logger): Promise<T[]> {
  return request(db, 'GET', table, query, log).then(b => parseRows(b, row, table, log));
}

export function dbInsert<T>(db: DbConfig, table: string, values: object, row: z.ZodType<T>, log: Logger, upsertOn?: string): Promise<T[]> {
  const query: Record<string, string> = upsertOn ? { on_conflict: upsertOn } : {};
  const prefer = `return=representation${upsertOn ? ',resolution=merge-duplicates' : ''}`;
  return request(db, 'POST', table, query, log, values, prefer).then(b => parseRows(b, row, table, log));
}

/** Returns the rows changed, so a conditional update can tell whether it matched. */
export function dbUpdate<T>(db: DbConfig, table: string, query: Record<string, string>, values: object, row: z.ZodType<T>, log: Logger): Promise<T[]> {
  return request(db, 'PATCH', table, query, log, values, 'return=representation').then(b => parseRows(b, row, table, log));
}

export function dbDelete(db: DbConfig, table: string, query: Record<string, string>, log: Logger): Promise<void> {
  return request(db, 'DELETE', table, query, log, undefined, 'return=minimal').then(() => undefined);
}

/** Calls a Postgres function through PostgREST (`/rpc/<name>`) and validates its result. */
export async function dbRpc<T>(db: DbConfig, fn: string, args: object, result: z.ZodType<T>, log: Logger): Promise<T> {
  const parsed = result.safeParse(await request(db, 'POST', `rpc/${fn}`, {}, log, args));
  if (!parsed.success) {
    log.error('token store reply had an unexpected shape', { fn });
    throw new DbError('Unexpected reply from the token store');
  }
  return parsed.data;
}

function parseRows<T>(body: unknown, row: z.ZodType<T>, table: string, log: Logger): T[] {
  const parsed = z.array(row).safeParse(body);
  if (!parsed.success) {
    log.error('token store reply had an unexpected shape', { table });
    throw new DbError('Unexpected reply from the token store');
  }
  return parsed.data;
}
