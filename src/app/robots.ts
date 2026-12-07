import { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/_next/', '/static/', '/contact/manage', '/work-diary'],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
