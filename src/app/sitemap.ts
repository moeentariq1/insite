import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Only the public pages: everything else shows the visitor's own runs.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/welcome', '/privacy', '/terms'].map(path => ({ url: `${SITE_URL}${path}` }));
}
