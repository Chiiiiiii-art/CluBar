import type { MetadataRoute } from 'next';

const SITE_URL = process.env.AUTH_URL || 'https://clubar-kappa.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin', '/me', '/my-clubs', '/clubs/*/manage'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
