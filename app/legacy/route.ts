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
  const mode = params.get('mode');
  const test = mode === 'test';
  if (id && !test && mode !== 'standard' && mode !== 'privacy') {
    return new Response(null, {status: 303, headers: {
      Location: 'https://www.youtube.com/watch?v=' + id,
      'Cache-Control': 'private, no-store', 'Referrer-Policy': 'origin'
    }});
  }
  const host = test || mode === 'standard' ? 'www.youtube.com' : 'www.youtube-nocookie.com';
  const nonce = request.headers.get('x-nonce') || '';
  const diagnostic = test && /^[A-Za-z0-9+/]{22}==$/.test(nonce) ? `
    <script nonce="${nonce}">
    (function(){
      var label=document.getElementById('status'), stage='API', player;
      function show(message){label.textContent=message;}
      function stop(message){stage='done'; show(message);}
      show('T1 · Caricamento API YouTube…');
      window.onYouTubeIframeAPIReady=function(){
        stage='player';
        show('T2 · API caricata, attendo il player…');
        try {
          player=new YT.Player('video',{events:{
            onReady:function(){if(stage==='player')stop('T3 · Player pronto. Seleziona Play e premi OK.');},
            onError:function(e){stop('Errore YouTube '+e.data);},
            onStateChange:function(e){
              if(e.data===1)stop('T4 · YouTube segnala la riproduzione.');
              if(e.data===3)stop('T5 · Video in caricamento.');
              if(e.data===2)stop('T6 · In pausa.');
            }
          }});
        } catch(e){stop('T7 · Inizializzazione fallita.');}
      };
      var api=document.createElement('script');
      api.onerror=function(){stop('T8 · Script YouTube non caricato.');};
      api.src='https://www.youtube.com/iframe_api';
      document.head.appendChild(api);
      setTimeout(function(){
        if(stage==='API')show('T1 · API senza risposta dopo 15 secondi.');
        if(stage==='player')show('T2 · Player senza risposta dopo 15 secondi.');
      },15000);
    })();
    </script>` : '';
  const player = id ? `
    <div class="screen"><iframe id="video" width="640" height="360" referrerpolicy="strict-origin-when-cross-origin" title="Video YouTube" allowfullscreen allow="autoplay; encrypted-media; fullscreen"
      src="https://${host}/embed/${id}?autoplay=0&amp;controls=1&amp;playsinline=1${test ? "&amp;enablejsapi=1&amp;origin=" + encodeURIComponent(new URL(request.url).origin) : ""}"></iframe></div>
    <p id="status">${test ? 'T0 · Test non avviato.' : 'Seleziona Play nel video e premi OK.'}</p>${diagnostic}
    <a href="https://www.youtube.com/watch?v=${id}">Apri su YouTube</a>
    <a href="/legacy?v=${id}&amp;mode=${mode === 'standard' ? 'privacy' : 'standard'}">Cambia player</a>
    ${test ? '' : '<a href="/legacy?mode=test&amp;v=' + id + '">Diagnosi</a>'}
    <a href="/legacy">Cambia video</a>` : `
    <h1>La tua musica sulla TV</h1>
    <form method="get" action="/legacy">
      <label for="v">Link o ID del video YouTube</label><br>
      <input id="v" name="v" type="text" maxlength="2048" placeholder="youtu.be/…">
      <button type="submit">Riproduci su YouTube</button>
      <p>Per tornare a Baronize premi Indietro sul telecomando.</p>
      <a href="https://www.youtube.com/watch?v=${sample}">▶ Prova su YouTube</a>
      <p>Per restare su Baronize, prova uno dei due player. Lascia il campo vuoto per il video di esempio.</p>
      <button type="submit" name="mode" value="standard">Player standard</button>
      <button type="submit" name="mode" value="privacy">Player privacy</button>
      <button type="submit" name="mode" value="test">Diagnosi video</button>
    </form>
    <a href="/legacy?mode=test&amp;v=M7lc1UVf-VE">Test con altro video</a>
    ${id === '' ? '<p role="alert">Link non valido. Inserisci un video YouTube.</p>' : ''}
`;
  return new Response(`<!doctype html><html lang="it"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Baronize · TV</title><style>
  body{margin:3% 6%;background:#090d1b;color:#eff4ff;font:24px Arial,sans-serif}
  strong{color:#5bfbd0;letter-spacing:4px}h1{font-size:42px}
  input,button,a{display:inline-block;font:inherit;padding:15px;margin:12px 8px 8px 0;border:2px solid #5bfbd0;border-radius:8px}
  input{width:55%;background:#131e33;color:white}button,a{background:#5bfbd0;color:#081327;text-decoration:none}
  :focus{outline:5px solid #ffc96a}p{margin:14px 0}.screen{margin-top:12px;height:360px;height:53vh;background:#203044}
  iframe{width:100%;height:100%;border:0}
  </style></head><body><strong>BARONIZE / TV 4</strong>${player}</body></html>`, {
    headers: {'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
      'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff'}
  });
}
