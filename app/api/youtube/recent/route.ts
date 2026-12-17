import { body, json } from '../../../../lib/http.ts';
import { publicSameOrigin } from '../../../../lib/public-request.ts';
import { embedHistory } from '../../../../lib/youtube-history.ts';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  return json(embedHistory().page(Number(new URL(request.url).searchParams.get('page') ?? 1)));
}
export async function POST(request: Request) {
  if (!publicSameOrigin(request)) return json({ error: 'Richiesta non consentita' }, 403);
  try {
    const data = await body(request);
    if (typeof data.link !== 'string' || data.link.length > 2048) return json({ error: 'Link YouTube non valido' }, 400);
    return json(embedHistory().add(data.link), 201);
  } catch { return json({ error: 'Link YouTube non valido' }, 400); }
}
