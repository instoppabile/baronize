'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import Visualizer from './Visualizer';
import RecentEmbeds from './RecentEmbeds';

import YouTubeInput from './YouTubeInput';
import { AudioCapture, captureError, isFirefox, tabCaptureOptions, type AudioStatus } from '../lib/audio-capture.ts';
import IptvPlayer from './IptvPlayer';
import YouTubeRadioPlayer from './YouTubeRadioPlayer';
import { youtubeSource, type YouTubeSource } from '../lib/youtube.ts';
type ExperienceProps = { initialTab?: 'youtube'; csrf?: never } | { initialTab: 'iptv'; csrf: string };
const DEFAULT_YOUTUBE_LINK = 'https://youtu.be/DlhWPVJNAOo?si=mxnHNejxiNeM0X-h';
export default function Experience({csrf = '', initialTab = 'youtube'}:ExperienceProps) {
  const tab = initialTab;
  const [audioStatus,setAudioStatus]=useState<AudioStatus>('idle');
  const [youtubePlaying,setYoutubePlaying]=useState(false);
  const [visualOpen,setVisualOpen]=useState(false);
  const [firefox,setFirefox]=useState(false);
  const [ambientChosen,setAmbientChosen]=useState(false);
  useEffect(()=>{setFirefox(isFirefox(navigator.userAgent));},[]);
  const [recentVersion,setRecentVersion]=useState(0);
  const [link,setLink]=useState(''),[yt,setYt]=useState<YouTubeSource|null>(null),[error,setError]=useState(''),[capturing,setCapturing]=useState(false),[busy,setBusy]=useState(false);
  const capture=useRef<AudioCapture|null>(null),mounted=useRef(true);
  function stopCapture(){capture.current?.stop();if(mounted.current){setCapturing(false);}}
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;capture.current?.stop();};},[]);
  useEffect(()=>{if(tab!=='iptv')return;const timer=setInterval(()=>{void fetch('/api/auth/me',{cache:'no-store'}).then(r=>{if(r.status===401)location.assign('/login');}).catch(()=>{});},60000);return()=>clearInterval(timer);},[tab]);
  function selectYoutube(value:string, remember=true){const id=youtubeSource(value);if(!id){setError('Inserisci un link YouTube valido.');return;}setError('');setYt(id);setLink(id.watchUrl);if(remember)void fetch('/api/youtube/recent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({link:id.watchUrl}),credentials:'omit',cache:'no-store'}).then(response=>{if(response.ok && mounted.current)setRecentVersion(version=>version+1);}).catch(()=>{});}
  function loadYoutube(e:FormEvent){e.preventDefault();selectYoutube(link.trim() || DEFAULT_YOUTUBE_LINK,!!link.trim());}
  async function connectAudio(){
    if(busy)return;
    if(isFirefox(navigator.userAgent)){setFirefox(true);setAmbientChosen(false);setVisualOpen(true);return;}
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
    <section className="visualizer-box" aria-label="Visualizer"><div className="visualizer-bar"><button className="visualizer-toggle" type="button" aria-expanded={visualOpen} aria-controls="visualizer-content" onClick={()=>setVisualOpen(open=>!open)}><span aria-hidden="true">{visualOpen?"−":"+"}</span> Visualizer</button><button className="visualizer-connect" type="button" disabled={busy} onClick={()=>capturing?stopCapture():void connectAudio()}>{busy?'Collegamento…':capturing?'Disconnetti audio':firefox?'Info audio Firefox':'Collega audio'}</button></div><div id="visualizer-content" className="visualizer-body" hidden={!visualOpen}>
    <Visualizer open={visualOpen} capture={capture} status={audioStatus} playing={youtubePlaying}>
      {!capturing && !ambientChosen && <div className="vision-audio-prompt"><div role="status"><strong>{firefox?'Firefox: audio della scheda non disponibile':"Collega l'audio per accendere il visual"}</strong><p>{firefox?"Firefox permette di condividere lo schermo, ma non il suo audio. Per un visual che reagisce alla musica, apri questa pagina in Chrome o Edge su desktop e condividi questa scheda con l'audio attivo.":"Premi Collega audio, scegli questa scheda e attiva la condivisione dell'audio."}</p>{firefox?<button className="vision-connect-action" type="button" onClick={()=>setAmbientChosen(true)}>Continua in ambient</button>:<button className="vision-connect-action" type="button" disabled={busy} onClick={()=>void connectAudio()}>{busy?'Collegamento.':'Collega audio'}</button>}</div></div>}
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
    <RecentEmbeds version={recentVersion} onSelect={source=>selectYoutube(source.watchUrl,false)}/></>}
    <footer><span>baronize®</span><p>Fatto per ascoltare. Disegnato per perderti.</p><span>VOLUME UP. WORLD OFF. ↗</span></footer></main>;
}
