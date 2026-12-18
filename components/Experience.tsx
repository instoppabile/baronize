'use client';
import MobileAction from './MobileAction';
import { FormEvent, useEffect, useRef, useState } from 'react';
import Visualizer from './Visualizer';
import RecentEmbeds, { MyVideos } from './RecentEmbeds';

import YouTubeInput from './YouTubeInput';
import { AudioCapture, captureError, isFirefox, tabCaptureOptions, type AudioStatus } from '../lib/audio-capture.ts';
import IptvPlayer from './IptvPlayer';
import YouTubeRadioPlayer from './YouTubeRadioPlayer';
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
  const tab = initialTab;
  const [audioStatus,setAudioStatus]=useState<AudioStatus>('idle');
  const [youtubePlaying,setYoutubePlaying]=useState(false);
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
      setError('Inserisci un link YouTube valido.');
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
  async function connectAudio(){
    if(busy)return;
    if(isFirefox(navigator.userAgent)){setFirefox(true);setVisualOpen(true);setError('Firefox non condivide l’audio della scheda. Il visualizer continua in modalità Ambient.');return;}
    if(!window.isSecureContext){setError('La condivisione audio richiede HTTPS oppure localhost.');return;}
    if(!navigator.mediaDevices?.getDisplayMedia){setError('Questo browser non offre la condivisione audio della scheda. Apri il sito con Chrome o Edge su desktop.');return;}
    setBusy(true);setError('');
    if(!capture.current)capture.current=new AudioCapture({
      context:()=>new AudioContext(),
      select:()=>navigator.mediaDevices.getDisplayMedia(tabCaptureOptions),
      status:status=>{if(mounted.current){setAudioStatus(status);const connected=status!=='idle'&&status!=='selecting';setCapturing(connected);}},
    });
    try{await capture.current.connect();if(mounted.current && capture.current.connected)setVisualOpen(true);}catch(error){if(mounted.current)setError(captureError(error));}finally{if(mounted.current)setBusy(false);}
  }
  return <main><header><a className="brand" href="/"><span className="brand-icon">b.</span>baronize<span className="brand-dot">®</span></a><span className="header-note">SOUND. VISION. YOU.</span><span className="online"><i/> {tab==='iptv'?'IPTV PRIVATA':'YOUTUBE PUBBLICO'}</span></header>

    {tab==='iptv'?<><section className="intro"><div><p className="eyebrow">02 / PRIVATE RESTREAM</p><h1>Sintonizzati.<br/><em>Il tuo nodo privato.</em></h1></div><p className="description">Scegli dalla playlist privata. Guarda più canali in contemporanea, distribuiti dal tuo server.</p></section><IptvPlayer csrf={csrf}/></>:<>
    <section className="visualizer-box" aria-label="Visualizer"><div className="visualizer-bar"><button className="visualizer-toggle" type="button" aria-expanded={visualOpen} aria-controls="visualizer-content" onClick={()=>setVisualOpen(open=>!open)}><span aria-hidden="true">{visualOpen?"−":"+"}</span> Visualizer</button><button className="visualizer-connect mobile-action" type="button" disabled={busy} onClick={()=>capturing?stopCapture():void connectAudio()}><MobileAction icon={busy ? 'pending' : capturing ? 'mute' : firefox ? 'info' : 'audio'}>{busy?'Collegamento…':capturing?'Disconnetti audio':firefox?'Info audio Firefox':'Collega audio'}</MobileAction></button></div><div id="visualizer-content" className="visualizer-body" hidden={!visualOpen}>
    <Visualizer open={visualOpen} capture={capture} status={audioStatus} playing={youtubePlaying}>
    </Visualizer>
    </div></section>
    <YouTubeInput link={link} defaultLink={DEFAULT_YOUTUBE_LINK} busy={busy} selectedVideoId={yt?.videoId} onChange={setLink} onSubmit={loadYoutube} onSelect={selectYoutube}/>
    {error&&<p className="error" role="alert">{error}</p>}
    <div className="lower youtube-preview"><section className="youtube-panel"><div className="panel-heading"><span className="youtube-mark">▶</span><h2>Il tuo sound, da YouTube</h2><span>PLAYER</span></div>{yt?<YouTubeRadioPlayer key={yt.watchUrl} source={yt} onPlaybackChange={setYoutubePlaying}/>:<div className="video-empty"><span>▷</span><p>Il prossimo brano lo scegli tu.</p><small>Incolla un link per iniziare</small></div>}</section></div>
    <section className="intro"><div><p className="eyebrow">01 / MUSIC EXPERIENCE</p><h1>La tua musica.<br/><em>Un’altra dimensione.</em></h1></div><p className="description">Il tuo brano preferito e uno spazio dove il suono prende forma.</p></section>
    <section className="experience-guide" aria-labelledby="experience-guide-title">
      <div className="guide-heading"><span className="eyebrow">DAL PLAY AL VISUAL</span><h2 id="experience-guide-title">Tre gesti. Tutto un altro mood.</h2><p>Il tuo prossimo viaggio parte da una canzone.</p></div>
      <ol className="experience-steps">
        <li><div className="step-top"><span>01</span><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 21l-2 2a6 6 0 01-8-8l6-6a6 6 0 018 0M19 11l2-2a6 6 0 018 8l-6 6a6 6 0 01-8 0M11 21l10-10"/></svg></div><h3>Trova il tuo sound.</h3><p>Incolla un link YouTube o cerca un brano, un artista, una nuova ossessione.</p><span className="step-caption">LINK / RICERCA</span></li>
        <li><div className="step-top"><span>02</span><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 6l16 10-16 10z"/></svg></div><h3>Lascia partire la musica.</h3><p>Premi Riproduci. Il player è il tuo punto di partenza, il resto segue il ritmo.</p><span className="step-caption">IL TUO PLAYER</span></li>
        <li><div className="step-top"><span>03</span><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 13v6M10 7v18M16 3v26M22 9v14M28 13v6"/></svg></div><h3>Dai forma al suono.</h3><p>Apri il visualizer, collega l’audio della scheda e scegli la scena in cui perderti.</p><span className="step-caption">AUDIO / VISIONE</span></li>
      </ol>
      <div className="experience-audio-note"><span className="audio-note-icon" aria-hidden="true">↗</span><div><h3>La musica resta nella tua scheda.</h3><p>Per un visual reattivo, premi Collega audio e condividi l’audio di questa scheda da un browser compatibile. Puoi aprire il visualizer anche prima di collegarlo.</p></div><span className="audio-privacy"><i aria-hidden="true"/>Nessun audio registrato o inviato al server</span></div>
    </section>
    <MyVideos history={myVideos} onSelect={source=>selectYoutube(source.watchUrl,false)}/>
    <RecentEmbeds version={recentVersion} onSelect={source=>selectYoutube(source.watchUrl,false)}/></>}
    <footer><span>baronize®</span><p>Fatto per ascoltare. Disegnato per perderti.</p><span>VOLUME UP. WORLD OFF. ↗</span></footer></main>;
}
