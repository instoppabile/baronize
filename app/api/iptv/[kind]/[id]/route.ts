import { auth, json, privateHeaders } from '../../../../../lib/http.ts';
import { channels } from '../../../../../lib/playlist.ts';
import { attachRequest, cachedResource, liveRelay, openResource, rewriteManifest } from '../../../../../lib/relay.ts';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{kind:string;id:string}>}) {
  let release:(()=>void)|undefined;
  try {
    const {db,session}=await auth();if(!session)return json({error:'Accesso negato'},401);
    if(request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Accesso negato'},403);
    const {kind,id}=await params;let url:string;let format='hls';let channelId=id;
    if(kind==='play'){const channel=(await channels()).find(c=>c.id===id);if(!channel)return json({error:'Canale non trovato'},404);url=channel.url;format=channel.format;}
    else if(kind==='resource'){const resource=openResource(id,session);url=resource.url;channelId=resource.channel;}else return json({error:'Non trovato'},404);
    if(!db.allowChannel(session,channelId,Math.min(9,Math.max(1,Number(process.env.MAX_PARALLEL_CHANNELS)||4))))return json({error:'Limite canali simultanei raggiunto'},429);
    if(format==='mp4')return json({error:'Sono supportati solo canali live HLS e MPEG-TS'},415);
    const tracked=attachRequest(db,session,request.signal);release=tracked.release;
    if(format==='ts') {
      const source=liveRelay(url,tracked.abort.signal);const reader=source.getReader();
      const heartbeat=setInterval(()=>{if(!tracked.valid())tracked.abort.abort();else session.channels.set(channelId,Date.now()+45000);},15000);heartbeat.unref();
      const done=()=>{clearInterval(heartbeat);tracked.release();};release=undefined;
      const data=new ReadableStream<Uint8Array>({async pull(controller){try{const chunk=await reader.read();if(chunk.done){done();controller.close();}else controller.enqueue(chunk.value);}catch{done();controller.error(new Error('Stream interrotto'));}},async cancel(){tracked.abort.abort();await reader.cancel();done();}});
      return new Response(data,{headers:{...privateHeaders,'Content-Type':'video/mp2t','X-Accel-Buffering':'no'}});
    }
    const entry=await cachedResource(url);if(!tracked.valid()||tracked.abort.signal.aborted)throw Error();
    const isManifest=entry.data.subarray(0,16).toString('utf8').trimStart().startsWith('#EXTM3U');
    if(isManifest)return new Response(rewriteManifest(entry.data.toString('utf8'),entry.url,session,channelId),{headers:{...privateHeaders,'Content-Type':'application/vnd.apple.mpegurl'}});
    const range=request.headers.get('range');if(range){const match=range.match(/^bytes=(\d+)-(\d*)$/);if(!match)return new Response(null,{status:416,headers:privateHeaders});const start=Number(match[1]),end=match[2]?Math.min(Number(match[2]),entry.data.length-1):entry.data.length-1;if(start>end||start>=entry.data.length)return new Response(null,{status:416,headers:privateHeaders});return new Response(new Uint8Array(entry.data.subarray(start,end+1)),{status:206,headers:{...privateHeaders,'Content-Type':'application/octet-stream','Content-Range':`bytes ${start}-${end}/${entry.data.length}`,'Accept-Ranges':'bytes'}});}
    return new Response(new Uint8Array(entry.data),{headers:{...privateHeaders,'Content-Type':entry.type.startsWith('video/')||entry.type.startsWith('audio/')?entry.type:'application/octet-stream'}});
  }catch{return json({error:'Stream non disponibile'},502);}finally{release?.();}
}
