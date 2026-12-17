import { createHmac, randomBytes } from 'node:crypto';
import { allowedURL, readBounded, upstream } from './network.ts';
export type Channel={id:string;name:string;group:string;format:'hls'|'ts'|'mp4';url:string};
declare global {var baronizeChannelKey:Buffer|undefined;}
function displayName(info:string){let quoted=false;for(let i=0;i<info.length;i++){if(info[i]==='"')quoted=!quoted;else if(info[i]===','&&!quoted)return info.slice(i+1).trim();}return '';}
export function parsePlaylist(text:string,base:string):Channel[] {
  if(!text.trimStart().startsWith('#EXTM3U')||/#EXT-X-(?:TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/.test(text))throw Error('Expected channel playlist');
  const channels:Channel[]=[];let info='';
  for(const raw of text.split(/\r?\n/)){const line=raw.trim();if(line.startsWith('#EXTINF:')){info=line;continue;}if(!line||line.startsWith('#'))continue;
    if(!info)continue;
    try {const url=allowedURL(new URL(line,base).href).href;const name=displayName(info)||'Canale';const group=info.match(/group-title="([^"]*)"/)?.[1]||'Generali';
      const path=new URL(url).pathname.toLowerCase();const override=process.env.IPTV_CHANNEL_FORMAT;const format=override==='hls'||override==='ts'?override:path.endsWith('.m3u8')?'hls':path.endsWith('.mp4')?'mp4':'ts';
      const id=createHmac('sha256',globalThis.baronizeChannelKey??=randomBytes(32)).update(url).digest('hex').slice(0,24);if(!channels.some(c=>c.id===id))channels.push({id,name:name.slice(0,150),group:group.slice(0,100),format,url});
    }catch{/* Unapproved provider origins are never exposed to the client. */}info='';if(channels.length>=5000)break;
  }if(!channels.length)throw Error('No approved channels');return channels;
}
type PlaylistState={channels:Channel[];expires:number;loading?:Promise<Channel[]>};
declare global {var baronizePlaylist:PlaylistState|undefined;}
export async function channels():Promise<Channel[]> {
  const state=globalThis.baronizePlaylist??= {channels:[],expires:0};if(state.expires>Date.now())return state.channels;if(state.loading)return state.loading;
  state.loading=(async()=>{const signal=AbortSignal.timeout(20000);const {response,url}=await upstream(process.env.IPTV_PLAYLIST_URL??'',signal);const data=await readBounded(response,8*1024*1024);const items=parsePlaylist(data.toString('utf8'),url);state.channels=items;state.expires=Date.now()+300000;return items;})();try{return await state.loading;}finally{state.loading=undefined;}
}
