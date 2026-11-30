// Wraps a route handler: one logger per request, one "done" line with status and time, the
// request id in an x-request-id header (search Vercel's logs for it), and a 500 instead of a
// crash for anything unexpected.
import 'server-only';
import { NextResponse } from 'next/server';
import { createLogger, errorMessage, type Logger } from './log';

export function logged<A extends unknown[]>(module: string, handler: (log: Logger, ...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    const log = createLogger(module);
    const started = Date.now();
    let res: Response;
    try {
      res = await handler(log, ...args);
    } catch (err) {
      // Next's own control-flow errors (prerender bail-outs) must pass through untouched.
      if (err instanceof Error && 'digest' in err) throw err;
      log.error('unhandled failure', { err: errorMessage(err) });
      res = NextResponse.json({ error: 'upstream' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
    }
    try {
      res.headers.set('x-request-id', log.correlationId);
    } catch {
      // Some responses (plain redirects) have read-only headers; the log line still has the id.
    }
    const ms = Date.now() - started;
    if (res.status >= 500) log.error('done', { status: res.status, ms });
    else if (res.status === 429 || res.status === 403) log.warn('done', { status: res.status, ms });
    else log.info('done', { status: res.status, ms });
    return res;
  };
}
