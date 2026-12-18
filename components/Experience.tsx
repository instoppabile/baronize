'use client';
import Icon from './Icon';
import { useLanguage } from './LocaleProvider';
import MobileAction from './MobileAction';
import { FormEvent, useEffect, useRef, useState } from 'react';
import Visualizer from './Visualizer';
import RecentEmbeds, { MyVideos } from './RecentEmbeds';

import YouTubeInput from './YouTubeInput';
import { AudioCapture, captureError, isFirefox, tabCaptureOptions, type AudioStatus } from '../lib/audio-capture.ts';
import IptvPlayer from './IptvPlayer';
import YouTubeRadioPlayer, { type Track } from './YouTubeRadioPlayer';
import { youtubeSource, type YouTubeSource } from '../lib/youtube.ts';
import { EmbedHistory, type EmbedEntry } from '../lib/youtube-history.ts';
type ExperienceProps = { initialTab?: 'youtube'; csrf?: never } | { initialTab: 'iptv'; csrf: string };
const DEFAULT_YOUTUBE_LINK = 'https://youtu.be/DlhWPVJNAOo?si=mxnHNejxiNeM0X-h';
const MY_VIDEOS_KEY = 'baronize:my-videos';

function readMyVideos(): EmbedHistory {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(MY_VIDEOS_KEY) ?? '[]');
    if (Array.isArray(stored)) {
      return new EmbedHistory(stored.filter((entry): entry is EmbedEntry =>
        entry && typeof entry.link === 'string' && youtubeSource(entry.link) !== null &&
        typeof entry.addedAt === 'string' && Number.isFinite(Date.parse(entry.addedAt))
      ));
    }
  } catch {
    // The local archive can still work for this session if storage is unavailable.
  }
  return new EmbedHistory();
}

export default function Experience({csrf = '', initialTab = 'youtube'}:ExperienceProps) {
  const { locale, t } = useLanguage();
  const tab = initialTab;
  const [audioStatus,setAudioStatus]=useState<AudioStatus>('idle');
  const [youtubePlaying,setYoutubePlaying]=useState(false);
  const [track,setTrack]=useState<Track|null>(null);
  const screen=useRef<HTMLElement>(null);
  const [mode,setMode]=useState(false);
  const [video,setVideo]=useState(false);
  async function expand(view:'cinema'|'visualizer'){
    setMode(true);
    setVideo(view==='cinema');
    try {
      await screen.current!.requestFullscreen({navigationUI:'hide'});
    } catch {
      // Fixed viewport fallback on browsers without native fullscreen.
    }
  }
  function closeScreen(){
    if(document.fullscreenElement===screen.current) void document.exitFullscreen();
    setMode(false);
    setVideo(false);
  }
  useEffect(()=>{
    if(!mode) return;
    const root=document.documentElement;
    const previous=root.style.overflow;
    root.style.overflow='hidden';
    const sync=()=>{if(!document.fullscreenElement) closeScreen();};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape') closeScreen();};
    document.addEventListener('fullscreenchange',sync);
    document.addEventListener('keydown',escape);
    return ()=>{
      root.style.overflow=previous;
      document.removeEventListener('fullscreenchange',sync);
      document.removeEventListener('keydown',escape);
    };
  },[mode]);
  const [visualOpen,setVisualOpen]=useState(false);
  const [firefox,setFirefox]=useState(false);

  useEffect(()=>{setFirefox(isFirefox(navigator.userAgent));},[]);
  const [recentVersion,setRecentVersion]=useState(0);
  const [myVideos, setMyVideos] = useState(() => new EmbedHistory());
  useEffect(() => {
    if (tab === 'youtube') setMyVideos(readMyVideos());
  }, [tab]);
  const [link,setLink]=useState(''),[yt,setYt]=useState<YouTubeSource|null>(null),[error,setError]=useState(''),[capturing,setCapturing]=useState(false),[busy,setBusy]=useState(false);
  const capture=useRef<AudioCapture|null>(null),mounted=useRef(true);
  function stopCapture(){capture.current?.stop();if(mounted.current){setCapturing(false);}}
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;capture.current?.stop();};},[]);
  useEffect(()=>{if(tab!=='iptv')return;const timer=setInterval(()=>{void fetch('/api/auth/me',{cache:'no-store'}).then(r=>{if(r.status===401)location.assign('/login');}).catch(()=>{});},60000);return()=>clearInterval(timer);},[tab]);
  function selectYoutube(value: string, remember = true) {
    const source = youtubeSource(value);
    if (!source) {
      setError(t("Inserisci un link YouTube valido.", "Enter a valid YouTube link."));
      return;
    }
    setError('');
    setYt(source);
    setLink(source.watchUrl);
    if (!remember) return;

    const history = new EmbedHistory(myVideos.snapshot());
    history.add(source.watchUrl);
    setMyVideos(history);
    try {
      localStorage.setItem(MY_VIDEOS_KEY, JSON.stringify(history.snapshot()));
    } catch {
      // The in-memory archive remains available for this session.
    }

    void fetch('/api/youtube/recent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ link: source.watchUrl }),
      credentials: 'omit',
      cache: 'no-store',
    }).then(response => {
      if (response.ok && mounted.current) setRecentVersion(version => version + 1);
    }).catch(() => {});
  }
  function loadYoutube(e:FormEvent){e.preventDefault();selectYoutube(link.trim() || DEFAULT_YOUTUBE_LINK,!!link.trim());}
  const [mic,setMic]=useState(false);
  const [micAvailable,setMicAvailable]=useState(false);
  useEffect(()=>setMicAvailable(!!navigator.mediaDevices?.getUserMedia && !!window.AudioContext),[]);
  async function connectAudio(microphone=false){
    if(busy)return;
    if(!microphone && isFirefox(navigator.userAgent)){setFirefox(true);setVisualOpen(true);setError(t("Firefox non condivide l’audio della scheda. Usa Smart Ambient o il microfono.", "Firefox does not share tab audio. Use Smart Ambient or the microphone."));return;}
    if(!window.isSecureContext){setError(t("La condivisione audio richiede HTTPS oppure localhost.", "Audio sharing requires HTTPS or localhost."));return;}
    if(!microphone && !navigator.mediaDevices?.getDisplayMedia){setError(t("Questo browser non offre la condivisione audio della scheda. Apri il sito con Chrome o Edge su desktop.", "This browser cannot share tab audio. Open Baronize in Chrome or Edge on desktop."));return;}
    setBusy(true);setError('');
    setMic(microphone);
    capture.current=new AudioCapture({
      context:()=>new AudioContext(),
      select:()=>microphone ? navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false}) : navigator.mediaDevices.getDisplayMedia(tabCaptureOptions),
      status:status=>{if(mounted.current){setAudioStatus(status);const connected=status!=='idle'&&status!=='selecting';setCapturing(connected);}},
    });
    try{await capture.current.connect();if(mounted.current && capture.current.connected)setVisualOpen(true);}catch(error){if(mounted.current)setError(microphone?t("Microfono non disponibile. Controlla i permessi del browser.","Microphone unavailable. Check browser permissions."):captureError(error, locale));}finally{if(mounted.current)setBusy(false);}
  }
  return <main ref={screen} data-screen={mode ? 'visualizer' : undefined} data-video={video}><header><a className="brand" href={tab === 'youtube' ? '/' + locale : '/'}><img className="brand-icon" src="/icon.svg#on-dark" width="38" height="38" alt=""/>baronize<span className="brand-dot"><Icon name="registered"/></span></a><span className="header-note">SOUND. VISION. YOU.</span><span className="online"><i/> {tab==='iptv'?'IPTV PRIVATA':t("YOUTUBE PUBBLICO", "YOUTUBE VISUALIZER")}</span></header>

    {tab==='iptv'?<><section className="intro"><div><p className="eyebrow">02 / PRIVATE RESTREAM</p><h1>Sintonizzati.<br/><em>Il tuo nodo privato.</em></h1></div><p className="description">Scegli dalla playlist privata. Guarda più canali in contemporanea, distribuiti dal tuo server.</p></section><IptvPlayer csrf={csrf}/></>:<>
    <section className="visualizer-box" aria-label="Visualizer"><div className="visualizer-bar"><button className="visualizer-toggle" type="button" aria-expanded={visualOpen} aria-controls="visualizer-content" onClick={()=>setVisualOpen(open=>!open)}><span aria-hidden="true"><Icon name={visualOpen ? "minus" : "plus"}/></span> Visualizer</button>{micAvailable && !capturing && <button type="button" className="mic-input" disabled={busy} onClick={()=>void connectAudio(true)}>{t("Microfono","Microphone")}</button>}<button className="visualizer-connect mobile-action" type="button" disabled={busy} onClick={()=>capturing?stopCapture():void connectAudio()}><MobileAction icon={busy ? 'pending' : capturing ? 'mute' : firefox ? 'info' : 'audio'}>{busy?t('Collegamento…', 'Connecting…'):capturing&&mic?t("Disattiva microfono","Stop microphone"):capturing?t("Disconnetti audio", "Disconnect audio"):firefox?t("Info audio Firefox", "Firefox audio info"):t("Collega audio", "Connect audio")}</MobileAction></button></div><div id="visualizer-content" className="visualizer-body" hidden={!visualOpen && !mode}>
    <Visualizer open={mode ? !video : visualOpen} mode={mode} video={video} hasVideo={!!yt}
      track={track} switchView={setVideo} fullscreen={mode ? closeScreen : ()=>expand('visualizer')} capture={capture} status={audioStatus} playing={youtubePlaying}/>
    </div></section>
    <YouTubeInput link={link} defaultLink={DEFAULT_YOUTUBE_LINK} busy={busy} selectedVideoId={yt?.videoId} onChange={setLink} onSubmit={loadYoutube} onSelect={selectYoutube}/>
    {error&&<p className="error" role="alert">{error}</p>}
    <div className="lower youtube-preview"><section className="youtube-panel"><div className="panel-heading"><span className="youtube-mark"><Icon name="play" solid/></span><h2>{t("Il tuo sound, da YouTube", "Your sound, from YouTube")}</h2><span>PLAYER</span></div>{yt?<YouTubeRadioPlayer key={yt.watchUrl} source={yt} onTrack={setTrack} onCinema={()=>expand('cinema')} onPlaybackChange={setYoutubePlaying}/>:<div className="video-empty"><span><Icon name="play"/></span><p>{t("Il prossimo brano lo scegli tu.", "Pick your next track.")}</p><small>{t("Incolla un link per iniziare", "Paste a link to get started")}</small></div>}</section></div>
    <section className="intro"><div><p className="eyebrow">01 / MUSIC EXPERIENCE</p><h1>{t("La tua musica.", "Your music.")}<br/><em>{t("Un’altra dimensione.", "Another dimension.")}</em></h1></div><p className="description">{t("Il tuo brano preferito e uno spazio dove il suono prende forma.", "Play your favorite track and watch the sound take shape.")}</p></section>
    <section className="experience-guide" aria-labelledby="experience-guide-title">
      <div className="guide-heading"><span className="eyebrow">{t("DAL PLAY AL VISUAL", "FROM PLAYBACK TO VISUALS")}</span><h2 id="experience-guide-title">{t("Tre gesti. Tutto un altro mood.", "Three steps. A whole new mood.")}</h2><p>{t("Il tuo prossimo viaggio parte da una canzone.", "Your next journey starts with a song.")}</p></div>
      <ol className="experience-steps">
        <li><div className="step-top"><span>01</span><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 21l-2 2a6 6 0 01-8-8l6-6a6 6 0 018 0M19 11l2-2a6 6 0 018 8l-6 6a6 6 0 01-8 0M11 21l10-10"/></svg></div><h3>{t("Trova il tuo sound.", "Find your sound.")}</h3><p>{t("Incolla un link YouTube o cerca un brano, un artista, una nuova ossessione.", "Paste a YouTube link or search for a track, an artist, or a new favorite.")}</p><span className="step-caption">{t("LINK / RICERCA", "LINK / SEARCH")}</span></li>
        <li><div className="step-top"><span>02</span><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 6l16 10-16 10z"/></svg></div><h3>{t("Lascia partire la musica.", "Let the music play.")}</h3><p>{t("Premi Riproduci. Il player è il tuo punto di partenza, il resto segue il ritmo.", "Press Play. The music sets the pace.")}</p><span className="step-caption">{t("IL TUO PLAYER", "YOUR PLAYER")}</span></li>
        <li><div className="step-top"><span>03</span><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 13v6M10 7v18M16 3v26M22 9v14M28 13v6"/></svg></div><h3>{t("Dai forma al suono.", "Give sound a shape.")}</h3><p>{t("Apri il visualizer, collega l’audio della scheda e scegli la scena in cui perderti.", "Open the visualizer, connect your tab audio, and choose a scene.")}</p><span className="step-caption">{t("AUDIO / VISIONE", "AUDIO / VISUALS")}</span></li>
      </ol>
      <div className="experience-audio-note"><span className="audio-note-icon" aria-hidden="true"><Icon name="arrow"/></span><div><h3>{t("La musica resta nella tua scheda.", "Your music stays in your tab.")}</h3><p>{t("Per un visual reattivo, premi Collega audio e condividi l’audio di questa scheda da un browser compatibile. In alternativa usa il microfono per ascoltare gli altoparlanti, oppure premi Tap quattro volte a tempo per sincronizzare Smart Ambient senza permessi.", "For visuals that react to music, select Connect audio and share this tab’s audio in a supported browser. Alternatively, use the microphone to hear your speakers or tap four times to sync Smart Ambient without permissions.")}</p></div></div>
    </section>
    <MyVideos history={myVideos} onSelect={source=>selectYoutube(source.watchUrl,false)}/>
    <RecentEmbeds version={recentVersion} onSelect={source=>selectYoutube(source.watchUrl,false)}/></>}
  </main>;
}
