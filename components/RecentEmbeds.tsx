'use client';
import { useEffect, useState } from 'react';
import { youtubeSource, type YouTubeSource } from '../lib/youtube.ts';
import type { EmbedEntry } from '../lib/youtube-history.ts';
type Page = { items: EmbedEntry[]; page: number; pages: number; total: number };
export default function RecentEmbeds({ version, onSelect }: { version: number; onSelect(source: YouTubeSource): void }) {
  const [page,setPage]=useState(1),[data,setData]=useState<Page>({items:[],page:1,pages:1,total:0}),[error,setError]=useState(''),[busy,setBusy]=useState(true);
  useEffect(()=>{setPage(1);},[version]);
  useEffect(()=>{
    const abort=new AbortController();
    async function refresh(){
      try {
        const response=await fetch('/api/youtube/recent?page='+page,{signal:abort.signal,cache:'no-store',credentials:'omit'});
        if(!response.ok)throw Error();
        const result:Page=await response.json();
        if(!abort.signal.aborted){setData(result);setPage(result.page);setError('');}
      }catch{if(!abort.signal.aborted)setError('Embed recenti non disponibili. Riprova tra poco.');}
      finally{if(!abort.signal.aborted)setBusy(false);}
    }
    setBusy(true);void refresh();const timer=setInterval(()=>void refresh(),30000);
    return()=>{abort.abort();clearInterval(timer);};
  },[page,version]);
  return <section className="recent-embeds" aria-labelledby="recent-embeds-title" aria-busy={busy}>
    <div className="recent-heading"><div><p className="eyebrow">02 / LA SELEZIONE DI TUTTI</p>
    <h2 id="recent-embeds-title">Ultimi embed collegati<span>.</span></h2><p>I video aggiunti da link o ricerca dalla community.</p></div><span className="recent-counter">{data.total} <span>/ 100</span></span></div>
    {error && <p role="alert">{error}</p>}
    {data.items.length ? <ol>{data.items.map((entry,index)=>{
      const source=youtubeSource(entry.link);if(!source)return null;
      return <li key={entry.link+entry.addedAt}>
        <iframe loading="lazy" src={'https://www.youtube-nocookie.com/embed/'+source.videoId+'?autoplay=0&playsinline=1'+(source.playlistId?'&list='+encodeURIComponent(source.playlistId)+'&listType=playlist':'')} title={'Embed recente '+((data.page-1)*20+index+1)} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>
        <div className="recent-card-bottom"><time dateTime={entry.addedAt}>{new Date(entry.addedAt).toLocaleString('it-IT')}</time><button type="button" onClick={()=>onSelect(source)}>Riapri nel player <span aria-hidden="true">↗</span></button></div>
      </li>;
    })}</ol> : !busy && !error && <div className="recent-empty"><div><h3>La selezione comincia qui.</h3><p>Aggiungi un video da link o dalla ricerca.</p></div></div>}
    <div className="recent-pagination" role="navigation" aria-label="Pagine degli embed"><button type="button" disabled={busy || data.page<=1} onClick={()=>setPage(data.page-1)}>Precedente</button><span role="status">Pagina {data.page} di {data.pages}</span><button type="button" disabled={busy || data.page>=data.pages} onClick={()=>setPage(data.page+1)}>Successiva</button></div>
  </section>;
}
