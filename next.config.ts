import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow phones / other devices on the LAN to load dev assets (/_next/*) and HMR.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*'],
  serverExternalPackages: ['unpdf', 'web-push'],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
