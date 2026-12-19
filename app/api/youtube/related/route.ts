import { body, json } from '../../../../lib/http.ts';
import { publicSameOrigin } from '../../../../lib/public-request.ts';
import { RelatedVideos } from '../../../../lib/youtube-related.ts';

export const runtime = 'nodejs';
const related = new RelatedVideos();

export async function POST(request: Request) {
  if (!publicSameOrigin(request)) return json({ ids: [] }, 403);
  const data = await body(request).catch(() => null);
  const videoId = data?.videoId;
  if (typeof videoId !== 'string' || !/^[\w-]{11}$/.test(videoId)) return json({ ids: [] }, 400);
  try {
    return json({ ids: await related.get(videoId) });
  } catch {
    return json({ ids: [] }, 503);
  }
}
