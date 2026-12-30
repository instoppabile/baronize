import {
  normalizeSearchQuery, searchFilters, searchResults, SearchError, videoSearchUrl,
  type SearchFilters, searchTtlMs,
} from './youtube-search-common.ts';

import { createSearchCache, searchCacheKey, validSearchResults } from './youtube-search-cache.ts';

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

export function createBrowserSearch(send: typeof fetch, cache = createSearchCache()) {
  return async (key: string | undefined, input: string, options: SearchFilters, signal: AbortSignal) => {
    if (key === '') throw new SearchError('configuration', 403);
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const query = normalizeSearchQuery(input);
    const filters = searchFilters(options);
    const cacheKey = searchCacheKey(key !== undefined, query, filters);
    const hit = cache.get(cacheKey);
    if (hit) return hit;

    if (key === undefined) {
      const response = await send('/api/youtube/search', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, filters }), signal, cache: 'no-store',
      });
      const data = await response.json();
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (!response.ok || !validSearchResults(data?.results)) {
        throw new SearchError(typeof data?.error === 'string' ? data.error : '', response.status);
      }
      // A shared server cache hit can already be several days old.
      cache.put(cacheKey, data.results, data.expiresAt);
      return data.results;
    }

    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, 15000);
    try {
      const response = await send(browserSearchUrl(query, filters, Date.now()), {
        headers: { 'X-Goog-Api-Key': key },
        cache: 'no-store', credentials: 'omit', redirect: 'error',
        referrerPolicy: 'strict-origin', signal: controller.signal,
      });
      const payload: unknown = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (!response.ok) throw requestError(response.status, payload);
      const results = searchResults(payload);
      cache.put(cacheKey, results, Date.now() + searchTtlMs);
      return results;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  };
}
