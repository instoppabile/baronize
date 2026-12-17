// Fetch Metadata reflects the browser's public origin even behind a reverse proxy.
export function publicSameOrigin(request: Request, appOrigin = process.env.APP_ORIGIN): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site === 'same-origin') return true;
  if (site) return false;

  // Older clients without Fetch Metadata must provide a matching Origin.
  const origin = request.headers.get('origin');
  if (!origin || origin === 'null') return false;
  try {
    const source = new URL(origin);
    if (!['http:', 'https:'].includes(source.protocol) || source.origin !== origin) return false;
    const target = new URL(request.url);
    // Next dev can use localhost internally even when accessed via a LAN address.
    if (process.env.NODE_ENV === 'development' && source.protocol === target.protocol &&
        source.host === request.headers.get('host')) return true;
    return origin === target.origin || (!!appOrigin && origin === new URL(appOrigin).origin);
  } catch {
    return false;
  }
}
