export type YTPlayer = {
  destroy(): void;
  getVideoData?(): {title?: string};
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
  nextVideo(): void;
  previousVideo(): void;
};
export type YTEvent = { target: YTPlayer; data: number };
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
