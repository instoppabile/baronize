import { PAGE_SIZE } from '../../../../lib/youtube-history.ts';

export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.get('ids')?.split(',') ?? [];
  if (!ids.length || ids.length > PAGE_SIZE || ids.some(id => !/^[\w-]{11}$/.test(id))) {
    return Response.json({ error: 'Codici video non validi.' }, { status: 400 });
  }

  const entries = await Promise.all([...new Set(ids)].map(async id => {
    const url = new URL('https://www.youtube.com/oembed');
    url.searchParams.set('url', 'https://www.youtube.com/watch?v=' + id);
    url.searchParams.set('format', 'json');
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(4000),
        next: { revalidate: 86400 },
      });
      if (!response.ok) return [];
      const { title } = await response.json();
      return typeof title === 'string' && title.trim() ? [[id, title.trim().slice(0, 300)]] : [];
    } catch {
      return [];
    }
  }));
  return Response.json({ titles: Object.fromEntries(entries.flat()) });
}
