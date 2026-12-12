import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  cacheComponents: true, // fast: pages are prerendered + cached, updated on demand
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
  images: {
    // Vercel er image optimizer free plan e mashe 5000 tar beshi photo banay na (tarpor photo "?" hoye jay).
    // Tai nijer loader: photo choto WebP kore free CDN theke ashe → limit nai, 3G te o fast.
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    qualities: [60, 70, 75],
    deviceSizes: [640, 828, 1080, 1440, 1920],
    imageSizes: [64, 96, 128, 256, 384],
    // product photos come from Supabase Storage
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' }],
  },
  async headers() {
    const base = [
      { key: 'X-Frame-Options', value: 'DENY' }, // no clickjacking (site can't be put inside another site)
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
    ]
    const priv = [...base, { key: 'Cache-Control', value: 'no-store, private' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }]
    return [
      { source: '/:path*', headers: base },
      { source: '/admin/:path*', headers: priv },
      { source: '/reseller/:path*', headers: priv },
      { source: '/login', headers: priv },
    ]
  },
  experimental: {
    serverActions: { bodySizeLimit: '8mb' }, // for photo uploads
  },
}

export default nextConfig
