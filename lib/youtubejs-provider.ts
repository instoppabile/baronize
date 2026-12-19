import type { SearchFilters } from './youtube-search.ts';

export function youtubeOptions(filters: SearchFilters) {
  return {
    type: 'video' as const,
    prioritize: filters.order === 'viewCount' ? 'popularity' as const : 'relevance' as const,
    duration: ({ any: 'all', short: 'under_three_mins', medium: 'three_to_twenty_mins', long: 'over_twenty_mins' } as const)[filters.duration],
    ...(filters.order === 'date' ? { upload_date: 'month' as const } : {}),
  };
}

let client: Promise<import('youtubei.js').Innertube> | undefined;
function youtubeClient() {
  return client ??= import('youtubei.js').then(({ Innertube }) => Innertube.create({
    lang: 'it', location: 'IT', retrieve_player: false, enable_session_cache: false,
    fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(10000) }),
  })).catch(error => { client = undefined; throw error; });
}

export async function watchNext(videoId: string) {
  const youtube = await youtubeClient();
  const info = await youtube.getInfo(videoId);
  return info.watch_next_feed ?? [];
}

export function createYouTubeProvider() {
  return async (query: string, filters: SearchFilters): Promise<unknown> => {
    const youtube = await youtubeClient();
    const feed = await youtube.search(filters.musicOnly ? `${query} music` : query, youtubeOptions(filters));
    const { YTNodes } = await import('youtubei.js');
    return { items: feed.videos.map(video => {
      // Narrow the heterogeneous feed: playlists and new unsupported cards are skipped.
      if (!video.is(YTNodes.Video)) return null;
      return { id: { videoId: video.id }, snippet: { title: video.title.toString(), channelTitle: video.author.name } };
    }) };
  };
}
