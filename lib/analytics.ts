import type { Locale } from './locale.ts';

export function analyticsId() {
  const value = process.env.GA_MEASUREMENT_ID?.trim();
  return value && /^G-[A-Z0-9]{4,24}$/.test(value) ? value : undefined;
}

export function analyticsPage(path: string) {
  return path === '/it' || path === '/en' || path === '/legacy';
}

export const analyticsOrigins = ' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com';

export function analyticsMarkup(id: string | undefined, nonce: string, locale: Locale, path: string) {
  if (!id || !/^G-[A-Z0-9]{4,24}$/.test(id) || !/^[A-Za-z0-9+/]{22}==$/.test(nonce) || !analyticsPage(path)) return '';
  const labels = locale === 'it' ? {
    settings: 'Preferenze statistiche', title: 'Statistiche di utilizzo',
    description: 'Se accetti, Google Analytics misura le visite a Baronize. Puoi cambiare scelta in qualsiasi momento.',
    reject: 'Rifiuta', accept: 'Accetta',
  } : {
    settings: 'Analytics preferences', title: 'Usage analytics',
    description: 'If you accept, Google Analytics measures visits to Baronize. You can change your choice at any time.',
    reject: 'Decline', accept: 'Accept',
  };
  return `<style>
    .analytics-settings{background:#d5fb75;color:#14190e;padding:0 20px 12px;text-align:center}
    .analytics-settings button,.analytics-panel button{font:inherit;min-height:44px;padding:4px 12px;border:1px solid currentColor;border-radius:6px;cursor:pointer}
    .analytics-settings button{font-size:13px;background:transparent;color:inherit}
    .analytics-panel{position:fixed;left:16px;right:16px;bottom:16px;max-width:480px;margin:auto;z-index:1000;padding:16px;border:1px solid #485338;border-radius:10px;background:#171b14;color:#f5f6ef;font:15px/1.5 Arial,sans-serif}
    .analytics-panel[hidden],.analytics-settings[hidden],.cinema .analytics-panel{display:none!important}
    .analytics-panel p{margin:8px 0 12px}
    .analytics-panel button{margin:4px 8px 0 0;background:#171b14;color:#f5f6ef}
    .analytics-panel button:last-child{background:#d5fb75;color:#14190e}
    .analytics-panel button:focus,.analytics-settings button:focus{outline:2px solid currentColor;outline-offset:3px}
  </style>
  <div class="analytics-settings" id="analytics-settings" hidden>
    <button id="analytics-preferences" type="button" aria-controls="analytics-panel" aria-expanded="false">${labels.settings}</button>
  </div>
  <section class="analytics-panel" id="analytics-panel" aria-labelledby="analytics-title" hidden>
    <strong id="analytics-title">${labels.title}</strong>
    <p>${labels.description}</p>
    <button id="analytics-reject" type="button">${labels.reject}</button>
    <button id="analytics-accept" type="button">${labels.accept}</button>
  </section>
  <script nonce="${nonce}">${analyticsScript(id, nonce, path)}</script>`;
}

function analyticsScript(id: string, nonce: string, path: string) {
  // Keep the consent controls usable on older TV browsers even if Google's tag cannot run there.
  return `(function(){
    var id=${JSON.stringify(id)}, key='baronize:analytics-consent', disable='ga-disable-'+id;
    var panel=document.getElementById('analytics-panel'), preferences=document.getElementById('analytics-preferences');
    var reject=document.getElementById('analytics-reject'), loaded=false, choice, openedManually=false;
    function show(open){
      panel.hidden=!open;
      preferences.setAttribute('aria-expanded',open?'true':'false');
    }
    function start(){
      window[disable]=false;
      if(loaded)return;
      loaded=true;
      window.dataLayer=window.dataLayer||[];
      function gtag(){window.dataLayer.push(arguments);}
      gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      gtag('consent','update',{analytics_storage:'granted'});
      gtag('js',new Date());
      gtag('config',id,{
        send_page_view:false,
        allow_google_signals:false,
        allow_ad_personalization_signals:false,
        cookie_domain:'none',
        page_location:location.protocol+'//'+location.host+${JSON.stringify(path)},
        page_referrer:'',
        page_title:document.title
      });
      gtag('event','page_view',{send_to:id});
      var tag=document.createElement('script');
      tag.async=true;
      tag.setAttribute('nonce',${JSON.stringify(nonce)});
      tag.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);
      document.head.appendChild(tag);
    }
    function stop(){
      window[disable]=true;
      if(!loaded)return;
      var expired='=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Path=/';
      document.cookie='_ga'+expired;
      document.cookie='_ga_'+id.slice(2)+expired;
    }
    function choose(accepted){
      try{localStorage.setItem(key,accepted?'accepted':'rejected');}catch(e){}
      if(accepted)start();
      else stop();
      show(false);
      if(openedManually){preferences.focus();openedManually=false;}
    }
    try{choice=localStorage.getItem(key);}catch(e){}
    document.getElementById('analytics-settings').hidden=false;
    preferences.onclick=function(){
      openedManually=panel.hidden;
      show(openedManually);
      if(openedManually)reject.focus();
    };
    reject.onclick=function(){choose(false);};
    document.getElementById('analytics-accept').onclick=function(){choose(true);};
    window.addEventListener('storage',function(event){
      if(event.key===key && event.newValue==='rejected'){stop();show(false);}
    });
    if(choice==='accepted')start();
    else if(choice!=='rejected')show(true);
  })();`;
}
