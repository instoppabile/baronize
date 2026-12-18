import assert from 'node:assert/strict';
import {GET} from './app/legacy/route.ts';
import {readFileSync} from 'node:fs';
const html = query => GET(new Request('https://example.org/legacy'+query)).text();
const home=await html('');
assert(!home.includes('<iframe') && !home.includes('<script'));
assert(home.includes('href="https://www.youtube.com/watch?v=DlhWPVJNAOo"'));
for(const v of ['', 'DlhWPVJNAOo','https://youtu.be/DlhWPVJNAOo?si=test','https://www.youtube.com/watch?v=DlhWPVJNAOo','youtube.com/shorts/DlhWPVJNAOo'])
{
  const q = '?v='+encodeURIComponent(v);
  const response = GET(new Request('https://example.org/legacy'+q));
  assert.equal(response.status,303);
  assert.equal(response.headers.get('location'),'https://www.youtube.com/watch?v=DlhWPVJNAOo');
  for(const [mode, host] of [['standard','www.youtube.com'],['privacy','www.youtube-nocookie.com']]){
    const page=await html(q+'&mode='+mode);
    assert(page.includes('https://'+host+'/embed/DlhWPVJNAOo?'));
    assert(page.includes('https://www.youtube.com/watch?v=DlhWPVJNAOo'));
  }
}
for(const v of ['youtube.com.evil/watch?v=DlhWPVJNAOo','<script>','javascript:alert(1)'])
  assert((await html('?v='+encodeURIComponent(v))).includes('Link non valido'));
// Test del ramo di redirect con dipendenze simulate.
const source=readFileSync('proxy.ts','utf8');
const run=new Function('request','NextResponse',source.slice(source.indexOf('  const ua'),source.indexOf('  const nonce')));
for (const [ua,path,expected] of [['SmartTV Tizen 2.4','/',true],['SMART-TV Tizen 3.0','/',true],['Samsung Tizen 4.0','/',true],['SmartTV Tizen 4.0','/iptv',false],['SmartTV Tizen 4.0','/legacy',false],['Chrome/130','/',false],['SmartTV Tizen 6.0','/',false]]) {
 const res=run({headers:{get:()=>ua},method:'GET',nextUrl:{pathname:path,clone:()=>new URL('https://example.org/')}},{redirect:(url,s)=>Response.redirect(url,s).status===307?{url,headers:new Headers()}:null});
 assert.equal(res?.url.pathname==='/legacy',expected);
}
console.log('OK: pagina, video, input e redirect simulati');
const testPage=await GET(new Request('https://example.org/legacy?mode=test&v=M7lc1UVf-VE',{headers:{'x-nonce':'abcdefghijklmnopqrstuv=='}})).text();
assert(testPage.includes('enablejsapi=1') && testPage.includes('autoplay=0'));
assert(!(await html('?mode=standard&v=')).includes('<script'));
assert(!(await html('?mode=test&v=')).includes('<script'));
const runTest=new Function('document','window','setTimeout','YT',testPage.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1]);
const label={}, win={};
let timeout, events;
runTest({getElementById:()=>label,createElement:()=>({}),head:{appendChild(){}}},win,cb=>{timeout=cb},{Player:function(id,config){events=config.events}});
timeout();assert.match(label.textContent,/T1/);
win.onYouTubeIframeAPIReady();timeout();assert.match(label.textContent,/T2/);
events.onReady();assert.match(label.textContent,/T3/);
events.onStateChange({data:1});assert.match(label.textContent,/T4/);
events.onError({data:153});timeout();assert.match(label.textContent,/153/);
console.log('OK: diagnostica simulata');
const config=(await import('./next.config.mjs')).default;
const rules=(await config.headers()).filter(rule=>rule.headers.some(h=>h.key==='Referrer-Policy'));
for(const path of ['/','/admin','/iptv','/legacy','/legacy/','/legacy-other','/api/youtube/search']){
  const matching=rules.filter(rule=>new RegExp('^'+rule.source+'/?$').test(path));
  assert.equal(matching.length,1,path);
  assert.equal(matching[0].headers[0].value, /^\/legacy\/?$/.test(path)?'strict-origin-when-cross-origin':'no-referrer');
}
for(const mode of ['standard','privacy','test']){
  const res=GET(new Request('https://baronize.pages.dev/legacy?v=DlhWPVJNAOo&mode='+mode));
  assert.equal(res.headers.get('referrer-policy'),'strict-origin-when-cross-origin');
  assert.match(await res.text(),/iframe [^>]+referrerpolicy="strict-origin-when-cross-origin"/);
}
console.log('OK: policy e iframe Legacy');
