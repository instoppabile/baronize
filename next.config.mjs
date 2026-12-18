export default {
  output: 'standalone',
  poweredByHeader: false,
  logging: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), display-capture=(self)' },
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' }
        ]
      },
      {
        source: '/((?!legacy/?$).*)',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }]
      },
      {
        source: '/legacy',
        headers: [{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }]
      }
    ];
  }
};
