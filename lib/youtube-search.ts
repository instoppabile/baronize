import { createYouTubeProvider, withSearchDiagnostics } from './youtubejs-provider.ts';
import { SearchError, normalizeSearchQuery, searchFilters, searchResults, searchTtlMs, type SearchFilters, type SearchResult } from './youtube-search-common.ts';
export { SearchError, searchFilters, searchResults, type SearchFilters, type SearchResult } from './youtube-search-common.ts';
export type SearchProvider = (query: string, filters: SearchFilters) => Promise<unknown>;
type SearchEntry = { results: SearchResult[]; expiresAt: number };
export class YouTubeSearch {
  private provider: SearchProvider;
  private limit: number;
  private started = Date.now();
  private calls = 0;
  private minute = Date.now();
  private minuteCalls = 0;
  private cache = new Map<string, SearchEntry>();
  private pending = new Map<string, Promise<SearchEntry>>();
  constructor(limit = 1000, provider: SearchProvider = createYouTubeProvider()) { this.limit = limit; this.provider = provider; }

  async search(input: string, filterInput: unknown = {}): Promise<SearchResult[]> {
    return (await this.searchWithExpiry(input, filterInput)).results;
  }

  async searchWithExpiry(input: string, filterInput: unknown = {}): Promise<SearchEntry> {
    const query = normalizeSearchQuery(input);
    const filters = searchFilters(filterInput);
    if (!Number.isInteger(this.limit) || this.limit < 1 || this.limit > 10000) throw new SearchError('Configurazione ricerca non valida.', 503);
    const now = Date.now(), cacheKey = JSON.stringify([query.toLowerCase(), filters.order, filters.duration, filters.musicOnly]);
    for (const [key, value] of this.cache) if (value.expiresAt <= now) this.cache.delete(key);
    const cached = this.cache.get(cacheKey); if (cached) return cached;
    const pending = this.pending.get(cacheKey); if (pending) return pending;
    if (now - this.started >= 86400000) { this.started = now; this.calls = 0; }
    if (now - this.minute >= 60000) { this.minute = now; this.minuteCalls = 0; }
    if (this.calls >= this.limit) throw new SearchError('Limite temporaneo delle ricerche raggiunto. Puoi usare un link YouTube.', 429);
    if (this.minuteCalls >= 6 || this.pending.size >= 2) throw new SearchError('Troppe ricerche. Attendi un minuto e riprova.', 429);
    this.calls++; this.minuteCalls++;
    const task = this.load(query, filters).then(results => {
      if (this.cache.size >= 100) this.cache.delete(this.cache.keys().next().value!);
      const entry = { results, expiresAt: Date.now() + searchTtlMs };
      this.cache.set(cacheKey, entry);
      return entry;
    });
    this.pending.set(cacheKey, task);
    try { return await task; } finally { this.pending.delete(cacheKey); }
  }
  private async load(query: string, filters: SearchFilters) {
    try {
      return await withSearchDiagnostics(async diagnostic => {
        const payload = await this.provider(query, filters);
        if (diagnostic) diagnostic.stage = 'results';
        return searchResults(payload);
      });
    } catch (error) {
      if (error instanceof SearchError) throw error;
      throw new SearchError('Ricerca YouTube temporaneamente non disponibile. Riprova tra poco o usa un link.', 503);
    }
  }
}
