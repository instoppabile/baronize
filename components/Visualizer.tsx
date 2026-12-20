'use client';
import { useLanguage } from './LocaleProvider';
import { createRhythm } from '../lib/rhythm.ts';
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { AudioCapture, AudioStatus } from '../lib/audio-capture.ts';
import type { Track } from './YouTubeRadioPlayer';
import { animate, scenes } from '../lib/visual.ts';

// Use the opening hue for multi-colour scenes, with enough lightness for the label.
const tone=(hue:number)=>`hsl(${hue},93%,68%)`;
const openingColors:Record<string,string>={
  'Prism EQ':'#ac65ff', Spectrum:'#ac65ff', Monolith:tone(215), Cascade:tone(185),
  Silk:'hsl(185,92%,60%)', Chiffon:tone(326), Platinum:'hsl(207,35%,82%)',
  Aurora:tone(158), Fibre:tone(320), Dunes:tone(14), Caldera:'#ff8b21',
  Outrun:tone(323), Fjord:tone(213), Warp:'#ac65ff', 'Space Traveller':'#80edff',
  Nebula:'#909fb6', Eclipse:'#ffb454', Orrery:tone(40), Comet:tone(185),
  Pulsar:tone(246), Halo:'#00eaff', Cathedral:'#75dfdf', Mosaic:tone(14),
  Chrysalis:tone(95), Lace:tone(190), Papillon:'#ff4a96', Murmuration:'#88cfff',
  Medusa:tone(174), Cheetah:tone(173), Opal:'#a6fbf3', Drops:tone(156),
  Kelp:tone(155), Tesla:'hsl(218,94%,66%)', Helix:'hsl(186,100%,60%)',
  Tesseract:'#c5ff57', Knot:tone(204), Parallax:tone(280), Roulette:tone(192),
  'Phantom Gallop':tone(174), 'Moiré':tone(196), Vortex:tone(28)
};
const labelInk=(color:string)=>color==='#1760ff'||color==='#912aff'?'#fff':'#050812';
const showControls = {
  it: 'Mostra comandi video',
  en: 'Show video controls',
  de: 'Videosteuerung anzeigen',
  fr: 'Afficher les commandes vidéo',
  es: 'Mostrar controles de vídeo',
};


export default function Visualizer({open,capture,status,playing,mode,video,hasVideo,switchView,track,fullscreen}:{
  mode:boolean; video:boolean; hasVideo:boolean; track:Track|null;
  switchView:(video:boolean)=>void; fullscreen:()=>void; open:boolean; capture:RefObject<AudioCapture|null>; status:AudioStatus; playing:boolean;
}) {
  const { locale, t } = useLanguage();

  const player=track?.player;
  const [rhythm]=useState(createRhythm);
  const source=useRef({player,hasVideo});
  useEffect(()=>{source.current={player,hasVideo};},[player,hasVideo]);
  const [feedback,setFeedback]=useState('');
  const [smart,setSmart]=useState(false);
  useEffect(()=>{
    if(!feedback)return;
    const timer=setTimeout(()=>setFeedback(''),1800);
    return ()=>clearTimeout(timer);
  },[feedback]);
  const canvas=useRef<HTMLCanvasElement>(null);
  const engine=useRef<ReturnType<typeof animate>|null>(null);
  const frozen=useRef(false);
  const active=useRef(false);
  const live=useRef(status==='running');
  const [failed,setFailed]=useState(false);
  const [scene,setScene]=useState(0);
  const [colors,setColors]=useState(openingColors);
  const light=colors[scenes[scene]];
  const [paused,setPaused]=useState(false);
  const [idle,setIdle]=useState(false);
  const videoButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    // Measured silence must not restart the synthetic beat while capture is active.
    live.current=status==='running';
    active.current=playing && hasVideo && status!=='waiting';
    engine.current?.wake();
  },[playing,hasVideo,status]);
  useEffect(()=>{
    if(!open || !canvas.current) return;
    setFailed(false);
    let synced:boolean|undefined;
    const fail=()=>setFailed(true);
    try{engine.current=animate(canvas.current,scene,()=>live.current ? capture.current?.analyser??null : null,()=>active.current,frozen.current,fail,false,()=>{
      const sample=rhythm.read(source.current.player??null,Date.now());
      if(!!sample!==synced){synced=!!sample;setSmart(synced);}
      // Keep the visual mounted while YouTube replaces the player or loads a track.
      return sample ?? (source.current.hasVideo ? {running:false,time:0,beat:0,bpm:120} : null);
    },color=>setColors(previous=>({...previous,[scenes[scene]]:color})),false,()=>source.current.player);}
    catch{fail();}
    return ()=>{engine.current?.destroy();engine.current=null;};
  },[open,scene,capture,rhythm]);
  useEffect(()=>{frozen.current=paused;engine.current?.pause(paused);},[paused]);
  useEffect(()=>{
    if(!mode) { setIdle(false); return; }
    let timer: ReturnType<typeof setTimeout>;
    const wake=()=>{
      clearTimeout(timer);
      setIdle(false);
      timer=setTimeout(()=>setIdle(true),video ? 7000 : 10000);
    };
    const events=['pointermove','pointerdown','keydown','focusin','click'];
    events.forEach(name=>document.addEventListener(name,wake,true));
    wake();
    return ()=>{
      clearTimeout(timer);
      events.forEach(name=>document.removeEventListener(name,wake,true));
    };
  },[mode,video]);
  function seek(delta:number){
    if(player) player.seekTo(Math.max(0,player.getCurrentTime()+delta),true);
  }
  function control(label:string,path:string,action:()=>void,disabled=false,primary=false){
    return <button type="button" className={primary?'primary':''} aria-label={label} title={label} disabled={disabled} onClick={action}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg>
    </button>;
  }
  const transport=hasVideo && <div className="track-controls">
    {control(t('Precedente','Previous'),'M5 5v14M19 5L8 12l11 7z',()=>player?.previousVideo(),!track?.playlist)}
    {control(t('Indietro 10 secondi','Back 10 seconds'),'M12 5L3 12l9 7zM21 5l-9 7 9 7z',()=>seek(-10),!player)}
    {control(playing?t('Pausa','Pause'):t('Riproduci','Play'),playing?'M8 5v14M16 5v14':'M6 4l13 8-13 8z',()=>playing?player?.pauseVideo():player?.playVideo(),!player,true)}
    {control(t('Avanti 10 secondi','Forward 10 seconds'),'M3 5l9 7-9 7zM12 5l9 7-9 7z',()=>seek(10),!player)}
    {control(t('Successivo','Next'),'M19 5v14M5 5l11 7-11 7z',()=>player?.nextVideo(),!track?.playlist)}
  </div>;
  const title=<strong className="track-title" title={track?.title}>{track?.title}</strong>;
  const label=paused?t("Visual in pausa", "Visuals paused"):status==='running'?'Audio live':smart?'Smart Ambient':'Ambient';
  return <div data-idle={!!mode && idle} className="vision" style={{'--light':light} as CSSProperties} role="region" aria-label={t("Visualizzatore musicale", "Music visualizer")}>
    {mode && video && idle && <button type="button" className="cinema-reveal"
      aria-label={showControls[locale]} title={showControls[locale]}
      onFocus={() => requestAnimationFrame(() => videoButton.current?.focus({preventScroll:true}))}/>}
    {open && <canvas key={scene} ref={canvas} aria-hidden="true"/>}
    {open && !video && failed && <button type="button" className="visual-failure"
      onClick={()=>setScene(i=>(i+1)%scenes.length)}>
      {t("Visual interrotto. Passa al successivo", "Visual stopped. Go to the next scene")}
    </button>}
    <div className="vision-head">
      {!video && <span><i/>{label}</span>}
      {!video && smart && playing && player && status!=='running' &&
        <button type="button" className="tap-tempo" title={t('Batti quattro volte a tempo','Tap four times to the beat')}
          onClick={()=>setFeedback(rhythm.tap(player,Date.now()))}>{feedback||'Tap ×4'}</button>}
      {mode && hasVideo && <div className="view-switch">
        <button type="button" ref={videoButton} aria-pressed={video} onClick={()=>switchView(true)}>Video</button>
        <button type="button" aria-pressed={!video} onClick={()=>switchView(false)}>Visuals</button>
      </div>}
      {!video && control(paused?t('Riprendi visual','Resume visuals'):t('Pausa visual','Pause visuals'),paused?'M7 4L20 12 7 20Z':'M8 5V19 M16 5V19',()=>setPaused(!paused))}
      {control(mode?t('Esci da schermo intero','Exit full screen'):t('Schermo intero','Full screen'),mode?'M9 3V9H3 M15 3V9H21 M3 15H9V21 M15 21V15H21':'M3 9V3H9 M15 3H21V9 M3 15V21H9 M15 21H21V15',fullscreen)}
    </div>
    <div className="vision-bottom">
      {title}
    {!video && <div className="vision-dock" role="group" aria-label={t("Scena", "Scene")}>
      <button type="button" aria-label={t("Scena precedente", "Previous scene")} onClick={()=>setScene(i=>(i+scenes.length-1)%scenes.length)}>
        <svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19"/></svg>
      </button>
      <label className="vision-list" style={{color:labelInk(light)}}>
        <span aria-hidden="true">{String(scene+1).padStart(2,'0')}</span>
        <span aria-live="polite">{scenes[scene]}</span>
        <svg viewBox="0 0 24 24"><path d="M6 9L12 15L18 9"/></svg>
        <select aria-label={t("Scegli scena", "Choose scene")} value={scene} onChange={event=>setScene(Number(event.target.value))}>
          {scenes.map((name,i)=><option key={name} value={i} style={{backgroundColor:colors[name],color:labelInk(colors[name])}}>{String(i+1).padStart(2,'0')} · {name}</option>)}
        </select>
      </label>
      <button type="button" aria-label={t("Scena successiva", "Next scene")} onClick={()=>setScene(i=>(i+1)%scenes.length)}>
        <svg viewBox="0 0 24 24"><path d="M9 5L16 12L9 19"/></svg>
      </button>
    </div>}
      {transport}
    </div>
  </div>;
}
