import { iconPaths } from '../../lib/icons.ts';
import { browserLocale, isLocale, type Locale } from '../../lib/locale.ts';
import { legacyMarkup, legacyScript } from './locale.ts';
import { analyticsId, analyticsMarkup } from '../../lib/analytics.ts';
import { tvStyle, remote } from './tv.ts';
import { visualScript } from './visual.ts';
import { radioFallback } from '../../lib/youtube.ts';
import { browserSearchKey } from '../../lib/youtube-search-config.ts';
import { browserSearchLabels, searchLimit, searchTtlMs, videoSearchUrl } from '../../lib/youtube-search-common.ts';
import { copyIconPath, escapeAttribute, siteDescription, siteTitle, siteUrl, socialImageAlt, socialImagePath } from '../../lib/site.ts';

const copyIcon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${copyIconPath}"/></svg>`;
function icon(name: keyof typeof iconPaths) {
  return copyIcon.replace(copyIconPath, iconPaths[name]).replace('width="20" height="20"', 'class="ui-icon" width="1em" height="1em"');
}
const copiedIcon = copyIcon.replace(copyIconPath, 'm5 12 4 4L19 6');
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
export function GET(request: Request) {
  const { pathname, searchParams: params } = new URL(request.url);
  const tizen = pathname === '/tizen-player';
  const requested = params.get('lang');
  const locale = isLocale(requested) ? requested : browserLocale(request.headers.get('accept-language'));
  const t = (it: string, en: string) => locale === 'it' ? it : en;
  const render = legacyMarkup(locale);
  const canonical = new URL('/' + locale, siteUrl);
  const title = t(siteTitle, 'Baronize | Music Visualizer for YouTube');
  const description = t(siteDescription, 'Search for a song or paste a YouTube link. Listen with animated music visuals, cinema mode and Smart TV support.');
  const imageAlt = t(socialImageAlt, 'Baronize music visualizer for YouTube');
  function languageHref(language: Locale) {
    const query = new URLSearchParams(params);
    query.set('lang', language);
    return (tizen ? '/tizen-player?' : '/legacy?') + escapeAttribute(query.toString());
  }
  const id = params.has('v') ? videoId((params.get('v') || '').trim()) : null;
  const value = (params.get('v') || '').trim();
  const options = new URLSearchParams(value.split('#')[0].split('?')[1] || '');
  const radio = (options.get('start_radio') ?? params.get('start_radio')) !== '0';
  const supplied = options.get('list') || params.get('list') || '';
  const list = id && params.get('single') !== '1' ?
    (/^[\w-]{2,150}$/.test(supplied) ? supplied : radio ? 'RD'+id : '') : '';
  const nonce = request.headers.get('x-nonce') || '';

  const image = new URL(socialImagePath, siteUrl).href;
  const scripted = /^[A-Za-z0-9+/]{22}==$/.test(nonce);
  const searchKey = browserSearchKey();
  const src = id ? 'https://www.youtube-nocookie.com/embed/' + id +
    '?autoplay=1&amp;controls=0&amp;playsinline=1&amp;enablejsapi=1&amp;origin=' +
    encodeURIComponent(new URL(request.url).origin) +
    (list ? '&amp;list='+list+'&amp;listType=playlist&amp;start_radio='+(radio?'1':'0') : '') : '';
  return new Response(render`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><link rel="icon" href="/icon.svg" type="image/svg+xml">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Baronize TV | Visualizer musicale per YouTube</title>
  <meta name="description" content="Cerca e ascolta musica da YouTube con il visualizer Baronize su Smart TV e browser meno recenti.">
  <link rel="canonical" href="${canonical.href}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${t('it_IT', 'en_US')}">
  <meta property="og:site_name" content="Baronize">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical.href}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${imageAlt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${image}">
  <meta name="twitter:image:alt" content="${imageAlt}">

  <style>${tvStyle}</style></head><body class="${id?'cinema':''}">
  <header><div class="brand"><img src="/icon.svg#on-dark" alt="">baronize</div></header>
  <aside id="menu" hidden><small>BARONIZE &nbsp; / &nbsp; TV</small>
    <button id="goHome">Home</button>
    <button>${t('Cerca','Search')}</button><button>Link</button>
    <button>${t('La mia cronologia','My history')}</button>
    <button>${t('Cronologia utenti','User history')}</button>
    <button>Info</button><button>Buy me a coffee</button>
    <div class="brand" aria-hidden="true"><img src="/icon.svg#on-dark" alt="">baronize</div>
  </aside>
  <div id="keys" hidden></div>
  <main>
    <section id="home" class="browse">
      <h1>${t('Cerca su YouTube','Search YouTube')}</h1>
      <div id="searchArea"><form id="search"><input id="q" maxlength="120" placeholder="${t('Titolo o artista','Title or artist')}" autocomplete="off">
      <button class="go" id="find">${t('Cerca','Search')}</button>
    </form>
      ${searchKey && scripted ? `<small>${escapeAttribute(browserSearchLabels[locale].notice)}</small>` : ''}
      <div id="suggest"></div><div class="rail" id="results" aria-live="polite"></div></div>
      <div id="homeVideos">
        <h2>${t('I miei video','My videos')}</h2>
        <div class="rail" id="homeMine"></div>
        <h2>${t('Video della community','Community videos')}</h2>
        <div class="rail" id="homeCommunity">${t('Caricamento…','Loading…')}</div>
      </div>
    </section>
    <div id="overlay" role="dialog" aria-modal="true" aria-labelledby="closePanel" hidden>
      <button id="closePanel">${t('Chiudi','Close')}</button>
      <section id="lookup" hidden></section>
    <section id="links" hidden><h1>Link YouTube</h1>
      <form id="link"><input id="v" maxlength="2048" placeholder="Link o ID del video" value="${escapeAttribute(value)}">
      <button id="copyInput" type="button" title="Copia link YouTube">${copyIcon}</button>
      <button class="go">Play</button></form>
      <p id="invalid" ${id===''?'':'hidden'}>Link non valido. Inserisci un video YouTube.</p><p id="copyStatus"></p>
    </section>
    <section id="mine" hidden><h1>${t('La mia cronologia','My history')}</h1><div class="rail" id="myVideos" tabindex="-1"></div>
    <nav id="myNav" aria-label="Pagine dei miei video" hidden><button id="myPrev">Precedente</button> <span id="myPage"></span> <button id="myNext">Successiva</button></nav>
    </section>
    <section id="users" hidden><h1>${t('Cronologia utenti','User history')}</h1><div class="rail" id="recent"></div>
    <nav><button id="prev">Precedente</button> <span id="page"></span> <button id="next">Successiva</button>
    <button id="refresh">Aggiorna</button></nav></section>
    <section id="info" hidden><h1>Baronize TV</h1><p>${description}</p>
    <p>${t('OK mostra i controlli. Gi\u00f9 porta alla barra, poi alla playlist. Su apre gli effetti dai pulsanti. Supera il pulsante sinistro per il menu o quello destro per la ricerca. Home ferma il video.','OK shows controls. Down selects the timeline, then the playlist. Up from the buttons opens visuals. Move past the left button for the menu or the right button for search. Home stops playback.')}</p>
    <a href="${languageHref(locale==='it'?'en':'it')}">${t('English','Italiano')}</a></section>
    <section id="coffee" hidden><h1>Buy me a coffee</h1>
      <div id="methods"></div><div id="code" role="status"></div>
    </section>
    </div>
  </main>
  <section id="watch" tabindex="-1" ${id?'':'hidden'}>
    <div id="controls" hidden>
      <div id="transport">
        <button id="skipBack" aria-label="${t('Brano precedente','Previous track')}"><svg viewBox="0 0 24 24"><path d="M5 5h3v14H5zM19 5v14L9 12z"/></svg></button>
        <button id="pausePlay" aria-label="Play"><svg viewBox="0 0 24 24"><path id="playIcon" d="M6 4v16l14-8z"/></svg></button>
        <button id="skipForward" aria-label="${t('Brano successivo','Next track')}"><svg viewBox="0 0 24 24"><path d="M16 5h3v14h-3zM5 5v14l10-7z"/></svg></button>
      </div>
      <div id="timeline"><span id="elapsed">0:00</span>
        <button id="seek" role="slider" aria-label="${t('Posizione','Position')}" aria-valuemin="0" aria-valuenow="0"><span><i id="progress"></i></span></button>
        <span id="duration">0:00</span>
      </div>
    </div>
    <div id="slot">${id ? render`<iframe id="video" title="Video YouTube" allowfullscreen allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" src="${src}"></iframe>` : ''}</div>
    <div id="waiting" role="status" aria-label="${t('Caricamento video','Loading video')}" ${id&&scripted?'':'hidden'}></div>
    <div id="upNext" role="status" hidden><strong>${t('Prossima traccia','Up next')}</strong><span id="nextName"></span></div>
<div id="status" role="status"></div></section>
  <section id="tracks" hidden><strong id="position"></strong>
    <div id="mixRow">
      <button id="mixPrev" aria-label="${t('Gruppo precedente','Previous group')}">‹</button>
      <div class="rail" id="songs"></div>
      <button id="mixNext" aria-label="${t('Gruppo successivo','Next group')}">›</button>
    </div>
  </section>
  <section id="visual" hidden>
    <div class="row"><button id="visualToggle" aria-expanded="false" aria-controls="stage"><svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 12h16"/><path class="vertical" d="M12 4v16"/></svg>Visualizer</button><span class="tag">AMBIENT / TV</span></div>
    <div id="stage" hidden>
      <div class="tools" hidden>
        <button id="scenePrev" aria-label="${t('Scena precedente','Previous scene')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg></button>
        <select id="scenePicker" aria-label="${t('Scegli scena','Choose scene')}"></select>
        <button id="sceneNext" aria-label="${t('Scena successiva','Next scene')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg></button>
        <button id="tapTempo" hidden>Tap ×4</button>
        <button id="wide">Schermo intero</button></div>
      <canvas id="art" tabindex="0" width="768" height="432"></canvas>
      <button id="visualFailure" hidden aria-live="assertive">${t('Visual interrotto. Passa al successivo','Visual stopped. Go to the next scene')}</button>
      <button id="exitArt">Esci</button>
      <p>${t('Premi 0 quattro volte a tempo per sincronizzare il ritmo.','Press 0 four times to the beat to sync the visuals.')} </p>
      <p>Effetti ambientali simulati · Frecce per cambiare scena · OK per uscire da schermo intero</p>
    </div>
  </section>
  ${scripted ? `<script nonce="${nonce}">${legacyScript(locale, client(tizen, searchKey, locale))}</script>` : ''}
  ${analyticsMarkup(analyticsId(), nonce, locale, '/legacy')}
  </body></html>`, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
    'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff','Content-Language':locale,'Vary':'Accept-Language'}});
}

// Match the web search cache so changing clients keeps the same results and expiry.
const searchCacheScript = String.raw`
  var searchStorage='baronize:search:v2', searchCache=[], lastSearchRaw=null, memoryOnly=false;
  function liveSearch(entry,now){
    return entry&&typeof entry.expiresAt==='number'&&entry.expiresAt>now&&entry.expiresAt<=now+${searchTtlMs};
  }
  function validSearchEntry(entry,now){
    if(!liveSearch(entry,now)||typeof entry.key!=='string'||
       !Array.isArray(entry.results)||entry.results.length>${searchLimit})return false;
    var parts;
    try{parts=JSON.parse(entry.key);}catch(e){return false;}
    if(!Array.isArray(parts)||parts.length!==5||['server','google'].indexOf(parts[0])<0||
       typeof parts[1]!=='string'||parts[1].length<2||parts[1].length>120||
       ['relevance','viewCount','date'].indexOf(parts[2])<0||
       ['any','short','medium','long'].indexOf(parts[3])<0||typeof parts[4]!=='boolean')return false;
    var ids=Object.create(null);
    return entry.results.every(function(video){
      if(!video||typeof video.videoId!=='string'||!/^[\w-]{11}$/.test(video.videoId)||ids[video.videoId]||
         typeof video.title!=='string'||!video.title.trim()||video.title.length>400||
         typeof video.channel!=='string'||video.channel.length>400||video.link!==undefined)return false;
      ids[video.videoId]=true;
      return true;
    });
  }
  function saveSearchCache(){
    if(memoryOnly)return;
    var entries=searchCache;
    while(entries.length){
      try{
        var raw=JSON.stringify(entries);
        localStorage.setItem(searchStorage,raw);
        lastSearchRaw=raw;
        searchCache=entries;
        return;
      }catch(e){
        // Evict old searches only. Leave the full in-memory cache intact if every write fails.
        entries=entries.slice(Math.ceil(entries.length/4));
      }
    }
    if(searchCache.length)memoryOnly=true;
    else try{localStorage.removeItem(searchStorage);lastSearchRaw=null;}catch(e){memoryOnly=true;}
  }
  function refreshSearchCache(){
    var entries=searchCache, now=Date.now(), raw=lastSearchRaw;
    if(!memoryOnly){
      try{raw=localStorage.getItem(searchStorage);}catch(e){memoryOnly=true;}
    }
    var changed=raw!==lastSearchRaw;
    if(changed){
      lastSearchRaw=raw;
      try{entries=raw===null?[]:JSON.parse(raw);}catch(e){entries=null;}
    }
    searchCache=Array.isArray(entries)?entries.slice(-100).filter(function(entry){
      return changed?validSearchEntry(entry,now):liveSearch(entry,now);
    }):[];
    if(!Array.isArray(entries)||entries.length!==searchCache.length)saveSearchCache();
  }
  refreshSearchCache();`;

// Select one transport when rendering. A failed browser search never resends the query to Baronize.
function searchScript(key: string | undefined, locale: Locale) {
  if (key === '') return `function searchVideos(query,done){done(${JSON.stringify(browserSearchLabels[locale].configuration)});}`;
  return String.raw`
  ${key ? googleSearchScript(key, locale) : "function fetchVideos(query,done){request('search',{query:query,filters:{}},done);}"}
  function searchVideos(query,done){
    query=query.trim().replace(/\s+/g,' ');
    var key=JSON.stringify(['${key ? 'google' : 'server'}',query.toLowerCase(),'relevance','any',false]);
    refreshSearchCache();
    for(var i=searchCache.length-1;i>=0;i--){
      if(searchCache[i].key===key)return done(null,searchCache[i]);
    }
    fetchVideos(query,function(error,data){
      if(error)return done(error);
      if(!data||!Array.isArray(data.results))return done('Risposta non valida. Riprova.');
      var now=Date.now(), expiresAt=data.expiresAt;
      if(typeof expiresAt==='number'&&isFinite(expiresAt))expiresAt=Math.min(expiresAt,now+${searchTtlMs});
      var entry={key:key,expiresAt:expiresAt,results:data.results};
      if(validSearchEntry(entry,now)){
        refreshSearchCache();
        searchCache=searchCache.filter(function(item){return item.key!==key;}).slice(-99);
        searchCache.push(entry);
        saveSearchCache();
      }
      done(null,data);
    });
  }`;
}

function googleSearchScript(key: string, locale: Locale) {
  const config = JSON.stringify({ key, url: videoSearchUrl, labels: browserSearchLabels[locale] })
    .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return String.raw`
  var searchConfig=${config};
  function searchText(value){
    var entities={'&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'",'&lt;':'<','&gt;':'>'};
    return value.slice(0,400).replace(/&(?:amp|quot|apos|lt|gt|#39);/g,function(entity){return entities[entity];});
  }
  function searchFailure(status,error){
    var labels=searchConfig.labels;
    var reasons=error?[].concat(error.errors,error.details):[];
    function has(pattern){
      return reasons.some(function(entry){return entry&&typeof entry.reason==='string'&&pattern.test(entry.reason);});
    }
    if(status===429||has(/^(quotaExceeded|dailyLimitExceeded|rateLimitExceeded|userRateLimitExceeded)$/))return labels.quota;
    if(status===403||has(/^(keyInvalid|API_KEY_INVALID)$/))return labels.configuration;
    return labels.unavailable;
  }
  function fetchVideos(query,done){
    var labels=searchConfig.labels;
    if(query.length>120||/[\x00-\x1f\x7f]/.test(query))return done(labels.unavailable);
    var x=createRequest();
    x.onerror=x.ontimeout=function(){done(labels.unavailable);};
    x.onload=function(){
      var body;
      try{body=JSON.parse(x.responseText);}catch(e){body=null;}
      if(x.status<200||x.status>=300||!body||!Array.isArray(body.items))return done(searchFailure(x.status,body&&body.error));
      var results=[], seen=Object.create(null);
      for(var i=0;i<body.items.length&&results.length<${searchLimit};i++){
        var item=body.items[i], id=item&&item.id&&item.id.videoId, snippet=item&&item.snippet;
        if(typeof id!=='string'||!/^[\w-]{11}$/.test(id)||seen[id]||!snippet||
          typeof snippet.title!=='string'||!snippet.title.trim()||typeof snippet.channelTitle!=='string')continue;
        seen[id]=true;
        results.push({videoId:id,title:searchText(snippet.title),channel:searchText(snippet.channelTitle)});
      }
      done(null,{results:results,expiresAt:Date.now()+${searchTtlMs}});
    };
    try{
      x.open('GET',searchConfig.url+'&q='+encodeURIComponent(query),true);
      x.timeout=15000;
      x.setRequestHeader('X-Goog-Api-Key',searchConfig.key);
      x.send(null);
    }catch(error){x.onerror();}
  }`;
}

// ES5 for the TV browser. The form above also works without client-side JS.
const client = (tizen: boolean, searchKey: string | undefined, locale: Locale) => String.raw`
(function(){
  var tizenHost=${tizen ? 'window.parent!==window&&window.parent' : 'null'};
  function el(id){return document.getElementById(id);}
  function copyLink(value,button){
    if(!value)return;
    el('copyStatus').textContent='';
    function done(){
      button.innerHTML=${JSON.stringify(copiedIcon)};
      el('copyStatus').textContent='Link copiato';
      clearTimeout(button.copyTimer);
      button.copyTimer=setTimeout(function(){button.innerHTML=${JSON.stringify(copyIcon)};},1800);
    }
    function fallback(){
      var field=document.createElement('textarea'),copied=false;
      field.value=value;field.className='copy-status';
      field.setAttribute('readonly','');
      document.body.appendChild(field);
      try{field.select();copied=document.execCommand('copy');}catch(e){}
      document.body.removeChild(field);
      button.focus();
      if(copied)done();
      else window.prompt('Copia il link YouTube',value);
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(value).then(done,fallback);
    }else fallback();
  }
  ${visualScript}
  var viz=createVisual();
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
    var x=createRequest();
    x.onerror=x.ontimeout=function(){done('Connessione non disponibile. Riprova.');};
    x.onload=function(){
      var body;
      try{body=JSON.parse(x.responseText);}catch(e){done('Risposta non valida. Riprova.');return;}
      done(x.status>=200&&x.status<300?null:(document.documentElement.lang==='it' && body.error)||'Servizio non disponibile.',body);
    };
    try{
      x.open(data?'POST':'GET','/api/youtube/'+path,true);
      x.timeout=path==='related'?${radioFallback.requestMs}:20000;
      if(data)x.setRequestHeader('Content-Type','application/json');
      x.send(data?JSON.stringify(data):null);
    }catch(error){x.onerror();}
    return x;
  }
  var frame=el('video'), player, ready=false, pendingPlay=false, loading=false, current=1, serial=0;
  var myKey='baronize:my-videos', myItems=[], myPage=1, pageSize=20;
  var titles=Object.create(null);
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
    if(mix&&items.length>1)cancelMix();
    if(mix&&mix.ids){items=mix.ids;i=0;}
    var usable=!!list&&items.length>1&&i>=0&&i<items.length;
    trackIndex=usable?i:-1;
    songs=usable?items:[];
  }
  function cancelMix(){
    clearTimeout(probe);
    var pending=mix&&mix.request;
    mix=null;
    if(pending)pending.abort();
  }
  // Keep the original iframe playing until the first skip or track selection.
  function loadSuggestions(index){
    if(!mix||!mix.ids||!mix.ids[index])return;
    var ids=mix.ids,target=frame;
    cancelMix();
    clearTimeout(advance);
    songs=[];trackIndex=-1;
    probe=setTimeout(function(){
      if(frame!==target)return;
      var state=player.getPlayerState();
      if(state===-1||state===3)watch(selected,'',true);
    },${radioFallback.startMs});
    try{player.loadPlaylist(ids,index);}catch(e){watch(selected,'',true);}
  }
  function findSuggestions(){
    clearTimeout(probe);
    queueState();
    if(!mix||mix.pending||mix.ids||mix.blocked)return;
    var lookup=mix;
    lookup.pending=true;
    lookup.request=request('related',{videoId:selected},function(error,data){
      if(mix!==lookup)return;
      lookup.request=null;
      queueState();
      if(!mix)return;
      var info=player.getVideoData&&player.getVideoData();
      if(info&&info.video_id&&info.video_id!==selected){cancelMix();return;}
      var state=mix.failed?-1:player.getPlayerState();
      var active=state===1||state===2||(state===3&&mix.started);
      var ended=state===0&&mix.started;
      if(error||!data||!Array.isArray(data.ids)||!data.ids.length){
        cancelMix();
        if(!active&&!ended)watch(selected,'',true);
        return;
      }
      mix.pending=false;
      mix.ids=[selected].concat(data.ids);
      if(active)queueState();
      else loadSuggestions(ended?1:0);
    });
  }
  function mixState(state){
    if(state===1||(!mix&&state===2))clearTimeout(probe);
    queueState();
    if(!mix)return;
    if(state===1){mix.started=true;mix.failed=mix.blocked=false;}
    if(mix.blocked||mix.pending||mix.ids)return;
    if(state===1||state===0){
      clearTimeout(probe);
      probe=setTimeout(findSuggestions,state===0?0:${radioFallback.settleMs});
    }
  }
  var waitTimer, onWaitingChange;
  function playableState(state){
    // Playing, paused or cued. The iframe can be ready before the video.
    return state===1||state===2||state===5;
  }
  function waiting(active,playable){
    clearTimeout(waitTimer);
    el('waiting').hidden=!active;
    if(onWaitingChange)onWaitingChange(active,playable);
    if(!active)return;
    el('status').textContent='';
    waitTimer=setTimeout(function(){
      el('waiting').hidden=true;
      el('status').textContent=english?'Press OK to retry':'Premi OK per riprovare';
    },15000);
  }
  function attach(){
    var target=frame;
    if(!target||!window.YT||!YT.Player||player)return;
    try{
      player=new YT.Player(target,{events:{
        onReady:function(){
          if(frame!==target)return;
          ready=true;
          var state=player&&player.getPlayerState&&player.getPlayerState();
          if(playableState(state)){viz.state(state);waiting(false,true);transport(state===1);}
          if(pendingPlay){pendingPlay=false;togglePlayback();}
          clearTimeout(probe);
          if(mix){
            probe=setTimeout(findSuggestions,${radioFallback.startMs});
            mixState(player.getPlayerState());
          }else probe=setTimeout(queueState,${radioFallback.settleMs});
        },
        onAutoplayBlocked:function(){
          if(frame!==target)return;
          clearTimeout(probe);clearTimeout(advance);
          if(mix&&!mix.ids){cancelMix();mix={blocked:true};}
          viz.state(-1);waiting(false,true);transport(false);el('status').textContent=english?'Press OK to play':'Premi OK per avviare';
        },
        onStateChange:function(e){
          if(frame!==target)return;
          var ended=trackIndex;
          waiting(e.data===3||e.data===-1,playableState(e.data));
          viz.state(e.data);clearTimeout(advance);
          if(e.data!==3)transport(e.data===1);
          mixState(e.data);
          if(e.data===1){
            el('status').textContent='';
          }else if(e.data===0){
            advance=setTimeout(function(){
              if(frame!==target)return;
              try{
                if(player.getPlayerState()!==0)return;
                queueState();
                if(ended>=0&&ended===trackIndex&&trackIndex+1<songs.length){
                  if(mix&&mix.ids)loadSuggestions(trackIndex+1);
                  else player.nextVideo();
                }
              }catch(err){}
            },1600);
          }
        },
        onError:function(e){
          if(frame!==target)return;
          viz.state(-1);waiting(false);transport(false);
          clearTimeout(advance);clearTimeout(probe);
          if(mix&&e.data!==153&&!mix.ids&&!mix.blocked){
            mix.failed=true;
            queueState();
            if(mix){if(!mix.pending)findSuggestions();return;}
          }
          cancelMix();
          if(list&&e.data!==153){watch(selected,'',true);return;}
          el('status').textContent='Errore YouTube '+e.data+' · Prova un altro video.';
        }
      }});
    }catch(e){waiting(false);player=null;ready=false;pendingPlay=false;el('status').textContent=english?'Player unavailable':'Player non disponibile';}
  }
  function start(){
    firstPlay=true;
    viz.state(-1);
    waiting(true);
    transport(false);
    selected=frame.src.split('/embed/')[1].split('?')[0];
    list=(frame.src.match(/[?&]list=([\w-]+)/)||[])[1]||'';
    trackIndex=-1;
    mix=list.indexOf('${radioFallback.prefix}')===0&&/[?&]start_radio=1(?:&|$)/.test(frame.src)?{}:null;
    frame.tabIndex=-1;
    songs=[];
    probe=setTimeout(queueState,7000);
    el('status').textContent='';
    if(window.YT&&YT.Player)attach();
    else if(!loading){
      loading=true;window.onYouTubeIframeAPIReady=function(){loading=false;attach();};
      var api=document.createElement('script');
      api.src='https://www.youtube.com/iframe_api';
      api.onerror=function(){waiting(false);loading=false;pendingPlay=false;el('status').textContent=english?'Player unavailable':'Player non disponibile';};
      document.head.appendChild(api);
    }
  }

  var playing=false, visualsOn=false;
  var nextTimer,nextId='',nextLabel='';
  function checkNext(){
    var toast=el('upNext');
    try{
      var left=player.getDuration()-player.getCurrentTime();
      if(!(left>0&&left<=25)||player.getPlayerState()!==1){toast.hidden=true;return;}
      queueState();
      var id=trackIndex>=0?songs[trackIndex+1]:'';
      if(id!==nextId){
        nextId=id;
        nextLabel='';
        if(id)request('titles?ids='+encodeURIComponent(id),null,function(err,data){
          if(nextId===id)nextLabel=(!err&&((data.upcoming&&data.upcoming[id])||(data.titles&&data.titles[id])))||titles[id]||'';
        });
      }
      toast.hidden=left>10||!nextLabel;
      if(!toast.hidden&&el('nextName').textContent!==nextLabel)el('nextName').textContent=nextLabel;
    }catch(e){toast.hidden=true;}
  }
  function transport(state){
    playing=state;
    if(state&&firstPlay){firstPlay=false;if(controls.hidden)reveal();}
    if(!controls.hidden)paintControls();
    clearInterval(nextTimer);
    el('upNext').hidden=true;
    if(state&&list)nextTimer=setInterval(checkNext,500);
  }
  function togglePlayback(retry){
    if(!frame)return;
    if(!ready){
      if(loading||player)pendingPlay=true;
      else el('status').textContent=english?'Player unavailable':'Player non disponibile';
      return;
    }
    try{if(playing&&retry!==true)player.pauseVideo();else player.playVideo();}catch(e){el('status').textContent=english?'Player unavailable':'Player non disponibile';}
  }

  function setVisuals(enabled){
    if(!frame&&!enabled&&!el('stage').hidden)el('visualToggle').click();
    if(enabled&&el('stage').hidden)el('visualToggle').click();
    enabled=enabled&&!el('stage').hidden;
    document.body.className=enabled?'cinema split':frame?'cinema':'';
    visualsOn=enabled;
    viz.video(!enabled);
    if(enabled||frame)el('watch').focus();
    if(enabled)conceal();else if(frame)reveal();
  }
  // Fullscreen the document so the Baronize controls stay above the iframe.
  var root=document.documentElement, cinemaOwnsScreen=false, entering=false;
  function screenElement(){
    return document.fullscreenElement||document.webkitFullscreenElement||document.webkitCurrentFullScreenElement;
  }
  function releaseScreen(){
    var leave=document.exitFullscreen||document.webkitExitFullscreen||document.webkitCancelFullScreen;
    cinemaOwnsScreen=false;
    if(!leave||screenElement()!==root)return;
    try{
      var result=leave.call(document);
      if(result&&result.catch)result.catch(function(){});
    }catch(e){}
  }
  function screenChanged(){
    if(entering&&screenElement()===root){
      entering=false;cinemaOwnsScreen=true;
      if(!frame)releaseScreen();
    }else if(cinemaOwnsScreen&&!screenElement()){
      cinemaOwnsScreen=false;
      // Leaving fullscreen must preserve playback and the current panel.
    }
  }
  function screenDenied(){entering=false;}
  function enterScreen(){
    if(screenElement()||entering)return;
    var request=root.requestFullscreen||root.webkitRequestFullscreen||root.webkitRequestFullScreen;
    if(!request)return;
    entering=true;
    try{
      var result;
      if(root.requestFullscreen){
        try{result=root.requestFullscreen({navigationUI:'hide'});}
        catch(e){result=root.requestFullscreen();}
      }else result=request.call(root);
      if(result&&result.then)result.then(screenChanged,screenDenied);
      else screenChanged();
    }catch(e){screenDenied();}
  }
  document.addEventListener('fullscreenchange',screenChanged);
  document.addEventListener('webkitfullscreenchange',screenChanged);
  document.addEventListener('fullscreenerror',screenDenied);
  document.addEventListener('webkitfullscreenerror',screenDenied);
  function watch(id,raw,single,remember){
    var keepPanel=single&&panelOpen,active=document.activeElement;
    var suffix=single?'':options(id,raw||'');
    resetPlayer(visualsOn);el('invalid').hidden=true;el('watch').hidden=false;
    frame=document.createElement('iframe');frame.id='video';frame.title='Video YouTube';
    frame.setAttribute('allowfullscreen','');
    frame.setAttribute('allow','autoplay; encrypted-media; fullscreen');
    frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
    frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&controls=0&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.protocol+'//'+location.host)+suffix;
    el('slot').appendChild(frame);
    if(keepPanel){document.body.className=visualsOn?'cinema split panel':'cinema panel';start();focus(active);}
    else cinema();

    if(single)return;
    var link=historyLink(id,suffix);
    if(remember)saveMyVideo(link);
    request('recent',{link:link},function(){});
  }
  var copyInput=el('copyInput'),linkInput=el('v');
  function syncCopyInput(){copyInput.hidden=!linkInput.value.trim();}
  linkInput.addEventListener('input',syncCopyInput);
  syncCopyInput();
  copyInput.onclick=function(){
    var value=linkInput.value.trim();
    if(/^[A-Za-z0-9_-]{11}$/.test(value))value='https://www.youtube.com/watch?v='+value;
    copyLink(value,copyInput);
  };
  function historyLink(id,suffix){
    return 'https://www.youtube.com/watch?v='+id+(suffix?suffix.replace('&listType=playlist',''):'&start_radio=0');
  }
  function saveMyVideo(link){
    myItems=myItems.filter(function(item){
      var id=parse(item.link);
      return historyLink(id,options(id,item.link))!==link;
    });
    myItems.unshift({link:link,addedAt:new Date().toISOString()});
    myItems=myItems.slice(0,100);
    try{localStorage.setItem(myKey,JSON.stringify(myItems));}catch(e){}
    myVideos(1);
    renderHomeMine();
  }
  function myVideos(page){
    var pages=Math.max(1,Math.ceil(myItems.length/pageSize));
    myPage=Math.max(1,Math.min(pages,page));
    renderCards(el('myVideos'),myItems.slice((myPage-1)*pageSize,myPage*pageSize),'Nessun video personale.');
    el('myNav').hidden=pages===1;
    el('myPage').textContent='Pagina '+myPage+' di '+pages;
    el('myPrev').disabled=myPage<=1;el('myNext').disabled=myPage>=pages;
    if(section===2&&!inVideo())focus(el('myVideos').firstElementChild);
  }

  ${remote}
  onWaitingChange=syncWaitingControls;
  function recent(page){
    var token=++serial, box=el('recent');
    el('prev').disabled=el('next').disabled=true;
    request('recent?page='+page,null,function(error,data){
      if(token!==serial)return;
      if(error){box.textContent=error;el('page').textContent='';return;}
      current=data.page;renderCards(box,data.items,'Nessun video recente.');
      el('page').textContent='Pagina '+current+' di '+(data.pages||1);
      el('prev').disabled=current<=1;el('next').disabled=current>=data.pages;
      if(section===3&&panelOpen&&!menuOpen()&&document.activeElement!==el('closePanel'))focus(box.firstElementChild);
    });
  }
  ${searchCacheScript}
  ${searchScript(searchKey, locale)}
  el('search').onsubmit=function(e){
    e.preventDefault();
    var query=q.value.trim(), box=el('results');
    if(el('find').disabled)return;
    el('home').className='';
    if(query.length<2){box.textContent='Inserisci almeno due caratteri.';return;}
    el('find').disabled=true;box.textContent='Ricerca…';
    searchVideos(query,function(error,data){
      el('find').disabled=false;
      if(query!==q.value.trim())return;
      if(error){box.textContent=error;return;}
      rememberQuery(query);el('suggest').textContent='';
      renderCards(box,data.results,'Nessun risultato.');
      var first=box.querySelector('.card');
      if(first && document.activeElement!==el('closePanel') && !inVideo() && !menuOpen() && section===0 && keys.hidden)focus(first);
    });
  };
  el('prev').onclick=function(){recent(current-1);};
  el('next').onclick=function(){recent(current+1);};
  el('refresh').onclick=function(){recent(current);};
  el('myPrev').onclick=function(){myVideos(myPage-1);};
  el('myNext').onclick=function(){myVideos(myPage+1);};
  try{
    var saved=JSON.parse(localStorage.getItem(myKey)||'[]');
    if(Array.isArray(saved))myItems=saved.filter(function(item){
      return item&&typeof item.link==='string'&&parse(item.link)&&typeof item.addedAt==='string'&&isFinite(Date.parse(item.addedAt));
    }).slice(0,100);
  }catch(e){}

  renderHomeMine();
  show(el('invalid').hidden?0:1);
  if(frame)cinema();
  ${tizen ? tizenBridge : ''}
  request('recent?page=1',null,function(error,data){
    var box=el('homeCommunity');
    if(error){box.textContent=error;return;}
    renderHomeHistory(box,data.items,data.pages>1,3,english?'No community videos yet.':'Nessun video della community.');
  });
})();
`;

const tizenBridge = String.raw`
  if(tizenHost){
    window.addEventListener('message',function(event){
      if(event.source!==tizenHost||!/^(null|file:\/\/|chrome-extension:\/\/[a-z0-9_-]+)$/.test(event.origin))return;
      var data=event.data;
      if(!data||(data.type!=='keydown'&&data.type!=='keyup'))return;
      if([13,37,38,39,40,10009,415,19,10252,10232,10233].indexOf(data.code)<0)return;
      var key={keyCode:data.code,repeat:!!data.repeat,preventDefault:function(){},stopImmediatePropagation:function(){}};
      if(data.type==='keydown')keyDown(key);else keyUp(key);
    },false);
    // The local file has an opaque origin. Only send lifecycle notifications.
    tizenHost.postMessage('baronize:ready','*');
    window.requestAnimationFrame(function(){
      if(document.activeElement===document.body)focus(frame?(controls.hidden?el('watch'):toggle):q);
    });
  }
`;
