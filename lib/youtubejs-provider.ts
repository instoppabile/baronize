import { AsyncLocalStorage } from 'node:async_hooks';
import type { SearchFilters } from './youtube-search.ts';

export function youtubeOptions(filters: SearchFilters) {
  return {
    type: 'video' as const,
    prioritize: filters.order === 'viewCount' ? 'popularity' as const : 'relevance' as const,
    duration: ({ any: 'all', short: 'under_three_mins', medium: 'three_to_twenty_mins', long: 'over_twenty_mins' } as const)[filters.duration],
    ...(filters.order === 'date' ? { upload_date: 'month' as const } : {}),
  };
}

type Endpoint = 'session' | 'config' | 'search';
type Attempt = {
  elapsedMs: number;
  status?: number;
  format?: 'json' | 'html' | 'other';
  failure?: 'timeout' | 'aborted' | 'fetch';
};
type Diagnostic = {
  stage: 'provider' | 'client_import' | 'session' | 'search' | 'mapping' | 'results';
  upstream: Partial<Record<Endpoint, Attempt>>;
};

// Concurrent searches share a client. Keep only the current search's
// transport metadata, never a URL, query, header or body.
const diagnostics = new AsyncLocalStorage<Diagnostic>();

function failureKind(error: unknown, diagnostic: Diagnostic) {
  const search = diagnostic.upstream.search;
  if (search?.status !== undefined && search.status >= 400) return 'http';
  if (error instanceof Error && error.message.startsWith('Cannot perform I/O on behalf of a different request')) return 'worker_io_context';
  if (search?.failure) return search.failure;
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout';
  if (error instanceof Error && error.name === 'AbortError') return 'aborted';
  if (search?.format === 'html') return 'unexpected_html';
  if (diagnostic.stage === 'results') return 'invalid_payload';
  if (error instanceof SyntaxError) return search ? 'invalid_json' : 'syntax';
  if (error instanceof Error && ['No contents found in search response', 'No memo found in feed'].includes(error.message)) return 'unexpected_structure';
  if (error instanceof TypeError) return 'type';
  if (error instanceof ReferenceError) return 'reference';
  return 'unknown';
}

export async function withSearchDiagnostics<T>(operation: (diagnostic?: Diagnostic) => Promise<T>): Promise<T> {
  if (process.env.YOUTUBE_SEARCH_DIAGNOSTICS === '0') return operation();
  const diagnostic: Diagnostic = { stage: 'provider', upstream: {} };
  try {
    return await diagnostics.run(diagnostic, operation, diagnostic);
  } catch (error) {
    // Error messages, stacks and InnertubeError.info may contain user data.
    console.warn({
      event: 'youtube_search_failed',
      stage: diagnostic.stage,
      reason: failureKind(error, diagnostic),
      upstream: diagnostic.upstream,
    });
    throw error;
  }
}

function endpoint(input: RequestInfo | URL): Endpoint | undefined {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.pathname === '/sw.js_data') return 'session';
  if (url.pathname === '/youtubei/v1/config') return 'config';
  if (url.pathname === '/youtubei/v1/search') return 'search';
}

const youtubeFetch: typeof fetch = async (input, init) => {
  const diagnostic = diagnostics.getStore();
  const key = diagnostic && endpoint(input);
  const started = Date.now();
  const signal = AbortSignal.timeout(10000);
  try {
    const response = await fetch(input, { ...init, signal });
    if (diagnostic && key) {
      const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      diagnostic.upstream[key] = {
        status: response.status, elapsedMs: Date.now() - started,
        format: mime === 'application/json' ? 'json' : mime === 'text/html' ? 'html' : 'other',
      };
    }
    return response;
  } catch (error) {
    if (diagnostic && key) {
      const name = error instanceof Error ? error.name : '';
      diagnostic.upstream[key] = {
        elapsedMs: Date.now() - started,
        failure: signal.aborted || name === 'TimeoutError' ? 'timeout' : name === 'AbortError' ? 'aborted' : 'fetch',
      };
    }
    throw error;
  }
};

// Each loader reuses its own session, including during initialization.
function createYouTubeClientLoader() {
  let client: Promise<import('youtubei.js').Innertube> | undefined;
  return () => {
    const diagnostic = diagnostics.getStore();
    if (diagnostic) diagnostic.stage = client ? 'session' : 'client_import';
    return client ??= import('youtubei.js').then(({ Innertube }) => {
      if (diagnostic) diagnostic.stage = 'session';
      return Innertube.create({
        lang: 'it', location: 'IT', retrieve_player: false, enable_session_cache: false,
        fetch: youtubeFetch,
      });
    }).catch(error => { client = undefined; throw error; });
  };
}

const getRelatedClient = createYouTubeClientLoader();

export async function watchNext(videoId: string) {
  const youtube = await getRelatedClient();
  const info = await youtube.getInfo(videoId);
  return info.watch_next_feed ?? [];
}

export function createYouTubeProvider() {
  const getSearchClient = createYouTubeClientLoader();
  return async (query: string, filters: SearchFilters): Promise<unknown> => {
    const diagnostic = diagnostics.getStore();
    const youtube = await getSearchClient();
    if (diagnostic) diagnostic.stage = 'search';
    const feed = await youtube.search(filters.musicOnly ? `${query} music` : query, youtubeOptions(filters));
    if (diagnostic) diagnostic.stage = 'mapping';
    const { YTNodes } = await import('youtubei.js');
    return { items: feed.videos.map(video => {
      // Narrow the heterogeneous feed: playlists and new unsupported cards are skipped.
      if (!video.is(YTNodes.Video)) return null;
      return { id: { videoId: video.id }, snippet: { title: video.title.toString(), channelTitle: video.author.name } };
    }) };
  };
}
