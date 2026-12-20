import { youtubeSource } from './youtube.ts';
export type EmbedEntry = { link: string; addedAt: string };
export const PAGE_SIZE = 20;
export class EmbedHistory {
  private entries: EmbedEntry[] = [];
  constructor(entries: EmbedEntry[] = []) { this.entries = entries.slice(0, 100).map(entry => ({ link: entry.link, addedAt: entry.addedAt })); }
  snapshot(): EmbedEntry[] { return this.entries.map(entry => ({ ...entry })); }
  add(raw: string, now = new Date()): EmbedEntry {
    const source = youtubeSource(raw);
    if (!source) throw Error('Link YouTube non valido');
    const entry = { link: source.watchUrl, addedAt: now.toISOString() };
    this.entries = [entry, ...this.entries.filter(item => item.link !== entry.link)].slice(0, 100);
    return { ...entry };
  }
  randomPlaylist(exclude: string | null = null, random = Math.random): string | null {
    const sources = this.entries.flatMap(({link}) => {
      const source = youtubeSource(link);
      if (!source) return [];
      // Start a Mix from a single video without changing the saved link.
      const playlist = source.playlistId ? source : youtubeSource('https://youtu.be/' + source.videoId);
      return playlist ? [playlist] : [];
    });
    if (!sources.length) return null;
    const others = sources.filter(source => source.playlistId !== exclude);
    const choices = others.length ? others : sources;
    return choices[Math.floor(random() * choices.length)].watchUrl;
  }
  read(params: URLSearchParams) {
    if (params.get('random') === 'playlist') {
      return { link: this.randomPlaylist(params.get('exclude')) };
    }
    return this.page(Number(params.get('page') ?? 1), Number(params.get('pageSize')));
  }
  page(requested = 1, requestedSize = PAGE_SIZE) {
    const size = Number.isSafeInteger(requestedSize) && requestedSize > 0
      ? Math.min(requestedSize, PAGE_SIZE)
      : PAGE_SIZE;
    const total = this.entries.length, pages = Math.max(1, Math.ceil(total / size));
    const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requested) ? requested : 1));
    return { items: this.entries.slice((page - 1) * size, page * size).map(item => ({ ...item })), page, pages, total };
  }
}
declare global { var baronizeEmbeds: EmbedHistory | undefined; }
export function embedHistory() { return globalThis.baronizeEmbeds ??= new EmbedHistory(); }
