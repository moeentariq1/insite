// The owner-only calls behind the Connected runners page. Never throw; failures come back as values.
import { z } from 'zod';

const listSchema = z.object({
  you: z.number().int(),
  connections: z.array(z.object({ athleteId: z.number().int(), connectedAt: z.string(), lastSeenAt: z.string(), termsVersion: z.string() })),
});
export type ConnectionList = z.infer<typeof listSchema>;

/** Null: not the owner (or not signed in). Error: the server could not answer. */
export async function fetchConnections(): Promise<ConnectionList | null | 'error'> {
  try {
    const res = await fetch('/api/admin/connections', { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) { console.error('[admin] list failed', res.status); return 'error'; }
    const parsed = listSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : 'error';
  } catch (err) {
    console.error('[admin] list unreachable', err);
    return 'error';
  }
}

const resultSchema = z.object({ revoked: z.boolean().nullable(), removed: z.boolean() });
export type RemoveResult = z.infer<typeof resultSchema>;

export async function removeConnection(athleteId: number): Promise<RemoveResult | 'error'> {
  try {
    const res = await fetch('/api/admin/connections/disconnect', {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ athleteId }),
    });
    if (!res.ok) { console.error('[admin] disconnect failed', res.status); return 'error'; }
    const parsed = resultSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : 'error';
  } catch (err) {
    console.error('[admin] disconnect unreachable', err);
    return 'error';
  }
}
