export type YouTubeSource = { videoId: string; playlistId: string | null; watchUrl: string; experimentalRadio: boolean };

// Also embedded in the ES5 TV player. History links already contain list=RD…
// and therefore don't necessarily set experimentalRadio.
export const radioFallback = { prefix: 'RD', settleMs: 2500, startMs: 8000, requestMs: 6000 };

export function isRadio(source: YouTubeSource) {
  return !!source.playlistId?.startsWith(radioFallback.prefix) &&
    new URL(source.watchUrl).searchParams.get('start_radio') === '1';
}

export function youtubeSource(raw: string): YouTubeSource | null {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    const host = url.hostname.replace(/^(www\.|m\.)/, '');
    if (!['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host)) return null;
    const videoId = host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
    if (!videoId || !/^[\w-]{11}$/.test(videoId)) return null;
    const suppliedList = url.searchParams.get('list');
    if (suppliedList && !/^[\w-]{2,150}$/.test(suppliedList)) return null;
    if (!url.searchParams.has('start_radio')) url.searchParams.set('start_radio', '1');
    const radio = url.searchParams.get('start_radio') === '1';
    // RD + video ID is a best-effort Mix URL convention, not a documented API.
    const playlistId = suppliedList || (radio ? `RD${videoId}` : null);
    const watch = new URL('https://www.youtube.com/watch');
    watch.searchParams.set('v', videoId);
    if (playlistId) watch.searchParams.set('list', playlistId);
    watch.searchParams.set('start_radio', url.searchParams.get('start_radio')!);
    return { videoId, playlistId, watchUrl: watch.href, experimentalRadio: !suppliedList && radio };
  } catch { return null; }
}

export function youtubeEmbed(source: YouTubeSource, origin: string, single = false) {
  const url = new URL(`https://www.youtube-nocookie.com/embed/${source.videoId}`);
  url.searchParams.set('autoplay', '1'); url.searchParams.set('playsinline', '1');
  url.searchParams.set('enablejsapi', '1'); url.searchParams.set('origin', origin);
  if (!single) {
    url.searchParams.set('start_radio', new URL(source.watchUrl).searchParams.get('start_radio')!);
    if (source.playlistId) { url.searchParams.set('list', source.playlistId); url.searchParams.set('listType', 'playlist'); }
  }
  return url.href;
}

export type PlaylistPlayer = { getPlaylist(): string[]; getPlaylistIndex(): number; nextVideo(): void };
export function continuePlaylist(player: PlaylistPlayer) {
  const items = player.getPlaylist() || []; const index = player.getPlaylistIndex();
  // Avoid wrapping or reloading the same video when no next item is available.
  if (index >= 0 && index + 1 < items.length) { player.nextVideo(); return true; }
  return false;
}
