// Owner only: disconnect one athlete. Revokes at Strava and deletes their stored tokens; their
// browser deletes its copy of the runs the next time it opens Insite.
import { logged } from '@/services/route-log';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { errorMessage } from '@/services/log';
import { requireAdmin } from '@/services/strava/admin';
import { disconnectAthlete } from '@/services/strava/access';
import { fromSameOrigin } from '@/services/strava/route-helpers';

const bodySchema = z.object({ athleteId: z.number().int().positive() });
/** The body is one small number; anything bigger is refused before it is read. */
const MAX_BODY_BYTES = 256;
const NO_STORE = { 'Cache-Control': 'no-store' };

export const POST = logged('admin-disconnect', async (log, request: NextRequest) => {
  if (!fromSameOrigin(request, request.nextUrl.origin)) return NextResponse.json({ error: 'bad_request' }, { status: 403, headers: NO_STORE });
  try {
    const gate = await requireAdmin(log);
    if (!gate.ok) return gate.response;
    if (Number(request.headers.get('content-length') ?? MAX_BODY_BYTES + 1) > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'bad_request' }, { status: 413, headers: NO_STORE });
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'bad_request' }, { status: 400, headers: NO_STORE });
    if (parsed.data.athleteId === gate.adminAthleteId) {
      // Your own connection goes through Settings, which also deletes this browser's copy.
      return NextResponse.json({ error: 'use_settings' }, { status: 400, headers: NO_STORE });
    }
    const result = await disconnectAthlete(gate.cfg, parsed.data.athleteId, 'disconnected_by_admin', log, true);
    if (result.revoked === null) return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    log.error('admin disconnect failed', { err: errorMessage(err) });
    return NextResponse.json({ error: 'upstream' }, { status: 503, headers: NO_STORE });
  }
});
