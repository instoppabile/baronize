'use client';
import { useLanguage } from './LocaleProvider';
import CopyLinkButton from './CopyLinkButton';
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
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const pageSize = useVideoPageSize();
  useEffect(() => { setPage(1); }, [pageSize]);
  return <VideoShelf id="my-videos-title" title={t("I miei video", "My videos")}
    description={t("I video che hai aggiunto da link o dalla ricerca, salvati in questo browser.", "Videos you added from links or search, saved in this browser.")}
    emptyTitle={t("Qui ritrovi i tuoi video.", "Your videos will appear here.")}
    data={history.page(page, pageSize)} pageSize={pageSize} onPageChange={setPage} onSelect={onSelect}/>;
}

export default function RecentEmbeds({ version, onSelect }: { version: number; onSelect(source: YouTubeSource): void }) {
  const { t } = useLanguage();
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
      }catch{if(!abort.signal.aborted)setError(t("Embed recenti non disponibili. Riprova tra poco.", "Recent videos are unavailable. Try again shortly."));}
      finally{if(!abort.signal.aborted)setBusy(false);}
    }
    setBusy(true);void refresh();const timer=setInterval(()=>void refresh(),30000);
    return()=>{abort.abort();clearInterval(timer);};
  },[page,pageSize,version,t]);
  return <VideoShelf id="recent-embeds-title" title={t("Video della community", "Community videos")}
    description={t("I video aggiunti da link o ricerca dalla community.", "Videos added by the community from links or search.")}
    emptyTitle={t("La selezione comincia qui.", "The collection starts here.")}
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
  const { locale, t } = useLanguage();
  const [titles, setTitles] = useState<Record<string, string>>({});
  const videoIds = data.items.map(entry => youtubeSource(entry.link)?.videoId).filter(Boolean).join(',');
  useEffect(() => {
    if (!videoIds) return;
    const abort = new AbortController();
    void fetch(`/api/youtube/titles?ids=${encodeURIComponent(videoIds)}`, { signal: abort.signal })
      .then(response => response.ok ? response.json() : null)
      .then(result => {
        if (!abort.signal.aborted && result?.titles) {
          setTitles(previous => ({ ...previous, ...result.titles }));
        }
      })
      .catch(() => {});
    return () => abort.abort();
  }, [videoIds]);
  return <section className="recent-embeds" aria-labelledby={id} aria-busy={busy}>
    <div className="recent-heading"><div>
    <h2 id={id}>{title}<span>.</span></h2><p>{description}</p></div><span className="recent-counter">{data.total} <span>/ 100</span></span></div>
    {error && <p role="alert">{error}</p>}
    {data.items.length ? <ol>{data.items.map((entry,index)=>{
      const source=youtubeSource(entry.link);if(!source)return null;
      const number = (data.page - 1) * pageSize + index + 1;
      const videoTitle = titles[source.videoId] || t('Video YouTube', 'YouTube video') + ' · ' + source.videoId;
      const playLabel = t("Riapri nel player", "Open in the player");
      return <li className="history-card" key={entry.link+entry.addedAt}>
        <img loading="lazy" src={'https://i.ytimg.com/vi/'+source.videoId+'/mqdefault.jpg'}
          alt="" referrerPolicy="no-referrer" onError={event => { event.currentTarget.style.visibility = 'hidden'; }}/>
        <h3 className="history-card-title" title={videoTitle}>{videoTitle}</h3>
        <div className="recent-card-bottom">
          <time dateTime={entry.addedAt}>{new Date(entry.addedAt).toLocaleString(locale === 'it' ? 'it-IT' : 'en-US')}</time>
          <button className="history-play" type="button" onClick={()=>onSelect(source)}
            title={playLabel} aria-label={playLabel+' · '+title+' '+number}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M6 4v16l14-8z"/>
            </svg>
          </button>
          <CopyLinkButton value={'https://www.youtube.com/watch?v='+source.videoId}
            label={t("Copia link YouTube", "Copy YouTube link")+' · '+title+' '+number}/>
        </div>
      </li>;
    })}</ol> : !busy && !error && <div className="recent-empty"><div><h3>{emptyTitle}</h3><p>{t("Aggiungi un video da link o dalla ricerca.", "Add a video from a link or search.")}</p></div></div>}
    {data.pages > 1 && <div className="recent-pagination" role="navigation" aria-labelledby={id}><button className="mobile-action" type="button" disabled={busy || data.page<=1} onClick={()=>onPageChange(data.page-1)}><MobileAction icon="previous">{t("Precedente", "Previous")}</MobileAction></button><span role="status">{t(`Pagina ${data.page} di ${data.pages}`, `Page ${data.page} of ${data.pages}`)}</span><button className="mobile-action" type="button" disabled={busy || data.page>=data.pages} onClick={()=>onPageChange(data.page+1)}><MobileAction icon="next">{t("Successiva", "Next")}</MobileAction></button></div>}
  </section>;
}
