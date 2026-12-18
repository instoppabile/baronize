'use client';
import MobileAction from './MobileAction';
import { useEffect, useState } from 'react';
import { youtubeSource, type YouTubeSource } from '../lib/youtube.ts';
import type { EmbedHistory } from '../lib/youtube-history.ts';
type Page = ReturnType<EmbedHistory['page']>;
type SelectVideo = (source: YouTubeSource) => void;

const ROWS_PER_PAGE = 6;

function useVideoPageSize() {
  const [size, setSize] = useState(ROWS_PER_PAGE * 3);
  useEffect(() => {
    // Keep these media queries aligned with the video grid in experience.css.
    const narrow = window.matchMedia('(max-width: 600px)');
    const medium = window.matchMedia('(max-width: 950px)');
    const update = () => setSize(ROWS_PER_PAGE * (narrow.matches ? 1 : medium.matches ? 2 : 3));
    update();
    narrow.addListener(update);
    medium.addListener(update);
    return () => {
      narrow.removeListener(update);
      medium.removeListener(update);
    };
  }, []);
  return size;
}

export function MyVideos({ history, onSelect }: { history: EmbedHistory; onSelect: SelectVideo }) {
  const [page, setPage] = useState(1);
  const pageSize = useVideoPageSize();
  useEffect(() => { setPage(1); }, [pageSize]);
  return <VideoShelf id="my-videos-title" title="I miei video"
    description="I video che hai aggiunto da link o dalla ricerca, salvati in questo browser."
    emptyTitle="Qui ritrovi i tuoi video."
    data={history.page(page, pageSize)} pageSize={pageSize} onPageChange={setPage} onSelect={onSelect}/>;
}

export default function RecentEmbeds({ version, onSelect }: { version: number; onSelect(source: YouTubeSource): void }) {
  const [page,setPage]=useState(1),[data,setData]=useState<Page>({items:[],page:1,pages:1,total:0}),[error,setError]=useState(''),[busy,setBusy]=useState(true);
  const pageSize = useVideoPageSize();
  useEffect(()=>{setPage(1);},[version,pageSize]);
  useEffect(()=>{
    const abort=new AbortController();
    async function refresh(){
      try {
        const response=await fetch(`/api/youtube/recent?page=${page}&pageSize=${pageSize}`,{signal:abort.signal,cache:'no-store',credentials:'omit'});
        if(!response.ok)throw Error();
        const result:Page=await response.json();
        if(!abort.signal.aborted){setData(result);setPage(result.page);setError('');}
      }catch{if(!abort.signal.aborted)setError('Embed recenti non disponibili. Riprova tra poco.');}
      finally{if(!abort.signal.aborted)setBusy(false);}
    }
    setBusy(true);void refresh();const timer=setInterval(()=>void refresh(),30000);
    return()=>{abort.abort();clearInterval(timer);};
  },[page,pageSize,version]);
  return <VideoShelf id="recent-embeds-title" title="Video della community"
    description="I video aggiunti da link o ricerca dalla community."
    emptyTitle="La selezione comincia qui."
    data={data} pageSize={pageSize} busy={busy} error={error} onPageChange={setPage} onSelect={onSelect}/>;
}

function VideoShelf({ id, title, description, emptyTitle, data, pageSize, busy = false, error, onPageChange, onSelect }: {
  id: string;
  title: string;
  description: string;
  emptyTitle: string;
  data: Page;
  pageSize: number;
  busy?: boolean;
  error?: string;
  onPageChange(page: number): void;
  onSelect: SelectVideo;
}) {
  return <section className="recent-embeds" aria-labelledby={id} aria-busy={busy}>
    <div className="recent-heading"><div>
    <h2 id={id}>{title}<span>.</span></h2><p>{description}</p></div><span className="recent-counter">{data.total} <span>/ 100</span></span></div>
    {error && <p role="alert">{error}</p>}
    {data.items.length ? <ol>{data.items.map((entry,index)=>{
      const source=youtubeSource(entry.link);if(!source)return null;
      return <li key={entry.link+entry.addedAt}>
        <iframe loading="lazy" src={'https://www.youtube-nocookie.com/embed/'+source.videoId+'?autoplay=0&playsinline=1'+(source.playlistId?'&list='+encodeURIComponent(source.playlistId)+'&listType=playlist':'')} title={title+' - video '+((data.page-1)*pageSize+index+1)} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>
        <div className="recent-card-bottom"><time dateTime={entry.addedAt}>{new Date(entry.addedAt).toLocaleString('it-IT')}</time><button className="mobile-action" type="button" onClick={()=>onSelect(source)}><MobileAction icon="play">Riapri nel player</MobileAction></button></div>
      </li>;
    })}</ol> : !busy && !error && <div className="recent-empty"><div><h3>{emptyTitle}</h3><p>Aggiungi un video da link o dalla ricerca.</p></div></div>}
    {data.pages > 1 && <div className="recent-pagination" role="navigation" aria-labelledby={id}><button className="mobile-action" type="button" disabled={busy || data.page<=1} onClick={()=>onPageChange(data.page-1)}><MobileAction icon="previous">Precedente</MobileAction></button><span role="status">Pagina {data.page} di {data.pages}</span><button className="mobile-action" type="button" disabled={busy || data.page>=data.pages} onClick={()=>onPageChange(data.page+1)}><MobileAction icon="next">Successiva</MobileAction></button></div>}
  </section>;
}
