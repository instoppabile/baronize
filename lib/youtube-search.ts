import { createYouTubeProvider, withSearchDiagnostics } from './youtubejs-provider.ts';
export type SearchResult = { videoId: string; title: string; channel: string };
export type SearchFilters = { order: 'relevance' | 'viewCount' | 'date'; duration: 'any' | 'short' | 'medium' | 'long'; musicOnly: boolean };
export class SearchError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
function record(value: unknown): Record<string, unknown> | null { return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
export function searchFilters(value: unknown = {}): SearchFilters {
  const filters = record(value);
  if (!filters) throw new SearchError('Filtri di ricerca non validi.', 400);
  const order = filters.order ?? 'relevance', duration = filters.duration ?? 'any', musicOnly = filters.musicOnly ?? false;
  if (typeof order !== 'string' || typeof duration !== 'string' || !['relevance', 'viewCount', 'date'].includes(order) || !['any', 'short', 'medium', 'long'].includes(duration) || typeof musicOnly !== 'boolean') throw new SearchError('Filtri di ricerca non validi.', 400);
  return { order: order as SearchFilters['order'], duration: duration as SearchFilters['duration'], musicOnly };
}
function title(value: string) {
  return value.slice(0, 400).replace(/&(?:amp|quot|apos|lt|gt|#39);/g, entity => ({ '&amp;': '&', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&lt;': '<', '&gt;': '>' })[entity]!);
}
export function searchResults(payload: unknown): SearchResult[] {
  const items = record(payload)?.items;
  if (!Array.isArray(items)) throw new SearchError('Risposta YouTube non disponibile.', 502);
  const results: SearchResult[] = [];
  for (const raw of items) {
    const item = record(raw), id = record(item?.id), snippet = record(item?.snippet);
    if (typeof id?.videoId !== 'string' || !/^[\w-]{11}$/.test(id.videoId) || typeof snippet?.title !== 'string' || typeof snippet.channelTitle !== 'string') continue;
    if (!results.some(result => result.videoId === id.videoId)) results.push({ videoId: id.videoId, title: title(snippet.title), channel: title(snippet.channelTitle) });
    if (results.length === 20) break;
  }
  return results;
}
export type SearchProvider = (query: string, filters: SearchFilters) => Promise<unknown>;
export class YouTubeSearch {
  private provider: SearchProvider;
  private limit: number;
  private started = Date.now();
  private calls = 0;
  private minute = Date.now();
  private minuteCalls = 0;
  private cache = new Map<string, { results: SearchResult[]; expires: number }>();
  private pending = new Map<string, Promise<SearchResult[]>>();
  constructor(limit = 1000, provider: SearchProvider = createYouTubeProvider()) { this.limit = limit; this.provider = provider; }

  async search(input: string, filterInput: unknown = {}): Promise<SearchResult[]> {
    const query = input.trim().replace(/\s+/g, ' ');
    const filters = searchFilters(filterInput);
    if (query.length < 2 || query.length > 120 || /[\x00-\x1f\x7f]/.test(query)) throw new SearchError('Inserisci da 2 a 120 caratteri.', 400);
    if (!Number.isInteger(this.limit) || this.limit < 1 || this.limit > 10000) throw new SearchError('Configurazione ricerca non valida.', 503);
    const now = Date.now(), cacheKey = JSON.stringify([query.toLowerCase(), filters.order, filters.duration, filters.musicOnly]);
    for (const [key, value] of this.cache) if (value.expires <= now) this.cache.delete(key);
    const cached = this.cache.get(cacheKey); if (cached) return cached.results;
    const pending = this.pending.get(cacheKey); if (pending) return pending;
    if (now - this.started >= 86400000) { this.started = now; this.calls = 0; }
    if (now - this.minute >= 60000) { this.minute = now; this.minuteCalls = 0; }
    if (this.calls >= this.limit) throw new SearchError('Limite temporaneo delle ricerche raggiunto. Puoi usare un link YouTube.', 429);
    if (this.minuteCalls >= 6 || this.pending.size >= 2) throw new SearchError('Troppe ricerche. Attendi un minuto e riprova.', 429);
    this.calls++; this.minuteCalls++;
    const task = this.load(query, filters).then(results => {
      if (this.cache.size >= 100) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(cacheKey, { results, expires: Date.now() + 10 * 60000 });
      return results;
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
