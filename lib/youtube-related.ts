import { watchNext } from './youtubejs-provider.ts';

type Card = { type: string; video_id?: unknown; content_type?: unknown; content_id?: unknown };
type Provider = (id: string) => Promise<readonly Card[]>;

export function relatedIds(original: string, cards: readonly Card[]) {
  const ids = new Set<string>();
  for (const card of cards) {
    const id = card.type === 'CompactVideo' || card.type === 'Video' ? card.video_id :
      card.type === 'LockupView' && card.content_type === 'VIDEO' ? card.content_id : null;
    if (typeof id === 'string' && /^[\w-]{11}$/.test(id) && id !== original) ids.add(id);
    if (ids.size === 20) break;
  }
  return [...ids];
}

// Keep automatic lookups separate from the user's manual search quota.
export class RelatedVideos {
  private provider: Provider;
  private cache = new Map<string, { ids: string[]; expires: number }>();
  private pending = new Map<string, Promise<string[]>>();
  private minute = Date.now();
  private calls = 0;

  constructor(provider: Provider = watchNext) { this.provider = provider; }

  async get(id: string): Promise<string[]> {
    if (!/^[\w-]{11}$/.test(id)) throw Error('Invalid video ID');
    const now = Date.now();
    const cached = this.cache.get(id);
    if (cached && cached.expires > now) return cached.ids;
    const pending = this.pending.get(id);
    if (pending) return pending;
    if (now - this.minute >= 60000) { this.minute = now; this.calls = 0; }
    if (this.calls >= 12 || this.pending.size >= 3) return [];
    this.calls++;
    const task = this.provider(id).then(cards => {
      const ids = relatedIds(id, cards);
      this.cache.delete(id);
      if (this.cache.size >= 100) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(id, { ids, expires: Date.now() + (ids.length ? 600000 : 60000) });
      return ids;
    });
    this.pending.set(id, task);
    try { return await task; } finally { this.pending.delete(id); }
  }
}
