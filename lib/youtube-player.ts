import { PAGE_SIZE } from './youtube-history.ts';
import { videoSearchOrigin } from './youtube-search-common.ts';
import { radioFallback } from './youtube.ts';

export type YTPlayer = {
  destroy(): void;
  getVideoData?(): {title?: string; video_id?: string};
  loadPlaylist(ids: string[], index: number, startSeconds?: number): void;
  getDuration(): number;
  getCurrentTime(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  pauseVideo(): void;
  playVideo(): void;
  getPlaylist(): string[];
  getPlaylistIndex(): number;
  getPlayerState(): number;
  getVolume?(): number;
  isMuted?(): boolean;
  playVideoAt(index: number): void;
  nextVideo(): void;
  previousVideo(): void;
};
export type YTEvent = { target: YTPlayer; data: number };

// loadPlaylist would interrupt a playing (or paused) original. Expose the queue
// to both sets of controls now, then hand it to YouTube on the first advance.
function queuedPlayer(target: YTPlayer, ids: string[], start: (index: number) => void): YTPlayer {
  return new Proxy(target, {
    get(player, key) {
      if (key === 'getPlaylist') return () => ids;
      if (key === 'getPlaylistIndex') return () => 0;
      if (key === 'playVideoAt') return (index: number) => {
        if (Number.isInteger(index) && index >= 0 && index < ids.length) start(index);
      };
      if (key === 'nextVideo') return () => start(1);
      if (key === 'previousVideo') return () => player.seekTo(0, true);
      const value = Reflect.get(player, key);
      return typeof value === 'function' ? value.bind(player) : value;
    },
  });
}

// Keep the queue order in the player. Metadata responses can omit or reorder videos.
export async function fetchPlaylistTitles(
  ids: string[], key: string | undefined, signal: AbortSignal,
  onTitles: (titles: Map<string, string>) => void, send = fetch,
) {
  if (key === '') return;
  const unique = [...new Set(ids.filter(id => /^[\w-]{11}$/.test(id)))];
  const size = key ? 50 : PAGE_SIZE;
  for (let offset = 0; offset < unique.length && !signal.aborted; offset += size) {
    const batch = unique.slice(offset, offset + size);
    const url = key
      ? videoSearchOrigin + '/youtube/v3/videos?part=snippet&fields=items(id,snippet(title))&id=' + batch.join(',')
      : '/api/youtube/titles?ids=' + batch.join(',');
    const titles = new Map<string, string>();
    const add = (id: string, value: unknown) => {
      if (batch.includes(id) && typeof value === 'string' && value.trim()) titles.set(id, value.trim().slice(0, 400));
    };
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, 10000);
    try {
      const response = await send(url, {
        signal: controller.signal, credentials: 'omit', redirect: 'error',
        ...(key ? { headers: { 'X-Goog-Api-Key': key }, referrerPolicy: 'strict-origin' as const } : {}),
      });
      if (!response.ok) continue;
      const data = await response.json();
      if (key) {
        if (Array.isArray(data?.items)) for (const item of data.items) add(item?.id, item?.snippet?.title);
      } else {
        for (const id of batch) add(id, data?.titles?.[id]);
      }
    } catch { /* Missing titles never prevent choosing a track. */ }
    finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
    if (!controller.signal.aborted && titles.size) onTitles(titles);
  }
}

async function lookupRelated(videoId: string, signal: AbortSignal): Promise<string[]> {
  const response = await fetch('/api/youtube/related', {
    method: 'POST', credentials: 'omit', signal,
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ videoId }),
  });
  if (!response.ok) return [];
  const data = await response.json();
  return Array.isArray(data?.ids) ? data.ids : [];
}

export function radioQueue(target: YTPlayer, videoId: string, update: (player: YTPlayer) => void,
  single: () => void, lookup = lookupRelated) {
  let phase: 'initial' | 'pending' | 'queued' | 'loading' | 'done' = 'initial';
  let probe: ReturnType<typeof setTimeout> | undefined;
  let failed = false, started = false;
  let request: AbortController | undefined;
  const hasMix = () => (target.getPlaylist?.() || []).length > 1;
  function finish() {
    clearTimeout(probe);
    request?.abort();
    phase = 'done';
  }
  function fallback() {
    finish();
    single();
  }
  function start(ids: string[], index: number) {
    if (phase !== 'queued' && phase !== 'pending') return;
    phase = 'loading';
    update(target);
    probe = setTimeout(() => {
      const state = target.getPlayerState();
      if (state === -1 || state === 3) fallback();
    }, radioFallback.startMs);
    try { target.loadPlaylist(ids, index); } catch { fallback(); }
  }
  async function resolve() {
    if (phase !== 'initial') return;
    clearTimeout(probe);
    if (hasMix()) { finish(); update(target); return; }
    phase = 'pending';
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(() => controller.abort(), radioFallback.requestMs);
    const suggestions = await lookup(videoId, controller.signal).catch(() => []);
    clearTimeout(timeout);
    if (phase !== 'pending' || request !== controller) return;
    const state = failed ? -1 : target.getPlayerState();
    const current = target.getVideoData?.()?.video_id;
    if (hasMix() || (current && current !== videoId)) {
      finish();
      update(target);
      return;
    }
    // A failed embed can also report ENDED without playing a single frame.
    const ended = state === 0 && started;
    const active = state === 1 || state === 2 || (state === 3 && started);
    if (!suggestions.length) {
      if (active || ended) { finish(); update(target); }
      else fallback();
      return;
    }
    const ids = [videoId, ...suggestions];
    if (active) {
      phase = 'queued';
      update(queuedPlayer(target, ids, index => start(ids, index)));
    } else start(ids, ended ? 1 : 0);
  }
  function stateChanged(state: number) {
    if (state === 1) { failed = false; started = true; }
    if (phase === 'loading' && (state === 1 || state === 2)) { finish(); return; }
    if (phase === 'done' || phase === 'loading') return;
    if (hasMix()) {
      if (phase === 'initial' && (state === -1 || state === 3)) return;
      finish();
      update(target);
      return;
    }
    if (phase !== 'initial') return;
    if (state === 1 || state === 0) {
      clearTimeout(probe);
      probe = setTimeout(resolve, state === 0 ? 0 : radioFallback.settleMs);
    }
  }
  function ready() {
    if (phase !== 'initial') return;
    clearTimeout(probe);
    probe = setTimeout(() => {
      const state = target.getPlayerState();
      if (state === -1 || state === 3) {
        if (hasMix()) fallback();
        else void resolve();
      }
    }, radioFallback.startMs);
    stateChanged(target.getPlayerState());
  }
  function error() {
    failed = true;
    if (phase === 'pending') return;
    if (phase === 'initial' && !hasMix()) void resolve();
    else fallback();
  }
  function blocked() {
    clearTimeout(probe);
    if (phase === 'pending') {
      request?.abort();
      phase = 'initial';
    }
  }
  // A native Mix can appear after the suggestions, with no new player event.
  function refresh() {
    if (phase !== 'queued' || !hasMix()) return;
    finish();
    update(target);
  }
  const waiting = () => phase === 'initial' || phase === 'pending' || phase === 'loading';
  return { ready, stateChanged, error, finish, blocked, waiting, refresh };
}

type YouTubeAPI = { Player: new (frame: HTMLIFrameElement, options: { events: { onReady(event: YTEvent): void; onStateChange(event: YTEvent): void; onError(event: YTEvent): void; onAutoplayBlocked(): void } }) => YTPlayer };
declare global { interface Window { YT?: YouTubeAPI; onYouTubeIframeAPIReady?: () => void } }
let loading: Promise<YouTubeAPI> | null = null;

export function loadYouTubeAPI(): Promise<YouTubeAPI> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (loading) return loading;
  loading = new Promise<YouTubeAPI>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    const script = document.createElement('script');
    const restore = () => { if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous; };
    const fail = () => { clearTimeout(timer); restore(); script.remove(); loading = null; reject(new Error('API YouTube non disponibile. Riprova.')); };
    const ready = () => { clearTimeout(timer); restore(); try { previous?.(); } catch { /* Do not let another callback block this player. */ } if (window.YT?.Player) resolve(window.YT); else fail(); };
    const timer = setTimeout(fail, 20000);
    window.onYouTubeIframeAPIReady = ready;
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    const nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce;
    if (nonce) script.nonce = nonce;
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}
