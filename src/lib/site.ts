// The public URL, for link previews, robots and sitemap. On Vercel it falls back to the production
// domain Vercel provides, so previews never point at localhost.
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || (vercelUrl ? `https://${vercelUrl}` : 'http://localhost:3000');

export const REPO_URL = 'https://github.com/moeentariq1/insite';

/** Shown on the Terms and Privacy pages for questions and data requests. */
export const CONTACT_EMAIL = 'moeentariq1@outlook.com';
