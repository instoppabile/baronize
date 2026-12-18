import { body, json, text } from '../../../../lib/http.ts';
import { publicSameOrigin } from '../../../../lib/public-request.ts';
import { SearchError, YouTubeSearch } from '../../../../lib/youtube-search.ts';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
declare global { var baronizeSearch: YouTubeSearch | undefined; }
export async function POST(request: Request) {
  if (!publicSameOrigin(request)) return json({ error: 'Richiesta non consentita' }, 403);
  try {
    const data = await body(request);
    if (!text(data.query, 120)) return json({ error: 'Inserisci un titolo o un artista.' }, 400);
    const limit = process.env.YOUTUBE_SEARCH_DAILY_LIMIT;
    const search = globalThis.baronizeSearch ??= new YouTubeSearch(limit === undefined ? undefined : Number(limit));
    return json({ results: await search.search(data.query, data.filters) });
  } catch (error) {
    return error instanceof SearchError ? json({ error: error.message }, error.status) : json({ error: 'Richiesta non valida.' }, 400);
  }
}
