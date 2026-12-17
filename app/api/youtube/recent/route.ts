import { body, json } from '../../../../lib/http.ts';
import { publicSameOrigin } from '../../../../lib/public-request.ts';
import { sharedEmbedHistory } from '../../../../lib/shared-embed-history.ts';
import { youtubeSource } from '../../../../lib/youtube.ts';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const result = await sharedEmbedHistory(request);
    return json(await result.json(), result.status);
  } catch { return json({ error: 'Embed recenti non disponibili' }, 503); }
}
export async function POST(request: Request) {
  if (!publicSameOrigin(request)) return json({ error: 'Richiesta non consentita' }, 403);
  let link: string;
  try {
    const data = await body(request);
    if (typeof data.link !== 'string' || data.link.length > 2048) return json({ error: 'Link YouTube non valido' }, 400);
    const source = youtubeSource(data.link);
    if (!source) throw Error();
    link = source.watchUrl;
  } catch { return json({ error: 'Link YouTube non valido' }, 400); }
  try {
    const result = await sharedEmbedHistory(new Request(request.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link }) }));
    return json(await result.json(), result.status);
  } catch { return json({ error: 'Archivio temporaneamente non disponibile' }, 503); }
}
