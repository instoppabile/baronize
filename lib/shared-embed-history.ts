import { getCloudflareContext } from '@opennextjs/cloudflare';
import { embedHistory } from './youtube-history.ts';

type HistoryBinding = { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };

export async function sharedEmbedHistory(request: Request): Promise<Response> {
  let env: Record<string, unknown> | undefined;
  try { env = (await getCloudflareContext({ async: true })).env as unknown as Record<string, unknown>; }
  catch { /* Plain next dev / Node hosting uses the existing process-local history. */ }
  if (env) {
    const binding = env.EMBED_HISTORY as HistoryBinding | undefined;
    if (!binding) throw Error('Binding EMBED_HISTORY mancante');
    return binding.get(binding.idFromName('community')).fetch(request);
  }
  if (request.method === 'GET') {
    const { searchParams } = new URL(request.url);
    return Response.json(embedHistory().page(Number(searchParams.get('page') ?? 1), Number(searchParams.get('pageSize'))));
  }
  const { link } = await request.json();
  return Response.json(embedHistory().add(link), { status: 201 });
}
