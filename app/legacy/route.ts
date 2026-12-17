const sample = 'DlhWPVJNAOo';
function videoId(value: string) {
  if (!value) return sample;
  const valid = /^[A-Za-z0-9_-]{11}$/;
  if (valid.test(value)) return value;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    if (url.username || url.password || url.port) return '';
    const host = url.hostname.replace(/^www\./, '');
    const [, kind, part] = url.pathname.split('/');
    const id = host === 'youtu.be' ? kind :
      /^(?:(?:m\.|music\.)?youtube\.com|youtube-nocookie\.com)$/.test(host)
        ? kind === 'watch' ? url.searchParams.get('v') :
          ['shorts', 'embed', 'live'].includes(kind) ? part : '' : '';
    return id && valid.test(id) ? id : '';
  } catch { return ''; }
}

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.has('v') ? videoId((params.get('v') || '').trim()) : null;
  const player = id ? `
    <div class="screen"><iframe title="Video YouTube" allowfullscreen allow="autoplay; encrypted-media; fullscreen"
      src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&amp;controls=1"></iframe></div>
    <p>Se il video è fermo, seleziona ▶ nel player e premi OK.</p>
    <a href="/legacy">Cambia video</a> <a href="https://www.youtube.com/watch?v=${id}">Apri su YouTube</a>` : `
    <h1>La tua musica sulla TV</h1>
    <form method="get" action="/legacy">
      <label for="v">Link o ID del video YouTube</label><br>
      <input id="v" name="v" type="text" maxlength="2048" placeholder="youtu.be/…">
      <button type="submit">Riproduci</button>
    </form>
    ${id === '' ? '<p role="alert">Link non valido. Inserisci un video YouTube.</p>' : ''}
    <p>Vuoi ascoltare un esempio?</p><a href="/legacy?v=${sample}">▶ Prova</a>`;
  return new Response(`<!doctype html><html lang="it"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Baronize · TV</title><style>
  body{margin:3% 6%;background:#090d1b;color:#eff4ff;font:24px Arial,sans-serif}
  strong{color:#5bfbd0;letter-spacing:4px}h1{font-size:42px}
  input,button,a{display:inline-block;font:inherit;padding:15px;margin:12px 8px 8px 0;border:2px solid #5bfbd0;border-radius:8px}
  input{width:55%;background:#131e33;color:white}button,a{background:#5bfbd0;color:#081327;text-decoration:none}
  :focus{outline:5px solid #ffc96a}p{margin:14px 0}.screen{margin-top:12px;height:60vh;background:black}
  iframe{width:100%;height:100%;border:0}
  </style></head><body><strong>BARONIZE / TV</strong>${player}</body></html>`, {
    headers: {'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
      'Referrer-Policy':'origin','X-Content-Type-Options':'nosniff'}
  });
}
