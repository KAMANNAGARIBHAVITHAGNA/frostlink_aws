import type { NextConfig } from 'next';

const DJANGO_API_ORIGIN = process.env.DJANGO_API_ORIGIN ?? 'http://127.0.0.1:8000';

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${DJANGO_API_ORIGIN}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
