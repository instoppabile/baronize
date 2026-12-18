import { iconPaths, socialPaths } from '../../lib/icons.ts';
import { browserLocale, isLocale, type Locale } from '../../lib/locale.ts';
import { legacyMarkup, legacyScript } from './locale.ts';
import { analyticsId, analyticsMarkup } from '../../lib/analytics.ts';
import { visualScript } from './visual.ts';
import { copyIconPath, escapeAttribute, getProjectLinks, shareLinks, siteDescription, siteTitle, siteUrl, socialImageAlt, socialImagePath } from '../../lib/site.ts';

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
const wave = Array.from({length: 35}, (_, i) => {
  const t = i / 34;
  const y = Math.round(124 * t);
  return `<path opacity="${(0.25 + 0.65 * t).toFixed(2)}" d="M2 112 C125 ${112-y} 138 ${238-y} 238 113 S${350+y} ${-80+2*y} 443 108 S535 ${168-y} 598 110"/>`;
}).join('');

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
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
    return '/legacy?' + escapeAttribute(query.toString());
  }
  const id = params.has('v') ? videoId((params.get('v') || '').trim()) : null;
  const value = (params.get('v') || '').trim();
  const options = new URLSearchParams(value.split('#')[0].split('?')[1] || '');
  const radio = (options.get('start_radio') ?? params.get('start_radio')) !== '0';
  const supplied = options.get('list') || params.get('list') || '';
  const list = id && params.get('single') !== '1' ?
    (/^[\w-]{2,150}$/.test(supplied) ? supplied : radio ? 'RD'+id : '') : '';
  const nonce = request.headers.get('x-nonce') || '';
  const { repository } = getProjectLinks();
  const image = new URL(socialImagePath, siteUrl).href;
  const src = id ? 'https://www.youtube-nocookie.com/embed/' + id +
    '?autoplay=1&amp;controls=1&amp;playsinline=1&amp;enablejsapi=1&amp;origin=' +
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
  <style>
  *{box-sizing:border-box}
  body{margin:0;background:#0d0e10;color:#f3f2ee;font:19px/1.4 'DM Sans',Arial,sans-serif}
  .legacy-shell{width:90%;max-width:1700px;margin:0 auto}
  .cinema .legacy-shell{width:100%;max-width:none}
  [hidden]{display:none!important}
  header,footer,.row,.steps{display:flex;align-items:center;justify-content:space-between}
  header{height:50px;border-bottom:1px solid #303135}
  a{text-decoration:none;color:inherit}
  .brand,h1,h2,h3{font-family:'Space Grotesk',Arial,sans-serif;letter-spacing:-1px;margin:0}
  .brand{font-weight:bold;font-size:30px;letter-spacing:-1.6px}
  .brand-icon{width:38px;height:38px;vertical-align:middle;margin-right:9px;flex:none}
  sup{font-size:13px;margin-left:4px;vertical-align:top}
  .tag,.label,footer{font:bold 13px/1.4 Arial,sans-serif;letter-spacing:2px;color:#acaeb4}
  .label,.end{color:#d5fb75}
  .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#d5fb75;margin-right:9px}
  #visual{margin:18px 0;padding:12px 16px;border:1px solid #343735;border-radius:16px;background:#17181b}
  #visualToggle{background:transparent;border:0;color:#d5fb75;padding:10px;font-size:22px}
  #visual .tag{letter-spacing:1px}
  #stage{text-align:center;position:relative}
  #scenePicker{background:#16191d;color:#d5fb75;border:1px solid #52564c;border-radius:20px;padding:9px;font-size:18px;max-width:55%}
  #stage #visualFailure{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:4;background:#d5fb75;color:#111;width:80%;max-width:460px;margin:0}
  .tools svg{vertical-align:middle}
  #stage button{padding:10px 15px;margin:6px 4px;font-size:18px}
  #stage button[aria-pressed="true"]{background:#d5fb75;color:#111}
  #art{width:100%;height:50vh;display:block;margin:10px 0;background:#030408;border-radius:10px}
  #exitArt{display:none}
  #stage.large{position:fixed;top:0;bottom:0;left:0;right:0;width:100%;height:100%;z-index:1100;background:black}
  .large #art{width:100%;height:100%;margin:0;border-radius:0;outline:none}
  .large .tools,.large p{display:none}
  .large #exitArt{display:block;position:absolute;right:2%;top:2%;opacity:.25}
  .large #exitArt:hover,.large #exitArt:focus{opacity:1}
  @media(max-width:700px){#visual .tag{display:none}#art{height:32vh}}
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
  #queue #play{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:0;vertical-align:middle}
  .ui-icon{vertical-align:middle;pointer-events:none}
  .site-footer .ui-icon,#visualToggle .ui-icon{font-size:18px;margin-right:6px}
  .card .ui-icon{fill:currentColor;margin-right:.35em}
  #visualToggle[aria-expanded="true"] .vertical{display:none}
  #queue button,#close{font-size:18px;padding:10px 16px;margin:5px}
  #queue #full{color:#d5fb75;border-color:#84994d;vertical-align:middle}
  #queue #full:hover,#queue #full:focus{background:#d5fb75;color:#111}
  #full svg{vertical-align:middle;margin-right:8px}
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
  #myVideos,#recent,#results{margin:0 -.8%}
  .card{width:23.4%;margin:.8%;vertical-align:top;text-align:left;background:#191a1d;border:1px solid #393a3e;padding:12px;overflow:hidden}
  .card .thumbnail{display:block;position:relative;padding-top:56.25%;margin-bottom:12px;background:#101114;overflow:hidden;border-radius:6px}
  .card img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
  .card span,.card small{display:block;overflow:hidden;text-overflow:ellipsis}
  .card span{white-space:normal;word-wrap:break-word;line-height:1.35;height:2.7em;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
  .card small{white-space:nowrap;height:1.5em;line-height:1.5}
  .search-card{position:relative;display:inline-block;width:23.4%;margin:.8%;vertical-align:top}
  .search-card .card{width:100%;margin:0;padding-bottom:58px}
  .copy-link{display:inline-flex;align-items:center;justify-content:center;flex:none;width:44px;height:44px;padding:0!important;margin-right:6px;background:#20251a;color:#d5fb75}
  .search-card .copy-link{position:absolute;bottom:7px;right:7px;margin:0}
  .copy-status{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
  .site-footer{display:block;width:100%;margin:36px 0 0;padding:0;background:#d5fb75 repeating-radial-gradient(circle at 100% 110%,transparent 0,transparent 5px,rgba(20,25,14,.12) 6px,rgba(20,25,14,.12) 7px,transparent 8px,transparent 10px) right bottom/18% 100% no-repeat;color:#14190e;letter-spacing:0;font:14px/1.4 Arial,sans-serif}
  .site-footer-inner{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;width:90%;max-width:1700px;margin:auto;padding:28px 0}
  .site-footer nav,.site-footer .project-links{margin-bottom:10px}
  .site-footer nav b{display:block;margin:0 0 10px;color:inherit;font:bold 12px Arial;letter-spacing:2px;text-transform:uppercase}
  .site-footer a{display:inline-flex;align-items:center;min-height:44px;margin:0 6px 6px 0;color:inherit}
  .site-footer a:hover{text-decoration:underline}
  .site-footer a:focus{outline:2px solid #14190e;outline-offset:3px}
  .site-footer .footer-brand{font:bold 34px/1 Arial,sans-serif;letter-spacing:-1px;margin-right:24px}

  .site-footer nav a,.site-footer .support-link{border:1px solid #687934;border-radius:24px;padding:0 18px;box-sizing:border-box;justify-content:center;white-space:nowrap;font-weight:600;background:#d5fb75}
  .site-footer .support-link,.site-footer nav a:focus,.site-footer nav a:hover{background:#14190e;color:#d5fb75;text-decoration:none}

  .site-footer .support-pending{display:inline-block;padding:8px 0}
  @media(max-width:700px){.site-footer-inner{display:block}.site-footer nav{margin:18px 0}.site-footer nav a{display:inline-flex;width:48%;margin:0 2% 8px 0}.site-footer .project-links{display:flex;flex-direction:column;align-items:stretch}.site-footer .project-links>a{justify-content:center;margin:0 0 8px}.site-footer .support-link{order:-1;width:100%}}
  @media(max-width:1050px){.search-card{width:48.4%}}
  small{color:#b7b9bf;margin-top:5px;font-weight:400}
  .card:focus,.card:hover:not(:disabled){border-color:#d5fb75;background:#252b1c;color:white}
  nav{text-align:center;margin:24px 0}nav button{margin:6px}#page{margin:0 10px}
  footer{border-top:1px solid #303135;margin:40px 0 0;padding:30px 0 42px}
  footer b{font-size:22px;letter-spacing:-1px;color:#f3f2ee}
  footer span{letter-spacing:0;font:18px Arial,sans-serif}
  @media(min-width:1600px){body{font-size:23px}.steps p{font-size:22px}.label,.tag{font-size:16px}h1{font-size:80px}h2{font-size:35px}h3,form h2{font-size:28px}}
  @media(max-width:1050px){form{width:100%;padding:17px}#search{float:none}.card{width:48.4%}.steps{display:block}.steps article{width:100%;margin-bottom:10px}footer span{display:none}}
  @media(max-width:700px){.hero svg,.motto,.end{display:none}header{height:50px}.brand{font-size:23px}.tag,.label{font-size:11px}h1{font-size:9vw}.hero{padding:26px 0}body{font-size:16px}h2{font-size:24px}.row button,input{padding:13px 10px}.card{padding:7px}.card small{font-size:12px}iframe{height:40vh;min-height:200px}}
  body.cinema{background:black;width:100%;max-width:none;overflow:hidden}
  .cinema header{position:fixed;top:0;left:0;right:0;height:80px;padding:0 3%;background:#0d0e10}
  .cinema header .tag,.cinema #queue,.cinema #status,.cinema #play,.cinema form,.cinema #extra,.cinema footer,.cinema #visual{display:none!important}
  .cinema #watch,.cinema.split #visual{position:fixed;top:80px;bottom:0;left:0;right:0;background:#000;margin:0;padding:0;border:0;border-radius:0}
  .cinema #slot,.cinema #video{height:100%;width:100%;margin:0;min-height:0}
  #bar{display:flex;align-items:center}
  #bar .icon{width:46px;height:46px;padding:0;border-radius:50%}
  #bar .icon svg{margin:0;display:block;margin:auto}
  #bar #count{color:#d5fb75;white-space:nowrap;margin:0 12px 0 20px;font:bold 19px monospace}
  #bar button{font-size:18px;padding:10px 18px;margin-left:12px;border-radius:24px}
  #bar #pause,#bar [aria-pressed=true]{background:#d5fb75;color:#101408;border-color:#d5fb75}
  #bar svg{vertical-align:middle;margin-right:8px}
  .cinema.split #watch{visibility:hidden;pointer-events:none}
  .cinema.split #visual{display:block!important;left:0;top:0}
  .cinema.split header{z-index:5}
  .cinema.split .tools{position:absolute;bottom:0;left:0;right:0;z-index:2;background:rgba(16,17,20,.85)}
  .split #visual .row,.split #stage p,.split #wide{display:none}
  .split #stage{height:100%;display:flex;flex-direction:column}
  .split .tools{padding:8px 0;background:#101114}
  .split #art{flex:1 1 0%;min-height:0;height:0;margin:0;border-radius:0}
  @media(max-width:960px){
    #bar button{font-size:15px;margin-left:4px;padding:10px}
    #effects svg,.cinema .brand sup{display:none}
    .cinema .brand{font-size:0}
    .split #stage button{font-size:14px;padding:8px 5px}
  }
  @media(max-width:600px){
    .cinema header{padding:0 1%}.cinema .brand-icon{margin:0}
    #bar button{font-size:13px;margin:0;padding:9px 5px}
    #bar{flex-wrap:wrap;justify-content:center;max-width:320px;margin:auto}
    #bar .icon{width:32px;height:32px;margin:2px 4px}
    #bar #count{margin:0 6px;font-size:15px}
    #bar #effects,#bar #normal{margin:2px;padding:6px 12px}
  }
  .language-links{display:flex;align-items:center;margin-left:10px}
  .language-links a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;border:1px solid transparent;border-radius:6px;margin-left:4px}

  .language-links a:focus{outline:2px solid #d5fb75}
  .language-links a[aria-current="page"]{background:#d5fb75;color:#14190e}
  .cinema .language-links{display:none}
  @media(max-width:700px){header>.tag{display:none}}
  .cinema.idle,.cinema.idle *{cursor:none!important}
  .cinema.idle header,.cinema.idle .tools{display:none}
  .cinema.idle #watch{top:0}
  .cinema.idle #video{pointer-events:none}
  .cinema.idle.split #visual{top:0}
  </style></head><body>
  <div class="legacy-shell">
  <header><a class="brand" href="/legacy?lang=${locale}"><img class="brand-icon" src="/icon.svg#on-dark" width="38" height="38" alt=""/>baronize<sup>${icon('registered')}</sup></a>
    <span class="tag motto">SOUND. VISION. YOU.</span><span class="tag"><i class="dot"></i>TV LEGACY</span>
    <nav class="language-links" aria-label="${t('Lingua', 'Language')}">
      <a href="${languageHref('it')}" hreflang="it" lang="it" aria-label="Italiano" ${locale === 'it' ? 'aria-current="page"' : ''}>IT</a>
      <a href="${languageHref('en')}" hreflang="en" lang="en" aria-label="English" ${locale === 'en' ? 'aria-current="page"' : ''}>EN</a>
    </nav>
    <div id="bar" hidden>
      <button class="icon" id="cinPrev" aria-label="Precedente" title="Precedente" disabled><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h3v16H4zM20 4L8 12l12 8z"/></svg></button>
      <button class="icon" id="pause" aria-label="Pausa"><svg width="16" height="18" viewBox="0 0 16 18" fill="currentColor" aria-hidden="true"><path id="transport" d="M2 2H6V16H2ZM10 2H14V16H10Z"/></svg></button>
      <button class="icon" id="cinNext" aria-label="Successivo" title="Successivo" disabled><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 4h3v16h-3zM4 4l12 8-12 8z"/></svg></button>
      <span id="count" role="status" hidden></span>
      <button id="effects" aria-pressed="false"><svg width="20" height="18" viewBox="0 0 20 18" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 6v6M6 3v12M10 0v18M14 4v10M18 7v4"/></svg>Visuals</button>
      <button id="normal">Torna alla pagina</button>
    </div></header>
  <section id="watch" ${id?'':'hidden'}>
    <div id="slot">${id ? render`<iframe id="video" title="Video YouTube" allowfullscreen allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" src="${src}"></iframe>` : ''}</div>
    <div id="queue"><span id="queueLabel" role="status"></span>
      <button id="backTrack" disabled>Precedente</button>
      <button id="play" type="button" aria-label="Riproduci" title="Riproduci"><svg width="16" height="18" viewBox="0 0 16 18" fill="currentColor" aria-hidden="true"><path id="queueTransport" d="M2 1L15 9L2 17Z"/></svg></button>
      <button id="forwardTrack" disabled>Successivo</button>
      <button id="single" hidden>Solo questo video</button>
      <button type="button" id="full" hidden><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 7V1H7M13 1H19V7M19 13V19H13M7 19H1V13"/></svg>Modalità cinema</button>
      <a href="/legacy?lang=${locale}" id="close">Chiudi video</a>
    </div>
    <p id="status" role="status"></p>
  </section>
  <section class="hero">
    <div class="label">01 / MUSIC EXPERIENCE</div>
    <h1>La tua musica.<br><em>Un’altra dimensione.</em></h1>
    <svg viewBox="0 0 600 220" aria-hidden="true" fill="none" stroke="#d5fb75">${wave}</svg>
  </section>
  <section id="visual" hidden>
    <div class="row"><button id="visualToggle" aria-expanded="false" aria-controls="stage"><svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 12h16"/><path class="vertical" d="M12 4v16"/></svg>Visualizer</button><span class="tag">AMBIENT / TV</span></div>
    <div id="stage" hidden>
      <div class="tools">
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
  <form id="link" method="get" action="/legacy">
    <input type="hidden" name="lang" value="${locale}">
    <h2><label for="v"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 21l-2 2a6 6 0 01-8-8l6-6a6 6 0 018 0M19 11l2-2a6 6 0 018 8l-6 6a6 6 0 01-8 0M11 21l10-10"/></svg>Link YouTube</label></h2>
    <div class="row"><input id="v" name="v" maxlength="2048" placeholder="Link o ID del video" value="${escapeAttribute(value)}">
    <button id="copyInput" class="copy-link" type="button" aria-label="Copia link YouTube" title="Copia link YouTube" hidden>${copyIcon}</button>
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
    <section class="archive" aria-labelledby="myVideosTitle">
    <h2 id="myVideosTitle">I miei video<span class="end">.</span></h2>
    <p>I video aggiunti da link o ricerca su questo browser.</p>
    <div id="myVideos" aria-live="polite"></div>
    <nav id="myNav" aria-label="Pagine dei miei video" hidden><button id="myPrev">Precedente</button> <span id="myPage"></span> <button id="myNext">Successiva</button></nav>
    </section>
    <section class="archive"><div class="label">02 / LA SELEZIONE DI TUTTI</div>
    <h2>Ultimi video della community<span class="end">.</span></h2>
    <p id="notice" role="status"></p><div id="recent" aria-live="polite"></div>
    <nav><button id="prev">Precedente</button> <span id="page"></span> <button id="next">Successiva</button>
    <button id="refresh">Aggiorna</button></nav></section>
  </div>
  </div>
  <footer class="site-footer"><div class="site-footer-inner">
    <a class="footer-brand" href="/legacy?lang=${locale}"><img class="brand-icon" src="/icon.svg" width="38" height="38" alt=""/>baronize</a>
    <nav aria-label="Condividi Baronize"><b>Condividi Baronize</b>
      ${shareLinks(siteUrl.href, locale).map(platform => render`<a href="${escapeAttribute(platform.url)}" target="_blank" rel="noopener noreferrer" aria-label="Condividi Baronize su ${platform.name}"><svg class="ui-icon" width="17" height="17" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${socialPaths[platform.name]}"/></svg>${platform.name === 'X' ? 'X Twitter' : platform.name}</a>`).join('')}
    </nav>
    <div class="project-links"><a href="${escapeAttribute(repository)}" target="_blank" rel="noopener noreferrer">Repository pubblica ${icon('arrow')}</a>
    ${render`<a class="support-link" href="/tips?tv=1&amp;lang=${locale}">${icon('coffee')} Offrimi un caffè</a>`}
    </div>
  </div></footer>
  <div id="copyStatus" class="copy-status" role="status" aria-live="polite"></div>
  ${/^[A-Za-z0-9+/]{22}==$/.test(nonce) ? `<script nonce="${nonce}">${legacyScript(locale, client)}</script>` : ''}
  ${analyticsMarkup(analyticsId(), nonce, locale, '/legacy')}
  </body></html>`, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
    'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff','Content-Language':locale,'Vary':'Accept-Language'}});
}

// ES5 for the TV browser. The form above also works without client-side JS.
const client = String.raw`
(function(){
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
    var x=new XMLHttpRequest();
    x.open(data?'POST':'GET','/api/youtube/'+path,true);
    x.timeout=20000;
    x.onerror=x.ontimeout=function(){done('Connessione non disponibile. Riprova.');};
    x.onload=function(){
      var body;
      try{body=JSON.parse(x.responseText);}catch(e){done('Risposta non valida. Riprova.');return;}
      done(x.status>=200&&x.status<300?null:(document.documentElement.lang==='it' && body.error)||'Servizio non disponibile.',body);
    };
    if(data)x.setRequestHeader('Content-Type','application/json');
    x.send(data?JSON.stringify(data):null);
  }
  var frame=el('video'), play=el('play'), player, ready=false, pendingPlay=false, loading=false, current=1, serial=0;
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
    var usable=!!list&&items.length>1&&i>=0&&i<items.length;
    trackIndex=usable?i:-1;
    var focused=document.activeElement;
    el('count').hidden=!usable;
    el('count').textContent=usable?(i+1)+' / '+items.length:'';
    el('cinPrev').disabled=el('backTrack').disabled=!usable||i===0;
    el('cinNext').disabled=el('forwardTrack').disabled=!usable||i+1>=items.length;
    if(expanded&&focused&&focused.disabled&&bar.contains(focused))pause.focus();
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
    }catch(e){transport(false);}
  }
  el('cinPrev').onclick=el('backTrack').onclick=function(){move(-1);};
  el('cinNext').onclick=el('forwardTrack').onclick=function(){move(1);};
  el('single').onclick=function(){watch(currentId(),'',true);};
  function attach(){
    var target=frame;
    if(!target||!window.YT||!YT.Player||player)return;
    try{
      player=new YT.Player(target,{events:{
        onReady:function(){
          if(frame!==target)return;
          ready=true;
          if(pendingPlay){pendingPlay=false;togglePlayback();}
          clearTimeout(probe);probe=setTimeout(queueState,2500);
        },
        onAutoplayBlocked:function(){if(frame===target)transport(false);},
        onStateChange:function(e){
          if(frame!==target)return;
          viz.state(e.data);clearTimeout(advance);
          if(e.data!==3)transport(e.data===1);
          if(e.data===1){
            queueState();
            el('status').textContent='';
          }else if(e.data===0){
            var ended=trackIndex;
            advance=setTimeout(function(){
              if(frame!==target)return;
              try{
                if(player.getPlayerState()!==0)return;
                queueState();
                if(ended>=0&&ended===trackIndex&&!el('forwardTrack').disabled){move(1);return;}
              }catch(err){}
            },1600);
          }
        },
        onError:function(e){
          if(frame!==target)return;
          transport(false);
          if(list&&e.data!==153){watch(selected,'',true);return;}
          el('status').textContent='Errore YouTube '+e.data+' · Prova un altro video.';
        }
      }});
    }catch(e){player=null;ready=false;pendingPlay=false;}
  }
  function start(){
    transport(false);
    selected=frame.src.split('/embed/')[1].split('?')[0];
    list=(frame.src.match(/[?&]list=([\w-]+)/)||[])[1]||'';
    trackIndex=-1;
    el('single').hidden=!list;
    el('count').hidden=true;
    el('cinPrev').disabled=el('cinNext').disabled=el('backTrack').disabled=el('forwardTrack').disabled=true;
    el('queueLabel').textContent=list?'Caricamento scaletta…':'Video singolo';
    probe=setTimeout(queueState,7000);
    el('status').textContent='';
    if(window.YT&&YT.Player)attach();
    else if(!loading){
      loading=true;window.onYouTubeIframeAPIReady=function(){loading=false;attach();};
      var api=document.createElement('script');
      api.src='https://www.youtube.com/iframe_api';
      api.onerror=function(){loading=false;pendingPlay=false;};
      document.head.appendChild(api);
    }
  }
  var full=el('full'), expanded=false, oldOverflow='', wasOpen=false, playing=false;
  var bar=el('bar'), effects=el('effects'), pause=el('pause');
  full.hidden=false;
  function transport(state){
    playing=state;
    var label=playing?'Pausa':'Riproduci';
    var icon=playing?'M2 2H6V16H2ZM10 2H14V16H10Z':'M2 1L15 9L2 17Z';
    pause.title=play.title=label;
    pause.setAttribute('aria-label',label);play.setAttribute('aria-label',label);
    el('transport').setAttribute('d',icon);el('queueTransport').setAttribute('d',icon);
  }
  function togglePlayback(){
    if(!frame)return;
    if(!ready){
      if(loading||player)pendingPlay=true;
      else frame.focus();
      return;
    }
    try{if(playing)player.pauseVideo();else player.playVideo();}catch(e){frame.focus();}
  }
  play.onclick=pause.onclick=togglePlayback;
  var idleTimer=0, asleep=false, lastControl=null;
  function hideCinemaBar(){
    if(!expanded||asleep)return;
    var focused=document.activeElement;
    lastControl=bar.contains(focused)||el('stage').contains(focused)?focused:pause;
    // Keep remote key events in this document while the iframe is idle.
    if(frame&&focused===frame)frame.blur();
    asleep=true;
    document.body.classList.add('idle');
  }
  function cinemaInput(e){
    if(!expanded)return;
    clearTimeout(idleTimer);
    idleTimer=setTimeout(hideCinemaBar,10000);
    if(!asleep)return;
    asleep=false;
    document.body.classList.remove('idle');
    if(e&&e.type==='keydown'){
      var code=e.keyCode;
      (lastControl&&!lastControl.disabled?lastControl:pause).focus();
      // The first OK wakes the controls without toggling playback.
      if(code===13||code===32||(code>=37&&code<=40)){
        e.preventDefault();e.stopImmediatePropagation();
      }
    }else if(e&&e.type==='click'){
      e.preventDefault();e.stopImmediatePropagation();
    }
  }
  ['mousemove','pointermove','mousedown','touchstart','click','keydown','wheel'].forEach(function(type){
    document.addEventListener(type,cinemaInput,true);
  });
  function setVisuals(enabled){
    if(enabled&&el('stage').hidden)el('visualToggle').click();
    enabled=enabled&&!el('stage').hidden;
    document.body.className=enabled?'cinema split':'cinema';
    effects.setAttribute('aria-pressed',String(enabled));
    viz.video(!enabled);
    effects.focus();
  }
  effects.onclick=function(){setVisuals(effects.getAttribute('aria-pressed')!=='true');};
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
      if(!expanded)releaseScreen();
    }else if(cinemaOwnsScreen&&!screenElement()){
      cinemaOwnsScreen=false;
      exitFull();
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
  function exitFull(){
    if(!expanded)return;
    expanded=false;clearTimeout(idleTimer);asleep=false;lastControl=null;
    if(cinemaOwnsScreen)releaseScreen();
    document.body.className='';bar.hidden=true;
    document.documentElement.style.overflow=oldOverflow;
    if(!wasOpen&&!el('stage').hidden)el('visualToggle').click();
    viz.video(false);
    full.focus();
  }
  el('normal').onclick=exitFull;
  document.querySelector('.brand').onclick=function(e){if(expanded){e.preventDefault();exitFull();}};
  document.addEventListener('keydown',function(e){
    var k=e.keyCode;
    if(frame&&(k===10252||k===415||k===19)){
      e.preventDefault();
      if(k===10252||(k===415&&!playing)||(k===19&&playing))togglePlayback();
      return;
    }
    if(!expanded)return;
    if(k===27||k===10009||k===461||k===8){e.preventDefault();exitFull();return;}
    if(k===38&&el('stage').contains(e.target)){effects.focus();e.preventDefault();return;}
    if(!bar.contains(e.target))return;
    if(k===37||k===39){
      var keys=[el('cinPrev'),pause,el('cinNext'),effects,el('normal')].filter(function(b){return !b.disabled;});
      keys[(keys.indexOf(e.target)+(k===37?-1:1)+keys.length)%keys.length].focus();
      e.preventDefault();
    }else if(k===40){
      if(effects.getAttribute('aria-pressed')==='true')el('scenePicker').focus();
      else frame.focus();
      e.preventDefault();
    }
  });
  full.onclick=function(){
    if(!frame||expanded)return;
    wasOpen=!el('stage').hidden;
    oldOverflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    expanded=true;bar.hidden=false;
    enterScreen();
    setVisuals(false);
    cinemaInput();
    try{transport(player.getPlayerState()===1);}catch(e){transport(playing);}
    pause.focus();
  };
  // With a loaded player, keep the TV switch available in visual fullscreen.
  var artOnly=el('wide').onclick;
  el('wide').onclick=function(){
    if(!frame)return artOnly.call(this);
    full.click();
    if(expanded)setVisuals(true);
  };
  function clear(){
    viz.state(1);
    if(expanded)exitFull();
    clearTimeout(advance);clearTimeout(probe);frame=null;ready=false;pendingPlay=false;
    try{if(player&&player.destroy)player.destroy();}catch(e){}
    player=null;el('slot').textContent='';el('watch').hidden=true;
  }
  el('close').onclick=function(e){e.preventDefault();clear();el('v').focus();};
  function watch(id,raw,single,remember){
    var suffix=single?'':options(id,raw||'');
    clear();el('invalid').hidden=true;el('watch').hidden=false;
    frame=document.createElement('iframe');frame.id='video';frame.title='Video YouTube';
    frame.setAttribute('allowfullscreen','');
    frame.setAttribute('allow','autoplay; encrypted-media; fullscreen');
    frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
    frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&controls=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.protocol+'//'+location.host)+suffix;
    el('slot').appendChild(frame);window.scrollTo(0,0);start();play.focus();
    if(single)return;
    var link=historyLink(id,suffix);
    if(remember)saveMyVideo(link);
    request('recent',{link:link},function(error){
      el('notice').textContent=error?'Archivio non aggiornato.':'';
      if(!error)recent(1);
    });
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
  el('link').onsubmit=function(e){
    var value=el('v').value.trim(), id=value?parse(value):'${sample}';
    if(!id)return;
    e.preventDefault();watch(id,value,false,!!value);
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
  }
  function myVideos(page){
    var pages=Math.max(1,Math.ceil(myItems.length/pageSize));
    myPage=Math.max(1,Math.min(pages,page));
    renderCards(el('myVideos'),myItems.slice((myPage-1)*pageSize,myPage*pageSize),'Nessun video personale.');
    el('myNav').hidden=pages===1;
    el('myPage').textContent='Pagina '+myPage+' di '+pages;
    el('myPrev').disabled=myPage<=1;el('myNext').disabled=myPage>=pages;
  }
  function card(box,item,fromSearch,missing){
    var id=parse(item.videoId||item.link||'');
    if(!id)return;
    var button=document.createElement('button'),img=document.createElement('img');
    var title=document.createElement('span'),sub=document.createElement('small');
    button.type='button';button.className='card';img.alt='';
    img.src='https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';
    img.onerror=function(){img.hidden=true;};
    if(item.title)titles[id]=item.title;
    title.innerHTML=${JSON.stringify(icon('play'))};
    var label=document.createTextNode(titles[id]||'Video YouTube');
    title.appendChild(label);
    if(!titles[id]){
      if(!missing[id])missing[id]=[];
      missing[id].push(label);
    }
    sub.textContent=item.channel||new Date(item.addedAt).toLocaleString('it-IT');
    var thumb=document.createElement('i');thumb.className='thumbnail';thumb.appendChild(img);
    button.appendChild(thumb);button.appendChild(title);button.appendChild(sub);
    button.onclick=function(){watch(id,item.link,false,fromSearch);};
    if(fromSearch){
      var row=document.createElement('div'),copy=document.createElement('button');
      row.className='search-card';
      copy.type='button';copy.className='copy-link';copy.innerHTML=${JSON.stringify(copyIcon)};
      copy.title='Copia link YouTube';
      copy.setAttribute('aria-label','Copia link di '+title.textContent);
      copy.onclick=function(){copyLink('https://www.youtube.com/watch?v='+id,copy);};
      row.appendChild(button);row.appendChild(copy);box.appendChild(row);
    }else box.appendChild(button);
  }
  function renderCards(box,items,message,fromSearch){
    var missing=Object.create(null);
    box.textContent='';items.forEach(function(item){card(box,item,fromSearch,missing);});
    if(!box.firstChild)box.textContent=message;
    var ids=Object.keys(missing);
    if(ids.length)request('titles?ids='+encodeURIComponent(ids.join(',')),null,function(error,data){
      if(error||!data.titles)return;
      ids.forEach(function(id){
        if(typeof data.titles[id]!=='string')return;
        titles[id]=data.titles[id];
        missing[id].forEach(function(title){title.textContent=titles[id];});
      });
    });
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
      renderCards(box,data.results,'Nessun risultato.',true);
      var first=box.querySelector('.card');
      if(first)first.focus();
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
  el('visual').hidden=false;el('extra').hidden=false;
  if(frame)start();
  myVideos(1);
  recent(1);
})();
`;
