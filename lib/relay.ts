import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { allowedURL, readBounded, upstream } from './network.ts';
import type { Session, PrivateStore } from './security.ts';

type Entry={data:Buffer;type:string;url:string;expires:number};
type Hub={controller:AbortController;subscribers:Map<ReadableStreamDefaultController<Uint8Array>,()=>void>;started:boolean};
type RelayState={key:Buffer;cache:Map<string,Entry>;pending:Map<string,Promise<Entry>>;hubs:Map<string,Hub>;bytes:number};
declare global {var baronizeRelay:RelayState|undefined;}
const state=():RelayState=>{if(!globalThis.baronizeRelay){const s:RelayState={key:randomBytes(32),cache:new Map(),pending:new Map(),hubs:new Map(),bytes:0};globalThis.baronizeRelay=s;const timer=setInterval(()=>{for(const [key,value] of s.cache)if(value.expires<=Date.now()){s.cache.delete(key);s.bytes-=value.data.length;}},5000);timer.unref();}return globalThis.baronizeRelay;};
const byteLimit=()=>Math.min(512,Math.max(16,Number(process.env.RELAY_RAM_MB)||128))*1024*1024;
export function sealResource(url:string,session:Session,channel:string) {allowedURL(url);const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',state().key,iv);const encrypted=Buffer.concat([cipher.update(JSON.stringify({u:url,s:session.id,e:session.expires,c:channel})),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64url');}
export function openResource(value:string,session:Session) {if(value.length>16000)throw Error('Invalid resource');const data=Buffer.from(value,'base64url');const decipher=createDecipheriv('aes-256-gcm',state().key,data.subarray(0,12));decipher.setAuthTag(data.subarray(12,28));const p=JSON.parse(Buffer.concat([decipher.update(data.subarray(28)),decipher.final()]).toString('utf8'));if(p.s!==session.id||p.e<Date.now()||typeof p.u!=='string'||typeof p.c!=='string')throw Error('Invalid resource');return {url:allowedURL(p.u).href,channel:p.c as string};}
export function rewriteManifest(text:string,base:string,session:Session,channel:string) {
  if(!text.trimStart().startsWith('#EXTM3U')||text.includes('#EXT-X-DEFINE')||text.includes('#EXT-X-CONTENT-STEERING'))throw Error('Unsupported manifest');
  const local=(raw:string)=>`/api/iptv/resource/${sealResource(new URL(raw,base).href,session,channel)}`;
  return text.split(/\r?\n/).map(line=>{
    if(!line.trim())return line;
    if(line.startsWith('#'))return line.replace(/URI="([^"]*)"/g,(_match,uri:string)=>`URI="${local(uri)}"`);
    return local(line.trim());
  }).join('\n');
}
export async function cachedResource(url:string,connect:typeof upstream=upstream):Promise<Entry> {
  const s=state();const now=Date.now();for(const [k,v] of s.cache)if(v.expires<=now){s.cache.delete(k);s.bytes-=v.data.length;}
  const found=s.cache.get(url);if(found)return found;if(s.pending.has(url))return s.pending.get(url)!;if(s.pending.size>=8)throw Error('Relay busy');
  const task=(async()=>{
    const {response,url:finalURL}=await connect(url,AbortSignal.timeout(25000));const type=String(response.headers['content-type']??'application/octet-stream');
    const data=await readBounded(response,16*1024*1024);const manifest=data.subarray(0,16).toString('utf8').trimStart().startsWith('#EXTM3U');
    if(manifest&&data.length>2*1024*1024)throw Error('Manifest too large');
    const entry={data,type,url:finalURL,expires:Date.now()+(manifest?1000:60000)};
    while(s.bytes+data.length>byteLimit()&&s.cache.size){const key=s.cache.keys().next().value!;s.bytes-=s.cache.get(key)!.data.length;s.cache.delete(key);}
    s.cache.set(url,entry);s.bytes+=data.length;return entry;
  })();s.pending.set(url,task);try{return await task;}finally{s.pending.delete(url);}
}
export function attachRequest(db:PrivateStore,session:Session,signal:AbortSignal) {
  if(session.requests.size>=32)throw Error('Too many requests');const abort=new AbortController();const onAbort=()=>abort.abort();signal.addEventListener('abort',onAbort,{once:true});if(signal.aborted)abort.abort();session.requests.add(abort);
  return {abort,release:()=>{signal.removeEventListener('abort',onAbort);session.requests.delete(abort);},valid:()=>!!db.getSession(session.id,false)};
}
// MPEG-TS live fan-out: one provider connection per URL; a bounded queue per viewer.
export function liveRelay(url:string,signal:AbortSignal,connect:typeof upstream=upstream):ReadableStream<Uint8Array> {
  allowedURL(url);const s=state();let hub=s.hubs.get(url);
  if(!hub){if(s.hubs.size>=Math.min(32,Number(process.env.MAX_LIVE_CHANNELS)||8))throw Error('Channel capacity');hub={controller:new AbortController(),subscribers:new Map(),started:false};s.hubs.set(url,hub);}
  const current=hub;let detach:(()=>void)|undefined;if(current.subscribers.size>=50)throw Error('Viewer capacity');
  return new ReadableStream<Uint8Array>({
    start(controller){
      const leave=()=>{signal.removeEventListener('abort',ended);current.subscribers.delete(controller);if(!current.subscribers.size){current.controller.abort();if(s.hubs.get(url)===current)s.hubs.delete(url);}};
      const ended=()=>{leave();try{controller.close();}catch{}};
      detach=leave;current.subscribers.set(controller,leave);signal.addEventListener('abort',ended,{once:true});if(signal.aborted){ended();return;}
      if(current.started)return;current.started=true;
      void (async()=>{
        try {const {response}=await connect(url,current.controller.signal);for await(const value of response){const chunk=Buffer.from(value);for(const [viewer,cleanup] of current.subscribers){if((viewer.desiredSize??0)<chunk.length){cleanup();try{viewer.error(new Error('Slow viewer'));}catch{}}else{viewer.enqueue(new Uint8Array(chunk));}}if(!current.subscribers.size)break;}}
        catch{/* Provider failures are not logged or exposed. */}
        finally{for(const [viewer,cleanup] of current.subscribers){cleanup();try{viewer.close();}catch{}}if(s.hubs.get(url)===current)s.hubs.delete(url);current.controller.abort();}
      })();
    },
    cancel(){detach?.();}
  },{highWaterMark:2*1024*1024,size:chunk=>chunk.byteLength});
}
