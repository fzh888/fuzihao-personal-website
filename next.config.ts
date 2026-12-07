import type { NextConfig } from 'next';
import path from 'path';

function allowedImageHosts() {
  const hosts = new Map<string, 'http' | 'https'>();
  const values = [
    process.env.MEDIA_ALLOWED_HOSTS,
    process.env.NEXT_PUBLIC_MEDIA_ALLOWED_HOSTS,
  ]
    .filter(Boolean)
    .join(',')
    .split(',');

  const endpoint = process.env.COZE_BUCKET_ENDPOINT_URL;
  if (endpoint) values.push(endpoint);

  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    try {
      const url = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
      hosts.set(url.hostname, url.protocol === 'http:' ? 'http' : 'https');
    } catch {
      // Invalid host configuration is ignored.
    }
  }
  return hosts;
}

const imageHosts = allowedImageHosts();
const isDevelopment = process.env.NODE_ENV === 'development';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.cn",
  "font-src 'self' data: https://fonts.gstatic.cn https://fonts.gstatic.com",
  "img-src 'self' data: blob: https: http:",
  "media-src 'self' blob: https: http:",
  "connect-src 'self' https: wss: http: ws:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'none'",
  "frame-ancestors 'self'",
  ...(isDevelopment ? [] : ['upgrade-insecure-requests']),
].join('; ');

const nextConfig: NextConfig = {
  // outputFileTracingRoot: path.resolve(__dirname, '../../'),  // Uncomment and add 'import path from "path"' if needed
  /* config options here */
  serverExternalPackages: ['coze-coding-dev-sdk'],
  webpack: (config, { dev }) => {
    if (dev && config.cache && config.cache.type === 'filesystem') {
      config.cache.cacheDirectory = path.resolve(
        'node_modules/.cache/next-webpack',
      );
    }
    return config;
  },
  allowedDevOrigins: ['*.dev.coze.site', '127.0.0.1', 'localhost'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value:
              'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
          },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [...imageHosts].map(([hostname, protocol]) => ({
      protocol,
      hostname,
      pathname: '/**',
    })),
  },
};

export default nextConfig;
