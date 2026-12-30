export const searchLimit = 50;
export const searchTtlMs = 30 * 86400000;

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
    if (typeof id?.videoId !== 'string' || !/^[\w-]{11}$/.test(id.videoId) || typeof snippet?.title !== 'string' || !snippet.title.trim() || typeof snippet.channelTitle !== 'string') continue;
    if (!results.some(result => result.videoId === id.videoId)) results.push({ videoId: id.videoId, title: title(snippet.title), channel: title(snippet.channelTitle) });
    if (results.length === searchLimit) break;
  }
  return results;
}

export function normalizeSearchQuery(input: string) {
  const query = input.trim().replace(/\s+/g, ' ');
  if (query.length < 2 || query.length > 120 || /[\x00-\x1f\x7f]/.test(query)) throw new SearchError('Inserisci da 2 a 120 caratteri.', 400);
  return query;
}

export const videoSearchOrigin = 'https://youtube.googleapis.com';
export const videoSearchUrl = `${videoSearchOrigin}/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&videoSyndicated=true&maxResults=${searchLimit}&regionCode=IT&relevanceLanguage=it`;

export const browserSearchLabels = {
  it: {
    notice: 'Il browser invia la ricerca direttamente a YouTube.',
    unavailable: 'Ricerca YouTube non disponibile. Riprova o usa un link.',
    quota: 'Limite di ricerca YouTube raggiunto. Riprova più tardi o usa un link.',
    configuration: 'Ricerca YouTube non configurata correttamente. Puoi usare un link.',
  },
  en: {
    notice: 'Your browser sends searches directly to YouTube.',
    unavailable: 'YouTube search is unavailable. Try again or use a link.',
    quota: 'YouTube search limit reached. Try again later or use a link.',
    configuration: 'YouTube search is not configured correctly. You can use a link.',
  },
  de: {
    notice: 'Dein Browser sendet die Suche direkt an YouTube.',
    unavailable: 'YouTube-Suche nicht verfügbar. Versuche es erneut oder nutze einen Link.',
    quota: 'Suchlimit bei YouTube erreicht. Versuche es später erneut oder nutze einen Link.',
    configuration: 'Die YouTube-Suche ist falsch konfiguriert. Du kannst einen Link nutzen.',
  },
  fr: {
    notice: 'Ton navigateur envoie la recherche directement à YouTube.',
    unavailable: 'Recherche YouTube indisponible. Réessaie ou utilise un lien.',
    quota: 'Limite de recherches YouTube atteinte. Réessaie plus tard ou utilise un lien.',
    configuration: 'La recherche YouTube est mal configurée. Tu peux utiliser un lien.',
  },
  es: {
    notice: 'Tu navegador envía la búsqueda directamente a YouTube.',
    unavailable: 'La búsqueda de YouTube no está disponible. Inténtalo de nuevo o usa un enlace.',
    quota: 'Se ha alcanzado el límite de búsquedas de YouTube. Inténtalo más tarde o usa un enlace.',
    configuration: 'La búsqueda de YouTube está mal configurada. Puedes usar un enlace.',
  },
};
