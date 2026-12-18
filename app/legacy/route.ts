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

// Static curves keep the TV idle while the player is paused.
const wave = Array.from({length: 35}, (_, i) => {
  const t = i / 34;
  const y = Math.round(124 * t);
  return `<path opacity="${(0.25 + 0.65 * t).toFixed(2)}" d="M2 112 C125 ${112-y} 138 ${238-y} 238 113 S${350+y} ${-80+2*y} 443 108 S535 ${168-y} 598 110"/>`;
}).join('');

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.has('v') ? videoId((params.get('v') || '').trim()) : null;
  const value = (params.get('v') || '').trim();
  const options = new URLSearchParams(value.split('#')[0].split('?')[1] || '');
  const radio = (options.get('start_radio') ?? params.get('start_radio')) !== '0';
  const supplied = options.get('list') || params.get('list') || '';
  const list = id && params.get('single') !== '1' ?
    (/^[\w-]{2,150}$/.test(supplied) ? supplied : radio ? 'RD'+id : '') : '';
  const nonce = request.headers.get('x-nonce') || '';
  const src = id ? 'https://www.youtube-nocookie.com/embed/' + id +
    '?autoplay=1&amp;controls=1&amp;playsinline=1&amp;enablejsapi=1&amp;origin=' +
    encodeURIComponent(new URL(request.url).origin) +
    (list ? '&amp;list='+list+'&amp;listType=playlist&amp;start_radio='+(radio?'1':'0') : '') : '';
  return new Response(`<!doctype html><html lang="it"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Baronize · TV</title><style>
  *{box-sizing:border-box}
  body{margin:0 auto;width:90%;max-width:1700px;background:#0d0e10;color:#f3f2ee;font:19px/1.4 'DM Sans',Arial,sans-serif}
  [hidden]{display:none!important}
  header,footer,.row,.steps{display:flex;align-items:center;justify-content:space-between}
  header{height:88px;border-bottom:1px solid #303135}
  a{text-decoration:none;color:inherit}
  .brand,h1,h2,h3{font-family:'Space Grotesk',Arial,sans-serif;letter-spacing:-1px;margin:0}
  .brand{font-weight:bold;font-size:30px;letter-spacing:-1.6px}
  .brand b{display:inline-block;background:#d5fb75;color:#12150e;text-align:center;width:40px;line-height:40px;border-radius:11px;margin-right:10px}
  sup{font-size:13px;margin-left:4px;vertical-align:top}
  .tag,.label,footer{font:bold 13px/1.4 Arial,sans-serif;letter-spacing:2px;color:#acaeb4}
  .label,.end{color:#d5fb75}
  .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#d5fb75;margin-right:9px}
  .hero{position:relative;padding:38px 0}
  .hero svg{position:absolute;width:48%;height:100%;right:0;top:0}
  h1{font-size:54px;font-size:4.7vw;line-height:1.04;font-weight:500;letter-spacing:-.05em;margin-top:16px}
  h1 em{color:#999aa2;font-style:normal}
  h2{font-size:29px;font-weight:600;margin:6px 0 16px}
  h3{font-size:23px;margin-top:14px}
  p{color:#b0b1b8;margin:8px 0 0}
  form,.steps article,#watch{border:1px solid #333438;border-radius:18px;background:#17181b;padding:24px}
  form{display:inline-block;vertical-align:top;width:49%;margin-bottom:20px}
  #search{float:right}#extra{display:inline}
  #results{clear:both}
  form h2{font-size:23px;margin:0 0 15px}
  form svg{width:24px;height:24px;vertical-align:middle;margin-right:12px;stroke:#d5fb75;fill:none;stroke-width:1.8}
  input,button,#close{font:inherit;border:1px solid #424349;border-radius:11px;padding:14px 18px;color:inherit}
  input{background:#0d0e10;flex:1;min-width:0;width:58%;margin-right:12px}
  input::placeholder{color:#a7a8ae}
  button,#close{cursor:pointer;background:#232428;font-weight:bold}
  form button,#play{background:#d5fb75;border-color:#d5fb75;color:#13160d}
  button:disabled{opacity:.42;cursor:default}
  :focus{outline:4px solid #d5fb75;outline-offset:4px}
  button:hover:not(:disabled),#close:hover{background:#ecffbc;color:#111}
  #watch{background:#090a0b;text-align:center;margin:15px 0;padding:12px}
  #watch:not([hidden])+.hero{display:none}
  #play{font-size:28px;padding:8px 42px;border-radius:40px}
  #play:before,.card span:before{content:"";display:inline-block;border:solid transparent;border-width:.34em 0 .34em .55em;border-left-color:currentColor;margin-right:.45em}
  #queue button,#close{font-size:18px;padding:10px 16px;margin:5px}
  #queue #full{color:#d5fb75;border-color:#84994d;vertical-align:middle}
  #queue #full:hover,#queue #full:focus{background:#d5fb75;color:#111}
  #full svg{vertical-align:middle;margin-right:8px}
  #slot:fullscreen{width:100%;height:100%;background:black}
  #slot:-webkit-full-screen{width:100%;height:100%;background:black}
  #slot.expanded{position:fixed;top:0;left:0;right:0;bottom:0;background:black;z-index:1000}
  #slot.expanded iframe{width:100%;height:100%;min-height:0;margin:0}
  #slot.windowed iframe{height:calc(100% - 60px)}
  #leave{font-size:18px;margin:6px;padding:8px 18px}
  #queueLabel{color:#d5fb75;display:inline-block;margin:4px 12px}
  #close{display:inline-block;padding:8px 22px}
  #status:empty{display:none}
  iframe{display:block;width:100%;height:420px;height:62vh;border:0;margin:10px 0}
  .guide{margin:24px 0 44px}
  .steps{align-items:stretch}
  .steps article{width:32.3%;background:linear-gradient(135deg,#20231b,#141615 75%)}
  .steps p{font-size:18px}
  .steps b{font:16px monospace;color:#d5fb75}
  .archive{border-top:1px solid #333438;padding-top:34px}
  .archive p{margin:0 0 15px}
  #results:not(:empty){padding:12px 0 25px}
  #recent,#results{margin:0 -.8%}
  .card{width:23.4%;margin:.8%;vertical-align:top;text-align:left;background:#191a1d;border:1px solid #393a3e;padding:12px;overflow:hidden}
  .card img{width:100%;display:block;margin-bottom:12px;border-radius:6px}
  .card span,.card small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  small{color:#b7b9bf;margin-top:5px;font-weight:400}
  .card:focus,.card:hover:not(:disabled){border-color:#d5fb75;background:#252b1c;color:white}
  nav{text-align:center;margin:24px 0}nav button{margin:6px}#page{margin:0 10px}
  footer{border-top:1px solid #303135;margin:40px 0 0;padding:30px 0 42px}
  footer b{font-size:22px;letter-spacing:-1px;color:#f3f2ee}
  footer span{letter-spacing:0;font:18px Arial,sans-serif}
  @media(min-width:1600px){body{font-size:23px}.steps p{font-size:22px}.label,.tag{font-size:16px}h1{font-size:80px}h2{font-size:35px}h3,form h2{font-size:28px}}
  @media(max-width:1050px){form{width:100%;padding:17px}#search{float:none}.card{width:48.4%}.steps{display:block}.steps article{width:100%;margin-bottom:10px}footer span{display:none}}
  @media(max-width:700px){.hero svg,.motto,.end{display:none}header{height:72px}.brand{font-size:23px}.tag,.label{font-size:11px}h1{font-size:9vw}.hero{padding:26px 0}body{font-size:16px}h2{font-size:24px}.row button,input{padding:13px 10px}.card{padding:7px}.card small{font-size:12px}iframe{height:40vh;min-height:200px}}
  </style></head><body>
  <header><a class="brand" href="/legacy"><b>b.</b>baronize<sup>®</sup></a>
    <span class="tag motto">SOUND. VISION. YOU.</span><span class="tag"><i class="dot"></i>TV LEGACY</span></header>
  <section id="watch" ${id?'':'hidden'}>
    <button id="play" hidden>Play</button>
    <p id="status" role="status">Se il video è fermo, premi OK nel riquadro.</p>
    <div id="slot">${id ? `<iframe id="video" title="Video YouTube" allowfullscreen allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" src="${src}"></iframe>` : ''}</div>
    <div id="queue"><span id="queueLabel" role="status"></span>
      <button id="backTrack" disabled>Precedente</button>
      <button id="forwardTrack" disabled>Successivo</button>
      <button id="single" hidden>Solo questo video</button>
      <button type="button" id="full" hidden><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 7V1H7M13 1H19V7M19 13V19H13M7 19H1V13"/></svg>Schermo intero</button>
      <a href="/legacy" id="close">Chiudi video</a>
    </div>
  </section>
  <section class="hero">
    <div class="label">01 / MUSIC EXPERIENCE</div>
    <h1>La tua musica.<br><em>Un’altra dimensione.</em></h1>
    <svg viewBox="0 0 600 220" aria-hidden="true" fill="none" stroke="#d5fb75">${wave}</svg>
  </section>
  <form id="link" method="get" action="/legacy">
    <h2><label for="v"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 21l-2 2a6 6 0 01-8-8l6-6a6 6 0 018 0M19 11l2-2a6 6 0 018 8l-6 6a6 6 0 01-8 0M11 21l10-10"/></svg>Link YouTube</label></h2>
    <div class="row"><input id="v" name="v" maxlength="2048" placeholder="Link o ID del video">
    <button type="submit">Guarda</button></div>
    <p id="invalid" role="alert" ${id===''?'':'hidden'}>Link non valido. Inserisci un video YouTube.</p>
  </form>
  <div id="extra" hidden>
    <form id="search"><h2><label for="q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg>Cerca su YouTube</label></h2>
      <div class="row"><input id="q" maxlength="120" placeholder="Titolo o artista" required>
      <button id="find" type="submit">Cerca</button></div>
    </form>
    <div id="results" aria-live="polite"></div>
    <section class="guide">
      <div class="label">GUIDA TV</div><h2>Tre gesti. Tutto un altro mood.</h2>
      <div class="steps">
        <article><b>01 / LINK</b><h3>Trova il tuo sound.</h3><p>Incolla un link o cerca un artista. Per la demo, lascia vuoto il link e premi Guarda.</p></article>
        <article><b>02 / PLAY</b><h3>Fai partire la musica.</h3><p>Il Mix parte se disponibile. Se il video resta nero, premi Play o OK sul video.</p></article>
        <article><b>03 / COMMUNITY</b><h3>Scopri cosa ascoltano gli altri.</h3><p>Scegli una copertina qui sotto. Anche i video che apri entrano nella selezione condivisa.</p></article>
      </div>
    </section>
    <section class="archive"><div class="label">02 / LA SELEZIONE DI TUTTI</div>
    <h2>Ultimi video della community<span class="end">.</span></h2>
    <p id="notice" role="status"></p><div id="recent" aria-live="polite"></div>
    <nav><button id="prev">Precedente</button> <span id="page"></span> <button id="next">Successiva</button>
    <button id="refresh">Aggiorna</button></nav></section>
  </div>
  <footer><b>baronize®</b><span>Fatto per ascoltare. Disegnato per perderti.</span><strong class="end">VOLUME UP. WORLD OFF. <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M1 13L13 1M2 1H13V12" stroke="#d5fb75" stroke-width="2" fill="none"/></svg></strong></footer>
  ${/^[A-Za-z0-9+/]{22}==$/.test(nonce) ? `<script nonce="${nonce}">${client}</script>` : ''}
  </body></html>`, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
    'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff'}});
}

// ES5 for the TV browser. The form above also works without client-side JS.
const client = String.raw`
(function(){
  function el(id){return document.getElementById(id);}
  function parse(value){
    var s=value.trim(), a=document.createElement('a'), id='', m;
    if(/^[\w-]{11}$/.test(s))return s;
    a.href=/^https?:\/\//i.test(s)?s:'https://'+s;
    var host=a.hostname.replace(/^www\./,'');
    if(host==='youtu.be')id=a.pathname.split('/')[1];
    else if(/^(?:(?:m\.|music\.)?youtube\.com|youtube-nocookie\.com)$/.test(host)){
      m=a.pathname==='/watch'?a.search.match(/[?&]v=([^&]+)/):a.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/);
      if(m)id=m[1];
    }
    return /^[\w-]{11}$/.test(id)?id:'';
  }
  function request(path,data,done){
    var x=new XMLHttpRequest();
    x.open(data?'POST':'GET','/api/youtube/'+path,true);
    x.timeout=20000;
    x.onerror=x.ontimeout=function(){done('Connessione non disponibile. Riprova.');};
    x.onload=function(){
      var body;
      try{body=JSON.parse(x.responseText);}catch(e){done('Risposta non valida. Riprova.');return;}
      done(x.status>=200&&x.status<300?null:body.error||'Servizio non disponibile.',body);
    };
    if(data)x.setRequestHeader('Content-Type','application/json');
    x.send(data?JSON.stringify(data):null);
  }
  var frame=el('video'), play=el('play'), player, timer, loading=false, current=1, serial=0;
  var selected='', list='', advance, probe, trackIndex=-1;
  function options(id,raw){
    var query=(raw.split('#')[0].split('?')[1]||'');
    var supplied=query.match(/(?:^|&)list=([\w-]{2,150})(?:&|$)/);
    var radio=!/(?:^|&)start_radio=0(?:&|$)/.test(query);
    var key=supplied?supplied[1]:(radio?'RD'+id:'');
    return key?'&list='+key+'&listType=playlist&start_radio='+(radio?'1':'0'):'';
  }
  function queueState(){
    var items=[],i=-1;
    try{items=player.getPlaylist()||[];i=player.getPlaylistIndex();}catch(e){}
    var usable=!!list&&items.length>1&&i>=0&&i<items.length;
    trackIndex=usable?i:-1;
    el('backTrack').disabled=!usable||i===0;
    el('forwardTrack').disabled=!usable||i+1>=items.length;
    var name=list.indexOf('RD')===0?'Mix':'Playlist';
    el('queueLabel').textContent=!list?'Video singolo':usable?
      name+' · '+(i+1)+' / '+items.length:name+' non disponibile · video singolo';
  }
  function currentId(){
    try{
      var id=player.getVideoData().video_id;
      if(/^[\w-]{11}$/.test(id))return id;
    }catch(e){}
    return selected;
  }
  function move(direction){
    clearTimeout(advance);
    if(!player||!list)return;
    try{
      if(direction>0&&!el('forwardTrack').disabled)player.nextVideo();
      if(direction<0&&!el('backTrack').disabled)player.previousVideo();
    }catch(e){hint();}
  }
  el('backTrack').onclick=function(){move(-1);};
  el('forwardTrack').onclick=function(){move(1);};
  el('single').onclick=function(){watch(currentId(),'',true);};
  function hint(){
    el('status').textContent='Premi Play oppure seleziona il video e premi OK.';
    play.hidden=false;
    if(document.activeElement===document.body)play.focus();
  }
  function attach(){
    var target=frame;
    if(!target||!window.YT||!YT.Player||player)return;
    try{
      player=new YT.Player(target,{events:{
        onReady:function(){
          if(frame!==target)return;
          clearTimeout(probe);probe=setTimeout(queueState,2500);
        },
        onAutoplayBlocked:function(){if(frame===target)hint();},
        onStateChange:function(e){
          if(frame!==target)return;
          clearTimeout(advance);
          if(e.data===1){
            queueState();
            clearTimeout(timer);play.hidden=true;el('status').textContent='';
          }else if(e.data===0){
            var ended=trackIndex;
            advance=setTimeout(function(){
              if(frame!==target)return;
              try{
                if(player.getPlayerState()!==0)return;
                queueState();
                if(ended>=0&&ended===trackIndex&&!el('forwardTrack').disabled){move(1);return;}
              }catch(err){}
              hint();
            },1600);
          }else if(e.data===2)hint();
        },
        onError:function(e){
          if(frame!==target)return;
          clearTimeout(timer);play.hidden=true;
          if(list&&e.data!==153){watch(selected,'',true);return;}
          el('status').textContent='Errore YouTube '+e.data+' · Prova un altro video.';
        }
      }});
    }catch(e){hint();}
  }
  function start(){
    selected=frame.src.split('/embed/')[1].split('?')[0];
    list=(frame.src.match(/[?&]list=([\w-]+)/)||[])[1]||'';
    trackIndex=-1;
    el('single').hidden=!list;
    el('backTrack').disabled=el('forwardTrack').disabled=true;
    el('queueLabel').textContent=list?'Caricamento scaletta…':'Video singolo';
    probe=setTimeout(queueState,7000);
    clearTimeout(timer);play.hidden=true;el('status').textContent='Avvio del video…';
    timer=setTimeout(hint,3500);
    if(window.YT&&YT.Player)attach();
    else if(!loading){
      loading=true;window.onYouTubeIframeAPIReady=attach;
      var api=document.createElement('script');
      api.src='https://www.youtube.com/iframe_api';
      api.onerror=function(){loading=false;if(frame)hint();};
      document.head.appendChild(api);
    }
  }
  play.onclick=function(){
    if(!frame)return;
    try{if(player&&player.playVideo)player.playVideo();}catch(e){}
    frame.focus();
    el('status').textContent='Se resta fermo, premi OK direttamente sul video.';
  };
  var slot=el('slot'), full=el('full'), leave=document.createElement('button');
  var expanded=false, fallback=false, oldOverflow='', pending=0;
  leave.id='leave';leave.textContent='Esci da schermo intero';
  full.hidden=false;
  function activeFull(){
    return document.fullscreenElement||document.webkitFullscreenElement||document.webkitCurrentFullScreenElement;
  }
  function restore(){
    if(!expanded)return;
    expanded=false;fallback=false;clearTimeout(pending);
    slot.className='';
    if(leave.parentNode)slot.removeChild(leave);
    document.documentElement.style.overflow=oldOverflow;
    full.focus();
  }
  function exitFull(){
    if(activeFull()===slot){
      var exit=document.exitFullscreen||document.webkitExitFullscreen||document.webkitCancelFullScreen;
      if(exit)try{exit.call(document);}catch(e){}
    }
    restore();
  }
  function fitWindow(){
    if(!expanded||fallback||activeFull()===slot)return;
    fallback=true;slot.className='expanded windowed';
    slot.appendChild(leave);leave.focus();
  }
  function changed(){
    if(!expanded)return;
    if(activeFull()===slot){
      clearTimeout(pending);fallback=false;slot.className='expanded';
      if(leave.parentNode)slot.removeChild(leave);
      frame.focus();
    }else if(!activeFull())restore();
  }
  document.addEventListener('fullscreenchange',changed);
  document.addEventListener('webkitfullscreenchange',changed);
  document.addEventListener('keydown',function(e){
    if(expanded&&(e.keyCode===27||e.keyCode===10009||e.keyCode===461||e.keyCode===8)){
      e.preventDefault();exitFull();
    }
  });
  leave.onclick=exitFull;
  full.onclick=function(){
    if(!frame||expanded)return;
    expanded=true;
    oldOverflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    slot.className='expanded';
    var requestFull=slot.requestFullscreen||slot.webkitRequestFullscreen||slot.webkitRequestFullScreen;
    if(!requestFull){fitWindow();return;}
    pending=setTimeout(fitWindow,1200);
    try{
      var result=requestFull.call(slot);
      if(result&&result.then)result.then(changed,fitWindow);
    }catch(e){fitWindow();}
  };
  function clear(){
    if(expanded)exitFull();
    clearTimeout(timer);clearTimeout(advance);clearTimeout(probe);frame=null;
    try{if(player&&player.destroy)player.destroy();}catch(e){}
    player=null;el('slot').textContent='';el('watch').hidden=true;
  }
  el('close').onclick=function(e){e.preventDefault();clear();el('v').focus();};
  function watch(id,raw,single){
    var suffix=single?'':options(id,raw||'');
    clear();el('invalid').hidden=true;el('watch').hidden=false;
    frame=document.createElement('iframe');frame.id='video';frame.title='Video YouTube';
    frame.setAttribute('allowfullscreen','');
    frame.setAttribute('allow','autoplay; encrypted-media; fullscreen');
    frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
    frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&controls=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.protocol+'//'+location.host)+suffix;
    el('slot').appendChild(frame);window.scrollTo(0,0);start();frame.focus();
    if(single)return;
    request('recent',{link:'https://youtu.be/'+id+(suffix?'?'+suffix.slice(1):'?start_radio=0')},function(error){
      el('notice').textContent=error?'Archivio non aggiornato.':'';
      if(!error)recent(1);
    });
  }
  el('link').onsubmit=function(e){
    var value=el('v').value.trim(), id=value?parse(value):'${sample}';
    if(!id)return;
    e.preventDefault();watch(id,value);
  };
  function card(box,item){
    var id=parse(item.videoId||item.link||'');
    if(!id)return;
    var button=document.createElement('button'),img=document.createElement('img');
    var title=document.createElement('span'),sub=document.createElement('small');
    button.type='button';button.className='card';img.alt='';
    img.src='https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';
    img.onerror=function(){img.hidden=true;};
    title.textContent=(item.title||id);
    sub.textContent=item.channel||new Date(item.addedAt).toLocaleString('it-IT');
    button.appendChild(img);button.appendChild(title);button.appendChild(sub);
    button.onclick=function(){watch(id,item.link);};box.appendChild(button);
  }
  function renderCards(box,items,message){
    box.textContent='';items.forEach(function(item){card(box,item);});
    if(!box.firstChild)box.textContent=message;
  }
  function recent(page){
    var token=++serial, box=el('recent');
    el('prev').disabled=el('next').disabled=true;
    request('recent?page='+page,null,function(error,data){
      if(token!==serial)return;
      if(error){box.textContent=error;el('page').textContent='';return;}
      current=data.page;renderCards(box,data.items,'Nessun video recente.');
      el('page').textContent='Pagina '+current+' di '+(data.pages||1);
      el('prev').disabled=current<=1;el('next').disabled=current>=data.pages;
    });
  }
  el('search').onsubmit=function(e){
    e.preventDefault();
    var q=el('q').value.trim(), box=el('results');
    if(el('find').disabled)return;
    if(q.length<2){box.textContent='Inserisci almeno due caratteri.';return;}
    el('find').disabled=true;box.textContent='Ricerca…';
    request('search',{query:q,filters:{}},function(error,data){
      el('find').disabled=false;
      if(error){box.textContent=error;return;}
      renderCards(box,data.results,'Nessun risultato.');
      if(box.firstElementChild)box.firstElementChild.focus();
    });
  };
  el('prev').onclick=function(){recent(current-1);};
  el('next').onclick=function(){recent(current+1);};
  el('refresh').onclick=function(){recent(current);};
  el('extra').hidden=false;
  if(frame)start();
  recent(1);
})();
`;
