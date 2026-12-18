import assert from 'node:assert/strict';
import {GET} from './app/legacy/route.ts';
import {readFileSync} from 'node:fs';
import {browserLocale, isLocale} from './lib/locale.ts';
const html = query => GET(new Request('https://example.org/legacy'+query,{headers:{'accept-language':'it-IT'}})).text();
const home=await html('');
assert(!home.includes('<iframe') && !home.includes('<script'));
for(const v of ['', 'DlhWPVJNAOo','https://youtu.be/DlhWPVJNAOo?si=test','https://www.youtube.com/watch?v=DlhWPVJNAOo','youtube.com/shorts/DlhWPVJNAOo'])
{
  const q = '?v='+encodeURIComponent(v);
  const response = GET(new Request('https://example.org/legacy'+q));
  assert.equal(response.status,200);
  const page=await response.text();
  assert(page.includes("https://www.youtube-nocookie.com/embed/DlhWPVJNAOo?autoplay=1"));
  assert(!page.includes("www.youtube.com/embed/"));
}
for(const v of ['youtube.com.evil/watch?v=DlhWPVJNAOo','<script>','javascript:alert(1)'])
  assert((await html('?v='+encodeURIComponent(v))).includes('Link non valido'));
// Test del ramo di redirect con dipendenze simulate.
const source=readFileSync('proxy.ts','utf8');
const run=new Function('request','NextResponse','isLocale',source.slice(source.indexOf('  const ua'),source.indexOf('  const nonce')));
for (const [ua,path,expected] of [['SmartTV Tizen 2.4','/',true],['SMART-TV Tizen 3.0','/',true],['Samsung Tizen 4.0','/',true],['SmartTV Tizen 4.0','/iptv',false],['SmartTV Tizen 4.0','/legacy',false],['Chrome/130','/',false],['SmartTV Tizen 6.0','/',false]]) {
 const res=run({headers:{get:()=>ua},method:'GET',nextUrl:{pathname:path,clone:()=>new URL('https://example.org/')}},{redirect:(url,s)=>Response.redirect(url,s).status===307?{url,headers:new Headers()}:null},isLocale);
 assert.equal(res?.url.pathname==='/legacy',expected);
}
assert.equal(browserLocale('en-US;q=0.8,it-IT;q=1'), 'it');
assert.equal(browserLocale('fr-FR,en;q=0.9,it;q=0.7'), 'en');
assert.equal(browserLocale('it;q=0'), 'en');
assert.equal(browserLocale(null), 'en');
const english = await GET(new Request('https://example.org/legacy?lang=en&v=DlhWPVJNAOo', {
 headers: {'accept-language':'it-IT','x-nonce':'abcdefghijklmnopqrstuv=='}
})).text();
assert(english.includes('<html lang="en">') && english.includes('Copy YouTube link'));
assert(english.includes('/legacy?lang=it&amp;v=DlhWPVJNAOo'));
assert(english.includes('https://baronize.pages.dev/en'));
assert.match(english, /<section id="watch" [^>]*>\s*<div id="slot">/);
assert.match(english, /id="backTrack"[^\n]*\n\s*<button id="play"[^\n]+aria-label="Play"[^\n]*\n\s*<button id="forwardTrack"/);
new Function(english.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1]);
console.log('OK: pagina, video, input e redirect simulati');
const testPage=await GET(new Request('https://example.org/legacy?mode=standard&v=M7lc1UVf-VE',{headers:{'x-nonce':'abcdefghijklmnopqrstuv=='}})).text();
assert(testPage.includes('enablejsapi=1') && testPage.includes('autoplay=1'));
assert(!testPage.includes('www.youtube.com/embed/'));
assert(testPage.includes('referrerpolicy="strict-origin-when-cross-origin"'));
assert(testPage.includes('onAutoplayBlocked')&&testPage.includes('recent?page='));
new Function(testPage.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1]);
console.log('OK: autoplay, ricerca, archivio e player no-cookie');
assert((await html('?v=')).includes('list=RDDlhWPVJNAOo&amp;listType=playlist&amp;start_radio=1'));
assert((await html('?v='+encodeURIComponent('https://youtu.be/DlhWPVJNAOo?list=PLabc&start_radio=0'))).includes('list=PLabc&amp;listType=playlist&amp;start_radio=0'));
assert(!(await html('?v=DlhWPVJNAOo&single=1')).includes('list='));
console.log('OK: Mix, playlist e singolo');
