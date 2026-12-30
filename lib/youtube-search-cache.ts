import { searchFilters, searchLimit, searchTtlMs, type SearchFilters, type SearchResult } from './youtube-search-common.ts';

// Also read by the ES5 TV client. Version this format if the filters or result shape change.
const storageKey = 'baronize:search:v2';
const capacity = 100;
type CacheEntry = { key: string; results: SearchResult[]; expiresAt: number };
type CacheStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function deviceStorage() {
  try { return window.localStorage; } catch { return null; }
}

export function searchCacheKey(direct: boolean, query: string, filters: SearchFilters) {
  return JSON.stringify([direct ? 'google' : 'server', query.toLowerCase(), filters.order, filters.duration, filters.musicOnly]);
}

function validKey(key: unknown) {
  if (typeof key !== 'string') return false;
  try {
    const parts = JSON.parse(key);
    if (!Array.isArray(parts) || parts.length !== 5) return false;
    const [mode, query, order, duration, musicOnly] = parts;
    return (mode === 'server' || mode === 'google') && typeof query === 'string' &&
      query.length >= 2 && query.length <= 120 &&
      key === searchCacheKey(mode === 'google', query, searchFilters({ order, duration, musicOnly }));
  } catch { return false; }
}

export function validSearchResults(results: unknown): results is SearchResult[] {
  return Array.isArray(results) && results.length <= searchLimit && results.every(item =>
    typeof item?.videoId === 'string' && /^[\w-]{11}$/.test(item.videoId) &&
    typeof item.title === 'string' && item.title.trim() && item.title.length <= 400 && item.link === undefined &&
    typeof item.channel === 'string' && item.channel.length <= 400
  ) && new Set(results.map(item => item.videoId)).size === results.length;
}

export function createSearchCache(storage: CacheStorage | null = deviceStorage()) {
  let memory: CacheEntry[] = [];
  let lastRaw: string | null = null;

  function save(entries: CacheEntry[]) {
    memory = entries;
    if (!storage) return;
    // Leave unrelated storage intact even when the device is nearly full.
    let start = 0;
    while (start < entries.length) {
      try {
        const kept = entries.slice(start);
        const raw = JSON.stringify(kept);
        storage.setItem(storageKey, raw);
        memory = kept;
        lastRaw = raw;
        return;
      } catch {
        start += Math.ceil((entries.length - start) / 4);
      }
    }
    if (!entries.length) {
      try { storage.removeItem(storageKey); lastRaw = null; } catch { storage = null; }
    } else storage = null;
  }

  function read() {
    const now = Date.now();
    if (storage) {
      try {
        const raw = storage.getItem(storageKey);
        if (raw !== lastRaw) {
          const entries = raw === null ? [] : JSON.parse(raw);
          if (!Array.isArray(entries)) { save([]); return []; }
          lastRaw = raw;
          memory = entries.slice(-capacity).filter(entry =>
            validKey(entry?.key) && Number.isFinite(entry.expiresAt) && validSearchResults(entry.results)
          );
          if (memory.length !== entries.length) save(memory);
        }
      } catch (error) {
        if (error instanceof SyntaxError) { save([]); return []; }
        storage = null;
      }
    }
    const live = memory.filter(entry => entry.expiresAt > now && entry.expiresAt <= now + searchTtlMs);
    if (live.length !== memory.length) save(live);
    return live;
  }

  read();
  return {
    get(key: string) { return read().find(entry => entry.key === key)?.results; },
    put(key: string, results: SearchResult[], expiresAt: number) {
      const now = Date.now();
      if (!Number.isFinite(expiresAt) || expiresAt <= now || !validSearchResults(results)) return;
      const entries = read().filter(entry => entry.key !== key);
      entries.push({ key, results, expiresAt: Math.min(expiresAt, now + searchTtlMs) });
      save(entries.slice(-capacity));
    },
  };
}
