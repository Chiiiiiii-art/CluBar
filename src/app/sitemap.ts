import type { MetadataRoute } from 'next';

const SITE_URL = process.env.AUTH_URL || 'https://clubar-kappa.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/together', '/onboarding'].map((path) => ({ url: `${SITE_URL}${path}` }));
}
