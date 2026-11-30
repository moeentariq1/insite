// Versions of the terms a runner agrees to before connecting. Bump TERMS_VERSION whenever the
// terms or privacy notice change in a way people should agree to again; the version is stored
// with each connection.
export const TERMS_VERSION = '2026-12-01';
export const TERMS_UPDATED = '1 December 2026';

/** A connection with no visit for this long is disconnected by the daily job. */
export const INACTIVE_DAYS = 2;
