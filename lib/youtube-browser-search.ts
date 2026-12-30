import {
  normalizeSearchQuery, searchFilters, searchResults, SearchError, videoSearchUrl,
  type SearchFilters, type SearchResult,
} from './youtube-search-common.ts';

export function browserSearchUrl(query: string, filters: SearchFilters, now: number) {
  const url = new URL(videoSearchUrl);
  url.searchParams.set('q', filters.musicOnly ? query + ' music' : query);
  url.searchParams.set('order', filters.order === 'viewCount' ? 'viewCount' : 'relevance');
  if (filters.order === 'date') {
    // The existing option means “past month”, not newest first.
    url.searchParams.set('publishedAfter', new Date(now - 30 * 86400000).toISOString());
  }
  if (filters.duration !== 'any') url.searchParams.set('videoDuration', filters.duration);
  return url.href;
}

function requestError(status: number, payload: unknown) {
  type Reasons = { reason?: string }[];
  const error = (payload as { error?: { errors?: Reasons; details?: Reasons } } | null)?.error;
  const reasons = Array.isArray(error?.errors) ? error.errors.map(item => item?.reason) : [];
  if (status === 429 || ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].some(r => reasons.includes(r))) {
    return new SearchError('quota', 429);
  }
  if (status === 403 || reasons.includes('keyInvalid') ||
      (Array.isArray(error?.details) && error.details.some(item => item?.reason === 'API_KEY_INVALID'))) {
    return new SearchError('configuration', 403);
  }
  return new SearchError('unavailable', status);
}

export function browserSearchFailure(error: unknown) {
  if (error instanceof SearchError && error.status === 429) return 'quota';
  if (error instanceof SearchError && error.status === 403) return 'configuration';
  return 'unavailable';
}

// Scope the cache to this search form. Never persist search terms or API keys.
export function createBrowserSearch(send: typeof fetch) {
  const cache = new Map<string, { results: SearchResult[]; expires: number }>();
  return async (key: string, input: string, options: SearchFilters, signal: AbortSignal) => {
    if (!key) throw new SearchError('configuration', 403);
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const query = normalizeSearchQuery(input);
    const filters = searchFilters(options);
    const now = Date.now();
    const cacheKey = JSON.stringify([query.toLowerCase(), filters]);
    for (const [id, entry] of cache) if (entry.expires <= now) cache.delete(id);
    const hit = cache.get(cacheKey);
    if (hit) return hit.results;

    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, 15000);
    try {
      const response = await send(browserSearchUrl(query, filters, now), {
        headers: { 'X-Goog-Api-Key': key },
        cache: 'no-store', credentials: 'omit', redirect: 'error',
        referrerPolicy: 'strict-origin', signal: controller.signal,
      });
      const payload: unknown = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (!response.ok) throw requestError(response.status, payload);
      const results = searchResults(payload);
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(cacheKey, { results, expires: Date.now() + 600000 });
      return results;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  };
}
