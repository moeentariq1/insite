// Structured server logging. Every line carries a [module] prefix and a correlation id.
// Never pass tokens, secrets or athlete names in `context`. Debug lines print only with
// LOG_LEVEL=debug (set it on Vercel to trace a problem, then remove it).

type Level = 'debug' | 'info' | 'warn' | 'error';
type Context = Record<string, string | number | boolean | null | undefined>;

export interface Logger {
  correlationId: string;
  debug(msg: string, context?: Context): void;
  info(msg: string, context?: Context): void;
  warn(msg: string, context?: Context): void;
  error(msg: string, context?: Context & { err?: string }): void;
}

export function createLogger(module: string, correlationId: string = crypto.randomUUID()): Logger {
  const write = (level: Level, msg: string, context: Context = {}) => {
    if (level === 'debug' && process.env.LOG_LEVEL !== 'debug') return;
    const line = `[${module}] ${msg} ${JSON.stringify({ level, cid: correlationId, ...context })}`;
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.info(line);
  };
  return {
    correlationId,
    debug: (m, c) => write('debug', m, c),
    info: (m, c) => write('info', m, c),
    warn: (m, c) => write('warn', m, c),
    error: (m, c) => write('error', m, c),
  };
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
