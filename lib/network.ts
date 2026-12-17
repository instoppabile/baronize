import http from 'node:http';
import https from 'node:https';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { IncomingMessage } from 'node:http';
import type { TcpNetConnectOpts } from 'node:net';

export function publicIP(ip:string):boolean {
  if(isIP(ip)===4){const [a,b]=ip.split('.').map(Number);return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===2)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51)||a===203&&b===0);}
  // Use only globally routable unicast IPv6. Reject mapped, translation,
  // documentation, transition and non-global ranges rather than guessing.
  const s=ip.toLowerCase();return isIP(ip)===6&&/^[23]/.test(s)&&!s.startsWith('2001:')&&!s.startsWith('2002:')&&!s.startsWith('3fff:');
}
export function allowedURL(raw:string):URL {
  const u=new URL(raw);const root=new URL(process.env.IPTV_PLAYLIST_URL??'');
  const origins=[root.origin,...(process.env.IPTV_ALLOWED_ORIGINS??'').split(',').map(s=>s.trim()).filter(Boolean)];
  if(!origins.includes(u.origin)||u.username||u.password||u.hash||!['https:','http:'].includes(u.protocol)||u.protocol==='http:'&&process.env.IPTV_ALLOW_HTTP!=='true')throw Error('Upstream not allowed');return u;
}
export async function upstream(raw:string,signal:AbortSignal,redirects=0):Promise<{response:IncomingMessage;url:string}> {
  if(signal.aborted)throw Error('Cancelled');const u=allowedURL(raw);const hostname=u.hostname.replace(/^\[|\]$/g,'');
  const addresses=await lookup(hostname,{all:true});if(!addresses.length||addresses.some(a=>!publicIP(a.address)))throw Error('Unsafe upstream');
  const address=addresses[0];
  const response=await new Promise<IncomingMessage>((resolve,reject)=>{
    const transport=u.protocol==='https:'?https:http;
    // Node forwards this socket option, but HTTP RequestOptions omits it.
    const options:http.RequestOptions & Pick<TcpNetConnectOpts,'autoSelectFamily'>={method:'GET',signal,agent:false,autoSelectFamily:false,family:address.family,headers:{'Accept-Encoding':'identity','User-Agent':'Baronize-Relay/1.0'},lookup:(_host,_options,callback)=>callback(null,address.address,address.family)};
    const req=transport.request(u,options,resolve);
    req.setTimeout(20000,()=>req.destroy(new Error('Timeout')));req.on('error',()=>reject(new Error('Upstream unavailable')));req.end();
  });
  if([301,302,303,307,308].includes(response.statusCode??0)){const target=response.headers.location;response.destroy();if(!target||redirects>=4)throw Error('Redirect rejected');return upstream(new URL(target,u).href,signal,redirects+1);}
  if(response.statusCode!==200){response.destroy();throw Error('Upstream unavailable');}
  return {response,url:u.href};
}
export async function readBounded(response:IncomingMessage,limit:number) {const chunks:Buffer[]=[];let size=0;try{for await(const chunk of response){const b=Buffer.from(chunk);size+=b.length;if(size>limit)throw Error('Upstream too large');chunks.push(b);}return Buffer.concat(chunks);}catch{response.destroy();throw Error('Upstream read failed');}}
