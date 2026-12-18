import { EmbedHistory } from './youtube-history.ts';

// Every Worker addresses the same named object. Storage transactions serialize
// concurrent additions and keep the bounded JSON array durable across restarts.
export class EmbedHistoryObject {
  constructor(ctx) { this.storage = ctx.storage; }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET') {
      const history = new EmbedHistory(await this.storage.get('entries') ?? []);
      return Response.json(history.page(Number(url.searchParams.get('page') ?? 1), Number(url.searchParams.get('pageSize'))));
    }
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const { link } = await request.json();
    const entry = await this.storage.transaction(async txn => {
      const history = new EmbedHistory(await txn.get('entries') ?? []);
      const added = history.add(link);
      await txn.put('entries', history.snapshot());
      return added;
    });
    return Response.json(entry, { status: 201 });
  }
}
