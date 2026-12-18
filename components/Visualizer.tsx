'use client';
import { useLanguage } from './LocaleProvider';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { AudioCapture, AudioStatus } from '../lib/audio-capture.ts';
import { animate, scenes } from '../lib/visual.ts';


export default function Visualizer({open,capture,status,playing,children}:{
  children?:ReactNode; open:boolean; capture:RefObject<AudioCapture|null>; status:AudioStatus; playing:boolean;
}) {
  const { t } = useLanguage();
  const stage=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const engine=useRef<ReturnType<typeof animate>|null>(null);
  const frozen=useRef(false);
  const active=useRef(playing);
  const [scene,setScene]=useState(0);
  const [paused,setPaused]=useState(false);
  const [full,setFull]=useState(false);
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>{active.current=playing;},[playing]);
  useEffect(()=>{
    if(!open || !canvas.current) return;
    engine.current=animate(canvas.current,scene,()=>capture.current?.analyser??null,()=>active.current,frozen.current);
    return ()=>{engine.current?.destroy();engine.current=null;};
  },[open,scene,capture]);
  useEffect(()=>{frozen.current=paused;engine.current?.pause(paused);},[paused]);
  useEffect(()=>{
    const sync=()=>setFull(document.fullscreenElement===stage.current);
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setExpanded(false);};
    document.addEventListener('fullscreenchange',sync);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('fullscreenchange',sync);document.removeEventListener('keydown',escape);};
  },[]);
  async function fullscreen(){
    if(expanded) return setExpanded(false);
    if(document.fullscreenElement) return document.exitFullscreen();
    try { await stage.current!.requestFullscreen(); } catch { setExpanded(true); }
  }
  const label=paused?t("Visual in pausa", "Visuals paused"):status==='running'?'Audio live':status==='idle'||status==='selecting'?'Ambient':t("In attesa di audio", "Waiting for audio");
  return <div ref={stage} className={'vision v'+scene+(expanded?' expanded':'')} role="region" aria-label={t("Visualizzatore musicale", "Music visualizer")}>
    {open && <canvas key={scene} ref={canvas} aria-hidden="true"/>}
    {children}
    <div className="vision-head">
      <span><i/>{label}</span>
      <button type="button" aria-label={paused?t("Riprendi visual", "Resume visuals"):t("Pausa visual", "Pause visuals")} onClick={()=>setPaused(!paused)}>
        <svg viewBox="0 0 24 24"><path d={paused?'M7 4L20 12 7 20Z':'M8 5V19 M16 5V19'}/></svg>
      </button>
      <button type="button" aria-label={full||expanded?t("Esci da schermo intero", "Exit full screen"):t("Schermo intero", "Full screen")} onClick={fullscreen}>
        <svg viewBox="0 0 24 24"><path d={full||expanded?'M9 3V9H3 M15 3V9H21 M3 15H9V21 M15 21V15H21':'M3 9V3H9 M15 3H21V9 M3 15V21H9 M15 21H21V15'}/></svg>
      </button>
    </div>
    <div className="vision-dock" role="group" aria-label={t("Scena", "Scene")}>
      <button type="button" aria-label={t("Scena precedente", "Previous scene")} onClick={()=>setScene(i=>(i+scenes.length-1)%scenes.length)}>
        <svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19"/></svg>
      </button>
      <label className="vision-list">
        <span aria-hidden="true">{String(scene+1).padStart(2,'0')}</span>
        <span aria-live="polite">{scenes[scene]}</span>
        <svg viewBox="0 0 24 24"><path d="M6 9L12 15L18 9"/></svg>
        <select aria-label={t("Scegli scena", "Choose scene")} value={scene} onChange={event=>setScene(Number(event.target.value))}>
          {scenes.map((name,i)=><option key={name} value={i}>{String(i+1).padStart(2,'0')} · {name}</option>)}
        </select>
      </label>
      <button type="button" aria-label={t("Scena successiva", "Next scene")} onClick={()=>setScene(i=>(i+1)%scenes.length)}>
        <svg viewBox="0 0 24 24"><path d="M9 5L16 12L9 19"/></svg>
      </button>
    </div>
  </div>;
}
