import { createMusic } from './music.ts';
import { translucent } from './visual-color.ts';
import { createAmbient } from './ambient.ts';
import { attachCheetah, kineticScenes } from './kinetic-scenes.ts';
import { extraScenes as previousScenes } from './extra-scenes.ts';
const extraScenes = [...previousScenes,...kineticScenes];
const { sin, cos, PI, exp, min, max } = Math;
const tau = PI * 2;
const hueDrift = { degrees: 14, seconds: 36 };
const prism=['#ac65ff','#456aff','#00e8ff','#22ffa4','#e6fb49','#ff8035','#ff3283'];

function createWarpPalette(report?:(color:string)=>void){
  const hold=()=>2+Math.random()*6;
  const fade=5;
  let start=Math.floor(Math.random()*prism.length), remaining=hold();
  report?.(prism[start]);
  const colors=['','',''];
  return (dt:number)=>{
    remaining-=dt;
    const u=min(1,max(0,-remaining/fade));
    const blend=u*u*(3-2*u);
    // Slide a three-colour window through the Prism EQ spectrum.
    for(let i=0;i<3;i++){
      const a=prism[(start+i)%prism.length],b=prism[(start+i+1)%prism.length];
      colors[i]=u===0?a:'#'+[1,3,5].map(k=>{
        const from=parseInt(a.slice(k,k+2),16),to=parseInt(b.slice(k,k+2),16);
        return ('0'+Math.round(from+(to-from)*blend).toString(16)).slice(-2);
      }).join('');
    }
    if(u===1){
      start=(start+1)%prism.length;
      remaining=hold();
    }
    return colors;
  };
}

const originals = ['Prism EQ','Spectrum','Halo','Silk','Warp','Eclipse','Outrun','Medusa','Tesseract','Space Traveller','Nebula','Papillon','Tesla'];
// Keep renderer IDs stable when rearranging the shared web and TV picker.
const rendererNames = [...originals,...extraScenes.map(effect=>effect.name)];
export const scenes = [
  'Prism EQ','Spectrum','Monolith','Cascade',
  'Silk','Chiffon','Platinum','Aurora','Fibre',
  'Dunes','Caldera','Outrun','Fjord',
  'Warp','Space Traveller','Nebula','Eclipse','Orrery','Comet','Pulsar',
  'Halo','Cathedral','Mosaic','Chrysalis','Lace',
  'Papillon','Murmuration','Medusa','Cheetah','Opal','Drops','Kelp',
  'Tesla','Helix','Tesseract','Knot',
  'Parallax','Roulette','Phantom Gallop','Moiré','Vortex'
];
const rendererIds = scenes.map(name=>rendererNames.indexOf(name));
if(rendererNames.length!==scenes.length || rendererNames.some(name=>scenes.indexOf(name)<0)){
  throw new Error('Scene picker and renderers are out of sync');
}
const palettes = [
  ['#51faff','#6384ff','#cc6bff','#ff658f'],
  ['#37ffba','#9cfe58','#ffcd48','#ff583b'],
  ['#ff436f','#ff983d','#fb57fa','#834fff'],
  ['#ffec99','#ff8036','#ff4934','#ffcb75'],
  ['#54eeff','#6150ff','#fe45bb','#ffab52'],
  ['#74ffef','#267fff','#a385ff','#fb83ec'],
  ['#c5ff57','#36cc82','#63fff0','#f4ffce'],
  ['#80edff','#3746cd','#ee89ff','#ffffff'],
  ['#f5eee4','#909fb6','#cfdaec','#e1c4b8'],
  ['#ff4a96','#ff7038','#ffca54','#fff4cc'],
  ['#6defff','#416aff','#ae68ff','#ffebff']
];

// Phase-shifted sweeps keep the glass, electrode and sparks in the same gamut.
// Return hex so the TV canvas can reuse translucent() for gradient stops.
function hueHex(hue:number,lightness:number,saturation=.94){
    const amplitude=saturation*Math.min(lightness,1-lightness);
    function channel(offset:number){
      const k=(offset+hue/30)%12;
      return Math.round(255*(lightness-amplitude*Math.max(-1,Math.min(k-3,9-k,1))));
    }
    return '#'+(0x1000000+channel(0)*65536+channel(8)*256+channel(4)).toString(16).slice(1);
}
function tesseractPalette(seconds:number){
  const shift=seconds*6%360;
  return [hueHex(81+shift,.67,1),hueHex(150+shift,.506,.595),hueHex(174+shift,.694,1),
    hueHex(73+shift,.904,1),hueHex(255+shift,.73,1)];
}
function teslaPalette(seconds:number){
  function tone(phase:number,lightness:number){
    return hueHex(274+56*cos(turnTesla+phase),lightness);
  }
  const turnTesla=tau*seconds/72;
  return [
    tone(PI,.66),tone(1.7,.58),tone(.9,.71),tone(0,.92),
    tone(0,.62),tone(1.55,.62),tone(PI,.61),tone(-.72,.62),
    tone(1.7,.22),tone(2.1,.075),tone(1.95,.15),tone(1.65,.39),
    tone(PI,.85),tone(-.72,.46),tone(0,.83),tone(1.55,.9)
  ];
}

export function animate(canvas: HTMLCanvasElement, index: number, signal: () => AnalyserNode | null,
  playing: () => boolean, initialPause: boolean, onFailure: () => void = ()=>{}, tv=false, rhythm?:()=>import('./rhythm.ts').RhythmSample, onInitialColor?:(color:string)=>void, limited=false,
  volumeSource?:()=>{getVolume?():number,isMuted?():boolean}|undefined|null) {
  let volumeScale=1;
  let paused=initialPause;
  let hueTime=0;
  const ctx = canvas.getContext('2d')!;
  if(!ctx) throw new Error('Canvas unavailable');
  const pixels=limited?[384*216,512*288]:[768*432,960*540,1280*720,1920*1080];
  const density=limited?[.10,.16]:[.25,.45,.7,1];
  let quality=limited?1:tv?2:3, slow=0, fast=0, stopped=false;
  const renderer=rendererIds[index];
  const scene=renderer-2;
  const extra=extraScenes[renderer-originals.length];
  let painted=false;
  const clip=extra?.name==='Cheetah'?attachCheetah(ctx,()=>{painted=false;refresh();},fail):null;
  const warpPalette=scene===2 ? createWarpPalette(onInitialColor) : null;
  let warpTempo=120,warpFlow=.5,warpEnergy=0;
  const levels=new Float32Array(1024), peaks=new Float32Array(1024);
  const fft=new Float32Array(1024);
  let top=0,bottom=0;
  const bins = new Uint8Array(1024);
  const ambient = createAmbient();
  const drums={kick:0,snare:0,hat:0,bpm:120,beat:0};
  const analyse=createMusic(scene===0 || extra?.name==='Monolith');
  const haloLight=scene===0 ? createHaloLight(onInitialColor) : null;
  const silkTint=scene===1 ? createSilkTint() : null;
  const school=scene===5 ? createSchool() : null;
  const eclipse=scene===3 ? createEclipsePath() : null;
  const flight=scene===9 ? {beats:0,tempo:120,bass:0,mid:0,high:0,cells:new Float32Array(13)} : null;
  let swimSpeed=.42, bellPulse=0;
  const nebula=scene===8 ? createNebula(tv?min(960,canvas.clientWidth):canvas.clientWidth,()=>density[quality]) : null;
  const travel=scene===7 ? createTraveller(()=>density[quality],onInitialColor) : null;
  const reduced = typeof matchMedia==='undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
  let moving=false, releaseStart=0;
  let muteTimer: ReturnType<typeof setTimeout> | undefined;
  const silent={running:false,time:0,beat:0,bpm:120};
  let w=0,h=0, frame=0, last=0, age=0, t=0, lowLevel=0, midLevel=0, highLevel=0, visible=true;
  const stars = Array.from({length:limited?100:540}, (_,i)=>[i*2.39996,Math.random(),Math.random()]);
  function band(lo:number,hi:number, hz:number) {
    const start=Math.floor(lo/hz), end=min(bins.length,Math.ceil(hi/hz));
    let sum=0;
    for(let i=start;i<end;i++) sum+=bins[i];
    return sum/(255*max(1,end-start));
  }
  function draw(now:number) {
    if(stopped)return;
    try{render(now);}catch{fail();}
  }
  function render(now:number) {
    frame=0;
    if(!visible || !w || !h){clip?.pause();return;}
    const meter=signal();
    const playerRunning=playing();
    let audible=playerRunning;
    if(playerRunning && !meter){
      try{
        const player=volumeSource?.();
        audible=!player?.isMuted?.() && player?.getVolume?.()!==0;
      }catch{ /* Keep the playback event authoritative while the iframe changes. */ }
    }
    const driven=!!meter || audible;
    const frozen=paused || !!reduced?.matches;
    // Slow the scene clock itself so time, hue and beat-driven effects stop together.
    if(driven && !frozen){
      moving=true;
      releaseStart=0;
    }else if(moving && !releaseStart){
      releaseStart=now;
    }
    const progress=releaseStart ? min(1,max(0,(now-releaseStart)/2000)) : 0;
    if(progress>=1 || frozen) moving=false;
    const motion=moving ? 1-progress*progress*(3-2*progress) : 0;
    const still=!moving;
    if(still){
      last=0;
      clip?.pause();
      // YouTube does not send a playback event when the volume is restored.
      if(!frozen && playerRunning && !driven && muteTimer===undefined){
        muteTimer=setTimeout(()=>{muteTimer=undefined;wake();},250);
      }
      if(!frozen && painted)return;
    }else frame=requestAnimationFrame(draw);
    const elapsed=now-last;
    if(!still && last && elapsed < (limited?[80,62][quality]:tv?[48,39,32,15][quality]:driven?15:32)) return;
    if(!still && last && !document.hidden){
      slow=elapsed>(limited?(quality?125:190):tv && quality>0?[100,80,60,30][quality]:125)?slow+1:0;
      fast=elapsed<[57,54,38,20][quality]?fast+1:0;
      if(slow>=8){
        if(!tv || quality===0)return fail();
        quality--;slow=fast=0;measure();
      }else if(tv && !limited && quality<3 && fast>=300){
        quality++;slow=fast=0;measure();
      }
    }
    const sync=meter ? null : driven ? rhythm?.() : silent;
    const dt=min(limited ? .12 : .05,elapsed/1000)*motion;
    const colors=scene===6 ? tesseractPalette(hueTime) : scene===10 ? teslaPalette(hueTime) : warpPalette ? warpPalette(still?0:dt) : palettes[max(0,scene)];
    if(!still)last=now;
    painted=true;
    clip?.setMotion(motion);
    age+=dt;
    const intro=still||!dt?0:exp(-age*4);
    if(meter && (!still || age===dt)) {
      if(scene<0) meter.getFloatFrequencyData(fft);
      else meter.getByteFrequencyData(bins);
      const hz=meter.context.sampleRate/meter.fftSize;
      const smooth=(v:number,target:number)=>v+(target-v)*(1-exp(-dt*(target>v?30:6)));
      lowLevel=smooth(lowLevel,band(35,165,hz));
      midLevel=smooth(midLevel,band(220,1900,hz));
      highLevel=smooth(highLevel,band(3200,11000,hz));
    } else if(!meter) {
      ({bass:lowLevel,mid:midLevel,high:highLevel}=ambient(still?0:dt,bins,fft,sync,drums));
    }
    const music=analyse(bins,meter?meter.context.sampleRate/meter.fftSize:48000/2048,still?0:dt,undefined,undefined,meter?undefined:drums);
    // Keep the smoothed spectrum separate so accents never feed back into the next frame.
    const bass=min(1,.79*lowLevel+.49*music.kick);
    const mid=min(1,.82*midLevel+.42*music.snare);
    const high=min(1,.73*highLevel+.54*music.hat);
    if(!still){
      if(flight){
        // Ease tempo changes and correct phase gradually without jumping on kick onsets.
        flight.tempo+=(music.bpm-flight.tempo)*(1-exp(-dt*1.6));
        const advance=dt*flight.tempo/60;
        const error=music.beats-flight.beats-advance;
        flight.beats+=advance+dt*max(-.24,min(.24,error*1.4));
        t+=dt*(.58+.22*flight.tempo/120);
        const blend=1-exp(-dt*3);
        flight.bass+=(bass-flight.bass)*blend;
        flight.mid+=(mid-flight.mid)*blend;
        flight.high+=(high-flight.high)*blend;
        for(let i=0;i<flight.cells.length;i++){
          flight.cells[i]+=(bins[3+i*i]/255-flight.cells[i])*blend;
        }
      }else if(school){
        // Let the bell expand on a kick and drift back more slowly between beats.
        bellPulse+=(bass-bellPulse)*(1-exp(-dt*(bass>bellPulse?7:3.5)));
        swimSpeed+=(music.speed+.2*lowLevel-swimSpeed)*(1-exp(-dt*3));
        t+=dt*swimSpeed;
      }else if(warpPalette){
        warpTempo+=(music.bpm-warpTempo)*(1-exp(-dt*.9));
        warpEnergy+=(music.energy-warpEnergy)*(1-exp(-dt*2));
        warpFlow=.5+.5*sin(tau*music.beats/64);
        t+=dt*(warpTempo/120)*(.42+1.35*warpFlow);
      }else t+=dt*(music.speed+.34*lowLevel)+intro*dt*3;
    }
    // Shift the entire canvas at a steady pace, independent of the beat.
    if(!still) hueTime+=dt;
    const haloState=haloLight;
    const hue=extra?.name==='Phantom Gallop' ? hueTime*6 : haloState ? 0 : scene===6 || scene===10 || extra || warpPalette || travel || school || scene===1 ? 0 : hueDrift.degrees*sin(tau*hueTime/hueDrift.seconds);
    if(!limited)canvas.style.filter=`hue-rotate(${hue.toFixed(2)}deg)`;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,canvas.width/2,canvas.height/2);
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle=clip?'#000':'#04050b';ctx.fillRect(-w/2,-h/2,w,h);
    const safeW=max(1,w*.92), safeH=max(1,h-top-bottom);
    if(extra){
      ctx.save();
      ctx.globalAlpha=1;
      if(extra.name!=='Opal' && extra.name!=='Vortex' && extra.name!=='Moiré') ctx.translate(0,(top-bottom)/2);
      extra.draw(ctx,w,clip || extra.name==='Caldera'?safeH:h,min(safeW,safeH)/2,t,bass,mid,high,hueTime,still,music);
      ctx.restore();
      return;
    }
    const r=scene===2 ? Math.hypot(w,h)*.69 : min(h,w)*.34;
    if(travel || nebula){
      ctx.save();
      if(nebula) nebula(ctx,w,h,t,bass,.4*mid+.6*music.bands[3],high,colors);
      else travel?.(ctx,w,h,still?0:dt,music.beats,mid,high);
      ctx.restore();
      return;
    }
    if(haloState){
      ctx.save();
      ctx.translate(0,(top-bottom)/2);
      ctx.scale(1-.62*intro,1-.62*intro);
      drawHalo(ctx,haloState,safeW,safeH,t,bass,mid,high,hueTime,music.columns,limited?80:quality<2?112:176);
      ctx.restore();
      return;
    }
    const halo=ctx.createRadialGradient(0,0,0,sin(t*.31)*w*.09,cos(t*.42)*h*.06,max(w,h)*.69);
    const glow=(alpha:number)=>translucent(colors[1],alpha);
    halo.addColorStop(0,glow(0x10));halo.addColorStop(.45,glow(0x26));halo.addColorStop(1,'transparent');
    ctx.fillStyle=halo;ctx.fillRect(-w/2,-h/2,w,h);
    ctx.globalCompositeOperation='lighter';
    if(scene<0) {
      ctx.translate(0,(top-bottom)/2);
      drawMeter(ctx,scene===-2,safeW,safeH,t,dt,levels,peaks,fft,meter,intro);
      return;
    }
    if(scene!==10) for(let i=0;i<min(stars.length,540*density[quality]);i++) {
      const [a,d,s]=stars[i];
      const depth=(d+t*(scene===2 ? .18 : .023))%1;
      const distance=depth*depth*Math.hypot(w,h)*.55+min(w,h)*.1;
      const size=(.35+s*1.45)*(1+(warpPalette?warpEnergy:flight?.high??high));
      ctx.fillStyle=colors[s>.5?0:2];ctx.globalAlpha=(.15+s*.65)*sin(depth*PI);
      if(scene===1) ctx.globalAlpha*=.28;
      ctx.fillRect(cos(a)*distance,sin(a)*distance,size,size);
    }
    const immersive=scene===2 || scene===4;
    if(!immersive) {
      ctx.translate(0,(top-bottom)/2);
      ctx.scale(1-.62*intro,1-.62*intro);
    }
    if(silkTint) {
      ctx.save();
      drawSilk(ctx,safeW,safeH,t,bass,mid,high,hueTime,silkTint(still?0:dt));
      ctx.restore();
      ctx.globalAlpha=1;
      return;
    }
    const ink=warpPalette ? ctx.createLinearGradient(-w*.36,0,w*.36,0) : ctx.createLinearGradient(-r,-r*.45,r,r*.45);
    colors.forEach((c,i)=>ink.addColorStop(i/(colors.length-1),c));
    ctx.strokeStyle=ink;
    ctx.globalAlpha=1;
    if(scene>=3) {
      if(scene===6){
        // A live input can drive this scene independently of YouTube's volume.
        try{
          const player=meter ? null : volumeSource?.();
          const volume=meter ? 75 : player?.isMuted?.() ? 0 : player?.getVolume?.();
          if(typeof volume==='number' && Number.isFinite(volume))volumeScale=max(0,min(1,volume/75));
        }catch{ /* Keep the last scale while the iframe is being replaced. */ }
        if(!volumeScale)return;
      }
      ctx.save();
      // Half extents include motion and the loudest possible input.
      const bounds=[[1,1],[1,1.15],[1.04,1.21],[1.28,1.28],[1,1],[1.81,1.55],[1.55,1.27],[1,1]];
      const [rx,ry]=bounds[scene-3];
      const unit=scene===4 ? h/2 :
        min(safeW/(2*rx),safeH/(2*ry));
      ctx.scale(unit*volumeScale,unit*volumeScale);
      if(school) school(ctx,safeW/unit,safeH/unit,unit*canvas.width/w,still?0:dt,t,bellPulse,mid,high,colors,bins);
      else if(flight) drawScene(ctx,scene,safeW/unit,safeH/unit,t,flight.bass,flight.mid,flight.high,colors,bins,174,0,flight);
      else drawScene(ctx,scene,(immersive?w:safeW)/unit,(immersive?h:safeH)/unit,t,bass,mid,high,colors,bins,174,eclipse?.(hueTime));
      ctx.restore();
      return;
    }
    const layers=80, steps=w<540?144:200;
    for(let j=0;j<layers;j++) {
      // Fade in the midpoints of existing gaps without moving the original rings.
      const mix=j%4===0 ? 1 : j%2===0 ? min(1,warpFlow*2) : max(0,warpFlow*2-1);
      if(mix<.001)continue;
      const opacity=mix*mix*(3-2*mix);
      const z=(j/layers+t*.16)%1;
      ctx.beginPath();
      for(let i=0;i<=steps;i++) {
        const a=i/steps*tau;
        const radius=r*(.055+(.97+.08*warpEnergy)*z**2)*(1+.115*cos(6*a+t+z*6)+warpEnergy*.06);
        const angle=a+z*2-t*.4;
        ctx.lineTo(radius*cos(angle)+w*.12*(1-z)*sin(z*5+t),
          radius*sin(angle)+h*.13*(1-z)*cos(z*4+t));
      }
      ctx.closePath();
      ctx.globalAlpha=min(1,z*10,(1-z)*6)*.8*opacity;
      ctx.lineWidth=.6+z*z*2;
      ctx.stroke();
      if(j%5===0) {
        ctx.globalAlpha*=.16;ctx.lineWidth=6+warpEnergy*8;ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  }
  function refresh(){
    if(stopped)return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(draw);
  }
  function wake(){
    if(!stopped && !paused && !frame && visible)refresh();
  }
  const head=canvas.parentElement?.querySelector<HTMLElement>('.vision-head');
  const controls=canvas.parentElement?.querySelector<HTMLElement>('.vision-bottom');
  function measure(){
    painted=false;
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(limited){
      const ratio=min(1,640/max(w,1),360/max(h,1));
      w=Math.round(w*ratio);h=Math.round(h*ratio);
    }
    top=head ? head.offsetTop+head.offsetHeight+12 : tv?0:65;
    bottom=controls ? h-controls.offsetTop+12 : tv?0:76;
    const scale=min(window.devicePixelRatio||1,1.75,Math.sqrt((tv?pixels[quality]:2400000)/max(1,w*h)));
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  function resizeCanvas(){
    if(stopped)return;
    try{measure();refresh();}catch{fail();}
  }
  const resize=limited||typeof ResizeObserver==='undefined'?null:new ResizeObserver(resizeCanvas);
  const visibility=limited||typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;refresh();
  });
  function destroy(){
    stopped=true;
    clearTimeout(muteTimer);
    clip?.destroy();
    cancelAnimationFrame(frame);
    canvas.style.removeProperty('filter');
    resize?.disconnect();
    visibility?.disconnect();
    window.removeEventListener('resize',resizeCanvas);
    canvas.removeEventListener('contextlost',fail);
    reduced?.removeEventListener?.('change',refresh);
  }
  function fail(){
    if(stopped)return;
    destroy();
    onFailure();
  }
  try{
    visibility?.observe(canvas);resize?.observe(canvas);
    if(head) resize?.observe(head);
    if(controls) resize?.observe(controls);
    if(!resize)window.addEventListener('resize',resizeCanvas);
    canvas.addEventListener('contextlost',fail);
    reduced?.addEventListener?.('change',refresh);
    resizeCanvas();
  }catch{fail();}
  return {
    resize:resizeCanvas,
    wake,
    pause(value:boolean){
      paused=value;
      if(value){clip?.pause();moving=false;last=0;}
      // Keep every pixel intact, including the pending first paint after a resize.
      if(value && extra && 'freezeFrame' in extra && extra.freezeFrame){
        if(painted) cancelAnimationFrame(frame);
        return;
      }
      if(value && !(extra && 'illusion' in extra && extra.illusion)) cancelAnimationFrame(frame);
      else refresh();
    },
    destroy
  };
}

// Bake turbulent gas and foreground dust once. Their different angular speeds
// let the dark lanes drift across the illuminated arms.
function createNebula(width:number,density:()=>number){
  const grid=new Float32Array(65536);
  for(let i=0;i<grid.length;i++)grid[i]=Math.random()-.5;
  function noise(x:number,y:number){
    const i=Math.floor(x),j=Math.floor(y);
    let u=x-i,v=y-j;
    u*=u*(3-2*u);v*=v*(3-2*v);
    const k=(i+j*256)&65535;
    return (grid[k]*(1-u)+grid[(k+1)&65535]*u)*(1-v)
      +(grid[(k+256)&65535]*(1-u)+grid[(k+257)&65535]*u)*v;
  }
  const n=width>0 && width<560 ? 512 : 768;
  function sheet(){
    const layer=document.createElement('canvas');
    layer.width=layer.height=n;
    return layer.getContext('2d')!;
  }
  const gas=sheet(),mist=sheet(),dust=sheet();
  const g=gas.createImageData(n,n),m=mist.createImageData(n,n),d=dust.createImageData(n,n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i-n/2)*3/n,y=(j-n/2)*3/n,r=Math.sqrt(x*x+y*y);
    if(r>1.49)continue;
    const a=Math.atan2(y,x),k=(j*n+i)*4;
    let u=5*x+noise(3*x,3*y)*1.6,v=5*y+noise(3*y,3*x+12)*1.6;
    let f=0,amp=1;
    for(let b=0;b<7;b++){
      f+=amp*noise(u,v);
      const q=1.65*u-1.23*v;
      v=1.23*u+1.65*v;u=q;amp*=.62;
    }
    const phase=2*a-6.3*Math.log(.16+r)+1.55*f+.5*sin(3*a+4*r);
    const arm=.5+.5*cos(phase);
    const fall=min(1,(1.49-r)*3.2);
    const flux=fall*(.055+.84*arm**3+.18*arm)*exp(1.95*f);
    // Warm central bulge, blue stellar arms and sparse rose emission knots.
    const bulge=exp(-r*4.8);
    const emission=max(0,sin(phase+2*f+3*r))**6*max(0,f+.15);
    // Keep dark gaps between the arms and soften bright knots before clipping.
    const light=flux/(1+.67*flux)+.035*fall/(1+2*flux);
    g.data[k]=light*(120+205*bulge+78*emission);
    g.data[k+1]=light*(138+133*bulge-12*emission);
    g.data[k+2]=light*(173+61*bulge-19*emission);
    g.data[k+3]=255;
    // Muted teal and dusty rose share the same warm core.
    const copper=.5+.5*sin(phase+3*f+4*r);
    m.data[k]=light*(103+73*copper+176*bulge);
    m.data[k+1]=light*(157-25*copper+123*bulge);
    m.data[k+2]=light*(170-42*copper+77*bulge);
    m.data[k+3]=255;
    d.data[k]=25;d.data[k+1]=16;d.data[k+2]=13;
    d.data[k+3]=fall*min(215,max(0,480*(f+.23)))*(.5+.5*cos(phase+1.1))**3;
  }
  gas.putImageData(g,0,0);mist.putImageData(m,0,0);dust.putImageData(d,0,0);
  const stars=Array.from({length:2100},(_,i)=>{
    const r=1.55*Math.random(),a=3.15*Math.log(.16+r)+PI*(i%2)+(Math.random()-.5)**3*10;
    return {x:r*cos(a),y:r*sin(a),s:Math.random(),phase:Math.random()*tau};
  });
  return (c:CanvasRenderingContext2D,w:number,h:number,t:number,bass:number,mid:number,high:number,p:string[])=>{
    const unit=max(w,h)*.69*(1+.045*bass);
    c.scale(unit,unit);
    c.rotate((h>w?PI/2:0)-.32+.09*sin(t*.23));
    c.scale(1,.74+.045*sin(t*.32)+.135*mid);
    c.rotate(t*.115);
    c.globalCompositeOperation='lighter';
    const tint=.5-.5*cos(t*.17), brightness=.82+.08*mid;
    c.globalAlpha=brightness*(1-tint);
    c.drawImage(gas.canvas,-1.5,-1.5,3,3);
    c.globalAlpha=brightness*tint;
    c.drawImage(mist.canvas,-1.5,-1.5,3,3);
    c.save();c.rotate(.17*sin(t*.45)+.06*mid);
    c.globalCompositeOperation='source-over';c.globalAlpha=.58;
    c.drawImage(dust.canvas,-1.5,-1.5,3,3);c.restore();
    function flare(x:number,y:number,r:number,color:string,power:number){
      const light=c.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,'#ffffff');light.addColorStop(.14,color);
      light.addColorStop(1,translucent(color,0));
      c.globalAlpha=power;c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
    }
    c.save();c.rotate(.14*sin(t*.48));
    for(let i=0;i<stars.length*density();i++){
      const {x,y,s,phase}=stars[i];
      const blink=.51+.24*sin(phase+t*(1+s*2));
      const size=(.55+s**5*1.45+high*.32)/unit;
      if(s>.98)flare(x,y,.012+.016*high,p[2],blink*.72);
      c.fillStyle=s>.75?p[0]:p[2];c.globalAlpha=blink;
      c.fillRect(x,y,size,size);
    }
    c.restore();
    c.rotate(-t*.115);
    flare(0,0,.31+.10*bass,p[3],.16);
    flare(0,0,.092+.04*bass,p[0],.48);
    c.scale(1,.028);
    flare(0,0,.42+.22*high,p[0],.14);
  };
}

function createTraveller(density:()=>number,report?:(color:string)=>void){
  const field=Array.from({length:1000},(_,i)=>{
    const a=i*2.399963;
    return {x:cos(a),y:sin(a),depth:Math.random(),size:Math.random()};
  });
  const duration=()=>32+16*Math.floor(Math.random()*3);
  let hue=Math.random()*360;
  report?.('hsl('+hue+',76%,80%)');
  let distance=0,start=1,span=duration(),accelerating=true,voice=0,lightLevel=0;
  return (c:CanvasRenderingContext2D,w:number,h:number,dt:number,beat:number,mid:number,high:number)=>{
    // Keep the turning points on whole beats, with zero acceleration at each end.
    while(beat>=start+span){
      start+=span;
      span=duration();
      accelerating=!accelerating;
    }
    const progress=max(0,beat-start)/span;
    const speed=.62+(accelerating ? -.44 : .44)*cos(PI*progress);
    const blend=1-exp(-dt*2.5);
    voice+=(mid-voice)*blend;
    lightLevel+=(high-lightLevel)*blend;
    distance=(distance+speed*dt)%1;
    // Rotate adjacent hues together, widening the range slightly at speed.
    hue=(hue+dt*5)%360;
    const spread=22+speed*10;
    const tint=(offset:number,saturation:number,luminance:number,alpha=1)=>
      'hsla('+(hue+offset*spread+360)%360+','+saturation+'%,'+luminance+'%,'+alpha+')';
    const trails=[tint(-1,68,70),tint(0,76,80),tint(1,72,67),
      tint(.45,65,76),tint(-.25,44,92)];
    c.globalCompositeOperation='lighter';
    const radius=min(w,h)*.56;
    const light=c.createRadialGradient(0,0,0,0,0,radius);
    light.addColorStop(0,tint(-.25,48,96));
    light.addColorStop(.014,tint(0,78,80,.74));
    light.addColorStop(.08,tint(.45,72,55,.45));
    light.addColorStop(.36,tint(1,60,36,.16));
    light.addColorStop(1,'transparent');
    c.fillStyle=light;c.fillRect(-radius,-radius,2*radius,2*radius);
    c.scale(w/2,h/2);
    const count=(w<600?500:field.length)*density();
    c.lineCap='round';
    for(let i=0;i<count;i++){
      const {x,y,depth,size}=field[i];
      const u=(depth+distance)%1;
      // Project both ends of the exposure along the same ray.
      const near=.18+.23*size;
      const tail=max(0,u-speed*(.045+.08*size+.085*voice));
      const r=1.55*near*u/(1+near-u);
      const back=1.55*near*tail/(1+near-tail);
      const width=(.55+size*u*1.65)/min(w,h)*2;
      c.beginPath();c.moveTo(x*back,y*back);c.lineTo(x*r,y*r);
      c.strokeStyle=trails[i%trails.length];
      const alpha=min(1,u*7)*min(1,.25+.55*size+.24*lightLevel);
      if(size>.72){
        c.lineWidth=width*4;c.globalAlpha=alpha*.12;c.stroke();
      }
      c.lineWidth=width;c.globalAlpha=alpha;c.stroke();
    }
  };
}

function createHaloLight(report?:(color:string)=>void){
  const light=document.createElement('canvas');
  const palette=['#00eaff','#1760ff','#912aff','#ff1945','#ff8200','#ffed00','#00ff63'];
  report?.(palette[0]);
  return {light,colors:palette,dirty:true};
}

function drawHalo(c:CanvasRenderingContext2D,state:ReturnType<typeof createHaloLight>,w:number,h:number,t:number,
  bass:number,mid:number,high:number,seconds:number,columns:Float32Array,count:number) {
  const radius=min(w,h)*(.156+.011*bass+.003*sin(t*1.6));
  const rotation=t*.21;
  const phase=rotation-seconds*tau/22.5;
  c.scale(radius,radius);
  c.globalCompositeOperation='lighter';

  // Feather the spectrum on both sides of the rim, keeping the centre dark.
  const extent=1.65;
  const {light,colors}=state;
  const size=384;
  if(state.dirty){
    if(light.width!==size || light.height!==size) light.width=light.height=size;
    const g=light.getContext('2d')!;
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,size,size);
    g.globalCompositeOperation='source-over';
    g.translate(size/2,size/2);
    g.scale(size/(2*extent),size/(2*extent));
    const bloom=g.createRadialGradient(0,0,0,0,0,extent);
    for(let i=0;i<=128;i++){
      const d=Math.abs(i*extent/128-1);
      const alpha=.69*exp(-d*23)+.31*exp(-d*6);
      bloom.addColorStop(i/128,`rgba(255,255,255,${alpha})`);
    }
    g.fillStyle=bloom;
    g.fillRect(-extent,-extent,2*extent,2*extent);
    g.globalCompositeOperation='source-in';
    g.fillStyle=haloSpectrum(g,0,colors);
    state.dirty=false;
    g.fillRect(-extent,-extent,2*extent,2*extent);
  }
  c.save();
  c.rotate(phase);
  c.globalAlpha=.72+.28*bass;
  c.drawImage(light,-extent,-extent,2*extent,2*extent);
  c.restore();
  c.strokeStyle=haloSpectrum(c,phase,colors);

  // Mirror the spectrum around the bass axis and batch each layer in one path.
  c.save();
  c.lineCap='round';
  const width=4.65/count;
  for(let layer=0;layer<2;layer++){
    c.beginPath();
    for(let i=0;i<count;i++){
      const u=Math.abs(2*i/count-1)*(columns.length-1);
      const k=Math.floor(u);
      const level=min(1,columns[k]+(u-k)*(columns[min(k+1,columns.length-1)]-columns[k]));
      const angle=rotation+tau*i/count;
      const x=cos(angle),y=sin(angle);
      const tip=1.18+1.50*level;
      const start=layer?tip+.078:1.115;
      const end=layer?start+.016+.035*high:tip;
      c.moveTo(start*x,start*y);
      c.lineTo(end*x,end*y);
    }
    c.lineWidth=width*(layer?.78:1);
    c.globalAlpha=layer?.68+.32*high:.86;
    c.stroke();
    if(!layer){
      c.lineWidth=width*2.7;
      c.globalAlpha=.105+.065*bass;
      c.stroke();
      c.strokeStyle='white';
      c.lineWidth=width*.22;
      c.globalAlpha=.24+.24*mid;
      c.stroke();
      c.strokeStyle=haloSpectrum(c,phase,colors);
    }
  }
  c.restore();

  // Echo the moving filaments inward. Nested strokes feather each echo
  // without relying on canvas filters on older TVs.
  c.save();
  c.lineJoin='round';
  for(let j=1;j<=3;j++){
    const time=t-j*.38;
    const spread=.118+.012*sin(time*1.6)+.012*bass;
    const blur=.014*j*j+.012;
    c.beginPath();
    for(let i=0;i<180;i++){
      const a=i*tau/180;
      const wave=sin(3*a-time*1.3+2)+.44*sin(7*a+time*1.7-3);
      const veil=.5+.5*cos(2*a+time*.71+1);
      const d=1-j*spread+(.022+.048*mid)*wave*veil;
      c.lineTo(d*cos(a),d*sin(a));
    }
    c.closePath();
    for(let k=1;k<=8;k++){
      c.lineWidth=max(1/radius,blur*k/4);
      c.globalAlpha=(.52+.16*high)*(.64**(j-1))*(9-k)/36;
      c.stroke();
    }
  }
  c.restore();

  // Flowing strands converge into a single luminous edge.
  const steps=360;
  for(let j=0;j<20;j++){
    const v=j/19;
    c.beginPath();
    for(let i=0;i<steps;i++){
      const a=i*tau/steps;
      const wave=sin(3*a-t*1.3+v*4)+.44*sin(7*a+t*1.7-v*6);
      const veil=.5+.5*cos(2*a+t*.71+v*2);
      const r=1+(.014+.028*mid)*wave*veil*sin(PI*v);
      c.lineTo(r*cos(a),r*sin(a));
    }
    c.closePath();
    c.lineWidth=max(.75/radius,.004);
    c.globalAlpha=.19+.12*high;
    c.stroke();
  }
  c.beginPath();
  c.arc(0,0,1,0,tau);
  c.globalAlpha=1;
  c.lineWidth=max(1.6/radius,.014);
  c.stroke();
  c.strokeStyle='white';
  c.globalAlpha=.65+.35*high;
  c.lineWidth=max(.8/radius,.005);
  c.stroke();
}

function haloSpectrum(c:CanvasRenderingContext2D,phase:number,colors:string[]){
  const spectrum=typeof c.createConicGradient==='function'
    ? c.createConicGradient(phase,0,0)
    : c.createLinearGradient(-cos(phase),-sin(phase),cos(phase),sin(phase));
  for(let i=0;i<=colors.length;i++) spectrum.addColorStop(i/colors.length,colors[i%colors.length]);
  return spectrum;
}

function createSilkTint(){
  let elapsed=0, duration=6+Math.random()*6, split=false;
  return (dt:number)=>{
    elapsed+=dt;
    if(elapsed>=duration){
      elapsed-=duration;
      duration=6+Math.random()*6;
      split=!split;
    }
    const u=min(1,elapsed/5);
    const fade=u*u*(3-2*u);
    return 18+12*(split?fade:1-fade);
  };
}

function drawSilk(c:CanvasRenderingContext2D,w:number,h:number,t:number,
  bass:number,mid:number,high:number,colorSeconds:number,separation:number) {
  const x=w*.5, y=h*(.293+.046*bass), time=t*.38;
  const hue=185+360*(colorSeconds%120)/120;
  // Share the original thread budget across three neighbouring hues.
  const threads=min(176,max(72,Math.ceil(h*.4*2/3)));
  for(let layer=0;layer<3;layer++){
    const a=time+layer*tau/3, sign=layer===1?-1:1;
    const tint=hue+layer*separation;
    const ink=c.createLinearGradient(-x,0,x,0);
    for(const f of [0,1/7,6/7,1]){
      ink.addColorStop(f,`hsla(${tint},92%,60%,${min(1,f*7,(1-f)*7)})`);
    }
    c.strokeStyle=ink;
    const center=.28*sin(a*.81), lift=.55+.19*cos(a);
    const bend=.42*sin(a*.73)+.14*mid;
    for(let i=0;i<=threads;i++){
      const u=i/threads, v=2*u-1;
      const fold=sin(v*2.6+a), curl=cos(v*2.2-a*.76);
      const cx=x*(center+.26*v+.12*fold);
      const cy=sign*y*(.21*sin(a)+.43*fold+.16*v);
      // Mirrored control points keep the tangent continuous through the fold.
      const dx=x*(.28+bend*curl), dy=sign*y*(lift+.38*curl+.24*v);
      c.beginPath();
      c.moveTo(-x,sign*y*(.35*sin(a)+.65*v));
      c.bezierCurveTo(-x*.52,sign*y*(-1.25+.7*v+.3*curl),cx-dx,cy-dy,cx,cy);
      c.bezierCurveTo(cx+dx,cy+dy,x*.54,sign*y*(1.25-.7*v+.3*fold),x,sign*y*(.38*cos(a)-.62*v));
      const shine=exp(-110*(u-.5-.32*sin(a))**2);
      c.globalAlpha=(.065+.095*sin(PI*u)+(.12+.1*high)*shine);
      c.lineWidth=max(.75,h*.0035);
      c.stroke();
    }
  }
}

function pickFormation(){
  const roll=Math.random();
  return roll<.70 ? 1 : roll<.85 ? 2 : roll<.95 ? 4 : 9;
}

function createFormation(){
  const hold=()=>8+Math.random()*10;
  const transition=()=>1.8+Math.random()*1.4;
  let count:number=1, target:number=1, spread=0, remaining=hold(), duration=0;
  let average=0,previous=0,sinceBeat=0;
  let hue=174, startHue=hue, shift=0;
  return (dt:number,energy:number)=>{
    if(!dt) return {count,spread,hue};
    sinceBeat+=dt;
    average+=(energy-average)*(1-exp(-dt*3));
    const beat=sinceBeat>.25 && energy>average+.035 && energy>previous+.12*dt;
    if(beat) sinceBeat=0;
    previous=energy;

    if(duration===0){
      remaining-=dt;
      // Wait for an onset, with a fallback for sustained or silent passages.
      if(remaining<=0 && (beat || remaining<=-2.5)){
        target=pickFormation();
        if(count===target) remaining=hold();
        else duration=transition();
      }
    }
    if(duration>0){
      // A change between two groups passes through a single shared centre.
      const merging=count!==target && count!==1;
      if(spread===(merging?1:0)){
        startHue=hue;
        shift=75+Math.random()*90;
      }
      if(merging){
        spread=max(0,spread-dt/duration);
        if(spread===0){
          count=1;
          duration=target===1 ? 0 : transition();
        }
      } else {
        count=target;
        spread=min(1,spread+dt/duration);
        if(spread===1) duration=0;
      }
      const progress=merging ? 1-spread : spread;
      hue=(startHue+shift*progress*progress*(3-2*progress))%360;
      if(duration===0) remaining=hold();
    }
    return {count,spread,hue};
  };
}

function createSchool(){
  const layer=document.createElement('canvas');
  const ink=layer.getContext('2d')!;
  const advance=createFormation();
  return (ctx:CanvasRenderingContext2D,w:number,h:number,pixels:number,dt:number,
    t:number,bass:number,mid:number,high:number,p:string[],bins:Uint8Array)=>{
    const {count,spread,hue}=advance(dt,bass+.24*mid);
    if(!spread) return drawScene(ctx,5,w,h,t,bass,mid,high,p,bins,hue);

    // Render one live pose per frame so every filament stays in phase.
    const side=max(1,Math.ceil(2.56*pixels));
    if(layer.width!==side || layer.height!==side) layer.width=layer.height=side;
    ink.setTransform(1,0,0,1,0,0);
    ink.clearRect(0,0,side,side);
    ink.setTransform(side/2.56,0,0,side/2.56,side/2,side/2);
    ink.globalCompositeOperation='lighter';
    drawScene(ink,5,w,h,t,bass,mid,high,p,bins,hue);
    const cols=count===2 ? (w>=h?2:1) : Math.sqrt(count);
    const rows=count/cols;
    const ease=spread*spread*(3-2*spread);
    const target=min(.94,w/(2.08*cols),h/(2.42*rows));
    const size=2.56*(1+(target-1)*ease);
    const dx=min(w/cols,3.4*target),dy=min(h/rows,3.4*target);
    // Compensate for overlapping light as the copies separate and reunite.
    ctx.globalAlpha=(1+(count-1)*ease**2)/count;
    for(let i=0;i<count;i++){
      const x=(i%cols-(cols-1)/2)*dx*ease;
      const y=(Math.floor(i/cols)-(rows-1)/2)*dy*ease;
      ctx.drawImage(layer,x-size/2,y-size/2,size,size);
    }
  };
}

function createEclipsePath(){
  const approach=24,hold=14;
  let departure=approach+hold,reach=0,leg=0;
  return (seconds:number)=>{
    if(seconds<approach)return .5+.5*cos(PI*seconds/approach);
    if(seconds<departure)return 0;
    if(!leg){
      reach=.1+.65*Math.random();
      leg=8+16*reach;
    }
    const elapsed=seconds-departure;
    if(elapsed>=2*leg){
      departure+=2*leg+hold;
      leg=0;
      return 0;
    }
    return reach*(.5-.5*cos(PI*elapsed/leg));
  };
}

function drawScene(c:CanvasRenderingContext2D,scene:number,w:number,h:number,t:number,
  bass:number,mid:number,high:number,p:string[],bins:Uint8Array,medusaHue=174,excursion=0,
  flight?:{beats:number,cells:Float32Array}) {
  function stroke(alpha:number,width=.006) {
    c.globalAlpha=alpha;
    c.lineWidth=width;
    c.stroke();
  }
  function glow(x:number,y:number,r:number,color:string,opacity:number) {
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);light.addColorStop(1,translucent(color,0));
    c.fillStyle=light;c.globalAlpha=opacity;c.fillRect(x-r,y-r,2*r,2*r);
  }
  if(scene===3) {
    // The Moon just covers the photosphere at totality.
    const sun=.615, moon=.625, offset=.007+.062*(.5+.5*cos(t*.46))**3;
    const tilt=-.63+.14*sin(t*.31);
    c.rotate(tilt);
    glow(0,0,2.4,p[1],.17+.16*bass);
    const corona=c.createRadialGradient(0,0,sun,0,0,1.68);
    corona.addColorStop(0,'#fffada');
    corona.addColorStop(.025,translucent('#ffb454',0xbb));
    corona.addColorStop(.12,translucent('#ff6425',0x54));
    corona.addColorStop(.42,translucent('#ed4011',0x15));
    corona.addColorStop(1,translucent('#ff5210',0x00));
    c.fillStyle=corona;c.globalAlpha=.84;c.fillRect(-1.68,-1.68,3.36,3.36);
    // Group fine strands into broad, slowly curling coronal streamers.
    for(let i=0;i<640;i++){
      const a=i*tau/640, x=cos(a), y=sin(a);
      const plume=(.5+.5*cos(7*a+sin(11*a+t*.43)+.4*sin(t)))**3;
      const length=(.08+.21*x*x+.17*plume+.05*bass)*(.73+.27*sin(i*73));
      const curl=.13*sin(5*a+t*.38);
      c.beginPath();c.moveTo(sun*x,sun*y);
      for(let k=1;k<=8;k++){
        const u=k/8, r=sun+length*u, bend=curl*u*u;
        c.lineTo(r*x-y*bend,r*y+x*bend);
      }
      stroke((.018+.024*mid)*(.6+.4*sin(i*31)),.005+.006*plume);
    }
    // Let each prominence fade completely before its next location is chosen.
    for(let j=0;j<3;j++){
      const cycle=t/(13+j*3.7)+.22+j*.36;
      const event=Math.floor(cycle), seed=event*17+j*31;
      const age=(cycle-event)/(.46+.17*sin(seed+1));
      if(age>=1)continue;
      const life=sin(PI*age), size=(.5+.5*cos(seed+1.6))**2;
      const rise=(.055+.16*size)*life*(1+.15*mid);
      const width=.018+.035*size, drift=.032*sin(seed+age*PI)*life;
      c.save();c.rotate(j*2.4+event*3.88+.035*sin(t*.4+j));
      c.beginPath();c.moveTo(.607,-width);
      c.bezierCurveTo(sun+rise,drift-2*width,sun+rise*.83,drift+2*width,.607,width);
      c.strokeStyle='#ff3216';stroke(.27*life,.016+.013*size);
      c.strokeStyle='#ff8652';stroke(.82*life,.003+.003*size);
      c.restore();
    }
    c.fillStyle='#fff9de';c.globalAlpha=1;
    c.beginPath();c.arc(0,0,sun,0,tau);c.fill();
    c.globalCompositeOperation='source-over';c.fillStyle='#030207';
    // Keep the passage horizontal despite the rotation of the corona.
    const travel=(sun+moon)*excursion;
    const contact=exp(-6*excursion);
    c.beginPath();c.arc(-travel*cos(tilt)-offset*contact,travel*sin(tilt),moon,0,tau);c.fill();
    c.globalCompositeOperation='lighter';c.strokeStyle='#fff1bd';
    stroke(.08+.76*contact,.004);stroke(.18*contact,.018);
    const flare=(.25+offset*7+.25*high)*contact;
    glow(sun,0,.36+.22*bass,'#ff8b36',flare);
    glow(sun,0,.095,'#ffffff',flare);
    c.scale(1,.026);glow(sun,0,1.36,'#ffcc83',flare*.64);
  } else if(scene===4) {
    const horizon=.16, sun=min(w*.41,.48+bass*.09);
    // Keep the sunset warm while the neon shifts independently.
    const dusk=.7*sin(t*.17)+.3*sin(t*.073);
    const neon=sin(t*.132);
    const sky=c.createLinearGradient(0,-1,0,1);
    sky.addColorStop(0,`hsl(${256+17*dusk},70%,21%)`);
    sky.addColorStop(.46,`hsl(${320+24*dusk},77%,36%)`);
    sky.addColorStop(.58,`hsl(${9+16*dusk},100%,61%)`);
    sky.addColorStop(.62,'#441261');
    sky.addColorStop(1,'#0b133e');
    c.fillStyle=sky;c.globalAlpha=.58;c.fillRect(-w/2,-1,w,2);
    glow(0,-.3,1.28,p[2],.55);
    const sunset=c.createLinearGradient(0,-1,0,horizon);
    sunset.addColorStop(0,`hsl(${49+8*dusk},100%,72%)`);
    sunset.addColorStop(1,`hsl(${333+20*dusk},100%,54%)`);
    c.fillStyle=sunset;c.globalAlpha=1;
    for(let i=0;i<24;i++){
      const y=(i+.5)/12-1, x=sun*Math.sqrt(1-y*y);
      c.fillRect(-x,horizon-sun*2+i*sun/12,2*x,sun/12*(1.02-.65*(i/24)**2));
    }
    const cyan=`hsl(${184+13*neon},100%,66%)`;
    const pink=`hsl(${323+19*neon},100%,64%)`;
    for(let j=0;j<40;j++){
      const z=((j+t*4)%40)/37;
      c.beginPath();
      for(let i=0;i<=144;i++){
        const x=w*(i/144-.5), a=Math.abs(x);
        const ridge=(1-exp(-a*a*1.7))*(.4+.18*sin(5*x+z*9+t)+.11*cos(11*x-z*5)+mid*.3);
        c.lineTo(x,horizon+z*z*(h*.5-horizon)-ridge*max(0,1-z));
      }
      c.strokeStyle=j%3===0?cyan:pink;stroke(.34+.38*z,.006+z*.007);
    }
    c.strokeStyle=`hsl(${241+18*neon},100%,65%)`;
    for(let i=-14;i<=14;i++){
      c.beginPath();c.moveTo(0,horizon);c.lineTo(i*w/26,h*.5);stroke(.46);
    }
  } else if(scene===5) {
    c.translate(0,-.27+.09*sin(t*2));
    const size=.68+.16*sin(t*2)+bass*.09;
    const hue=medusaHue;
    const iridescence=c.createLinearGradient(0,-.66,0,1.3);
    for(let i=0;i<=6;i++){
      const tone=hue+i*28+24*sin(-i*.94);
      iridescence.addColorStop(i/6,`hsl(${tone},100%,${60+10*cos(i)}%)`);
    }
    glow(0,-.17,.82,p[1],.24);
    for(let j=0;j<64;j++){
      const a=j*2.4, x=cos(a)*size;
      c.beginPath();
      for(let i=0;i<=90;i++){
        const u=i/90;
        c.lineTo(x*(1-u*.77)+u*((.18+.16*mid)*sin(u*7-t*2)+.085*cos(a+u*16-t*3)),
          .08*sin(a)+u*(1.25-.43*Math.abs(x)+.11*sin(j*33)));
      }
      c.strokeStyle=iridescence;stroke(.16+.09*sin(a+t),.005+high*.004);
      c.beginPath();
      for(let i=0;i<=70;i++){
        const b=i*PI/140;
        c.lineTo(x*sin(b),-.64*cos(b)+sin(a)*.13*sin(b)+.055*cos(a*9+t)*sin(b)**6);
      }
      stroke(.36,.008);
      c.beginPath();c.ellipse(0,-.64*cos(j/64*PI/2),size*sin(j/64*PI/2),.12*sin(j/64*PI/2),0,0,tau);
      stroke(.14);
    }
  } else if(scene===6) {
    // Ease into the nested-cube view every half turn in the XW plane.
    const phase=t*.42, turn=phase-.41*sin(2*phase);
    const opening=sin(turn)**2;
    const points:number[][]=[];
    for(let i=0;i<16;i++){
      const v=[1,2,4,8].map<number>(bit=>i&bit?1:-1);
      const rotate=(a:number,b:number,q:number)=>{
        const x=v[a],y=v[b];v[a]=x*cos(q)-y*sin(q);v[b]=x*sin(q)+y*cos(q);
      };
      rotate(0,3,turn);
      rotate(2,3,opening*(.42+.3*mid)*sin(.74*t));
      rotate(0,2,.56+.33*sin(.32*t));
      rotate(1,2,-.38+.19*cos(.49*t));
      rotate(0,1,.21*sin(.39*t));
      const depth=.35*v[3]+.09*v[2];
      const k=(.355+.06*bass)/(1-depth);
      points.push([v[0]*k,v[1]*k,depth]);
    }
    // Fit the projected silhouette without stretching it or cancelling the bass pulse.
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const [x,y] of points){
      left=min(left,x);right=max(right,x);
      top=min(top,y);bottom=max(bottom,y);
    }
    const zoom=min(w/(right-left),h/(bottom-top))*(.88+.08*bass);
    c.scale(zoom,zoom);
    c.translate(-(left+right)/2,-(top+bottom)/2);
    glow(0,0,.68+.46*bass,p[1],.22+.26*opening);
    // Each square is defined by two free bits and two fixed bits.
    for(const a of [1,2,4]) for(let b=a*2;b<=8;b*=2){
      for(let i=0;i<16;i++) if(!(i&(a|b))){
        c.beginPath();
        for(const n of [i,i|a,i|a|b,i|b]) c.lineTo(points[n][0],points[n][1]);
        c.closePath();
        c.fillStyle=b===8?p[2]:i&8?p[0]:p[1];
        c.globalAlpha=b===8?.012+.032*opening:.035+.025*mid;
        c.fill();
      }
    }
    c.lineCap='round';
    points.forEach(([x,y,d],i)=>{
      for(const bit of [1,2,4,8]) if(!(i&bit)){
        const [X,Y,D]=points[i|bit], near=.5+.33*(d+D);
        const bridge=bit===8;
        const color=bridge?p[2]:i&8?p[0]:p[4];
        c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
        stroke(.07+.08*near,.038+.015*bass);
        stroke(.34+.6*near,.005+.008*near);
        if(bridge){
          const u=.5-.5*cos(2*turn);
          glow(x+(X-x)*u,y+(Y-y)*u,.045+.055*high,p[3],.85);
        }
      }
      glow(x,y,.065+.08*high,i&8?p[0]:p[2],.54+.4*high);
      glow(x,y,.021+.012*high,p[3],.98);
    });
  } else if(scene===9 && flight) {
    // One wing cycle per four beats, lingering briefly with wings spread.
    const phase=flight.beats*tau/4;
    const beat=phase-.24*sin(phase);
    const bank=.052*cos(t*.62)+.016*cos(t*1.37);
    c.lineCap='round';
    c.translate(.12*sin(t*.62)+.025*sin(t*1.37),.055*sin(t*.83)+.022*sin(beat-.6));
    c.rotate(bank);
    glow(0,0,1.52,'#ae1862',.21+.12*bass);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(let i=0;i<100;i++){
        const u=(i*.41421356+t*.19)%1,a=i*2.4;
        const x=(.54+u*.88)*(.8+.2*cos(a)),y=.69*sin(a)-u*.42;
        const r=.004+.009*(.5+.5*cos(i*71+t*4));
        c.globalAlpha=sin(u*PI)*(.35+.55*high);c.fillStyle=p[i%4];
        c.fillRect(x,y,r,r);
      }
      for(const upper of [false,true]){
        c.save();
        const flap=.5+.5*cos(beat-(upper?0:.44)-side*bank);
        c.scale(.72+.27*flap+.035*bass,1);
        c.rotate((flap-.5)*.11);
        const count=upper?13:10;
        const silk=c.createLinearGradient(0,0,upper?1.26:.73,upper?-.74:.64);
        [p[0],'#b62eff',p[0],p[1],p[2],p[3]].forEach((color,i)=>silk.addColorStop(i/5,color));
        // A scalloped rim with a separate curved vein for each cell.
        function point(u:number,v:number){
          const a=upper?-1.31+1.53*u:.13+1.24*u;
          const length=upper ? .53+.92*sin(PI*u)**.76+.31*u+.27*exp(-((u-.34)**2)/.012):.81+.32*sin(PI*u)-.12*u;
          const radius=v*(length+.034*sin(PI*count*u)**2);
          const curve=a+(upper?-.31:.27)*(1-v)+.036*v*sin(8*u-3*t);
          return [radius*cos(curve),radius*sin(curve)*(upper ? .76:.93)];
        }
        for(let i=0;i<count;i++){
          const power=flight.cells[i];
          const wave=(.5+.5*cos(i*.51-t*3))**4;
          c.beginPath();
          for(let j=0;j<=32;j++){
            const a=j*PI/16;
            const v=.51-.48*cos(a);
            const [x,y]=point((i+.5+.46*sin(a))/count,v);
            c.lineTo(x,y);
          }
          c.closePath();c.fillStyle=silk;c.strokeStyle=silk;
          c.globalAlpha=.12+.21*wave+.15*power;c.fill();
          stroke(.16,.021);stroke(.57+.36*wave,.005);
          const [x,y]=point((i+.5)/count,.88);
          glow(x,y,.055+.035*wave,p[1],.46);
          c.fillStyle=p[3];c.globalAlpha=.64+.32*high;
          c.beginPath();c.arc(x,y,.011+.009*power,0,tau);c.fill();
        }
        for(let j=0;j<7;j++){
          c.beginPath();
          for(let i=0;i<=120;i++){
            const [x,y]=point(i/120,1-j*.012);
            c.lineTo(x,y);
          }
          c.strokeStyle=j===0?p[3]:silk;stroke(j===0 ? .85:.22,.004);
        }
        const [x,y]=point(upper ? .51:.59,.63);
        c.save();c.translate(x,y);c.rotate(upper?-.64:.94);c.scale(1,.74);
        c.globalCompositeOperation='source-over';c.globalAlpha=.96;c.fillStyle='#160923';
        c.beginPath();c.arc(0,0,.142,0,tau);c.fill();
        c.globalCompositeOperation='lighter';
        for(let i=0;i<4;i++){
          c.beginPath();c.arc(0,0,.14-i*.019,0,tau);
          c.strokeStyle=p[3-i];stroke(.8,.006+i*.003);
        }
        glow(-.022,-.018,.068+.024*mid,'#995bff',.92);
        glow(-.033,-.027,.03,'#ffffff',1);
        c.restore();
        if(!upper)for(let i=0;i<9;i++){
          const [x,y]=point(.39+i*.012,.94);
          c.beginPath();c.moveTo(x,y);
          c.bezierCurveTo(.76,1.04,.42+i*.012,.92,.43+.12*sin(beat-.8),1.12);
          c.strokeStyle=p[i%3];stroke(.49,.005);
        }
        c.restore();
      }
      c.beginPath();c.moveTo(0,-.17);c.bezierCurveTo(.05,-.48,.08,-.73,.26,-.86);
      c.strokeStyle=p[3];stroke(.84,.006);glow(.26,-.86,.036,p[2],1);
      c.restore();
    }
    glow(0,0,.27,p[0],.78);
    for(let i=0;i<14;i++){
      const y=-.18+i*.039;
      glow(0,y,.057-i*.002,p[2],.94);
      glow(0,y,.026-i*.001,p[3],1);
    }
  } else {
    // Plasma globe. The contact points glide along the inside of the glass.
    const pulse=.5+.5*sin(t*2.4);
    glow(0,0,1.95,p[11],.32+bass*.2);
    // Measure the actual canvas edges in globe coordinates, including the intro zoom.
    const {a:sx,d:sy,e:cx,f:cy}=typeof c.getTransform==='function' ? c.getTransform() :
      {a:c.canvas.width/w,d:c.canvas.height/h,e:c.canvas.width/2,f:c.canvas.height/2};
    const arcs=Array.from({length:4},(_,j)=>{
      const seed=j*2.37, phase=t*.94+seed;
      const angle=j*PI/2+t*.19+.38*sin(phase)+.12*cos(seed+t*.51);
      const power=.52+.28*cos(phase)+.18*mid;
      return {seed,phase,angle,power,wave:(t*.83+j*.25)%1};
    });
    c.save();
    c.lineCap='round';c.lineJoin='round';
    for(const {angle,phase,power,wave} of arcs){
      const x=cos(angle),y=sin(angle);
      const dx=(x>0?c.canvas.width-cx:cx)/(sx*Math.abs(x));
      const dy=(y>0?c.canvas.height-cy:cy)/(sy*Math.abs(y));
      const end=min(dx,dy), span=end-.97;
      if(span<=0) continue;
      c.save();c.rotate(angle);
      const bend=(u:number)=>sin(PI*u)*min(span*.19,.28)*(
        .61*sin(phase+u*5)+.24*sin(13*u-t*2+phase)
        +(.08+.12*high)*cos(34*u+t*4)+.04*sin(76*u-phase*3));
      const arc=c.createLinearGradient(.97,0,end,0);
      arc.addColorStop(0,p[7]);arc.addColorStop(.4,p[5]);
      arc.addColorStop(.82,p[6]);arc.addColorStop(1,p[12]);
      c.strokeStyle=arc;c.beginPath();
      for(let i=0;i<=80;i++) c.lineTo(.97+span*i/80,bend(i/80));
      stroke(power*.08,.18);stroke(power*.18,.078);stroke(power*.52,.024);
      c.strokeStyle=p[15];stroke(power*.92,.005+.006*high);
      const u=(wave-.6)/.4;
      if(u>0) glow(.97+span*u,bend(u),.14+.09*bass,p[0],power*.75);
      c.restore();
      c.save();c.translate(end*x,end*y);
      if(dx<dy) c.rotate(PI/2);
      glow(0,0,.34+.21*bass,p[6],power);
      c.scale(1,.21);
      glow(0,0,.55+.23*mid,p[0],power*.78);
      glow(0,0,.16,'#ffffff',power);
      c.restore();
    }
    c.restore();
    const glass=c.createRadialGradient(0,0,0,0,0,.98);
    glass.addColorStop(0,p[8]);
    glass.addColorStop(.64,p[9]);
    glass.addColorStop(.92,p[10]);
    glass.addColorStop(.985,p[11]);
    glass.addColorStop(1,p[12]);
    c.fillStyle=glass;c.globalAlpha=.78;
    c.beginPath();c.arc(0,0,.98,0,tau);c.fill();
    c.strokeStyle=p[2];stroke(.1,.065);stroke(.32,.006);
    c.save();
    c.clip();
    c.lineCap='round';c.lineJoin='round';
    for(const {seed,phase,angle,power,wave} of arcs){
      c.save();c.rotate(angle);
      const plasma=c.createLinearGradient(0,0,.97,0);
      plasma.addColorStop(0,p[4]);
      plasma.addColorStop(.38,p[5]);
      plasma.addColorStop(.76,p[6]);
      plasma.addColorStop(1,p[7]);
      // A soft travelling sheath surrounds each discharge.
      const axis=(u:number)=>sin(PI*u)*(.21*sin(phase+u*4)+.043*cos(14*u-t*2+seed)
        +(.009+high*.012)*sin(32*u+t*4+seed));
      const progress=min(1,wave/.6);
      glow(.97*progress,axis(progress),.18+.13*bass,p[0],power*.6*min(1,progress*4));
      for(let strand=-2;strand<=2;strand++){
        c.beginPath();
        for(let i=0;i<=48;i++){
          const u=i/48;
          c.lineTo(.97*u,axis(u)+strand*.036*sin(PI*u)*sin(7*u-phase+strand*.5));
        }
        c.strokeStyle=plasma;stroke(power*.12,.045);stroke(power*.36,.004);
      }
      c.beginPath();
      for(let i=0;i<=72;i++){
        const u=i/72;
        c.lineTo(.97*u,axis(u));
      }
      c.strokeStyle=plasma;
      stroke(power*.08,.21);stroke(power*.14,.12);
      stroke(power*.26,.062);stroke(power*.54,.027);
      c.strokeStyle=p[15];stroke(power*.88,.007+high*.005);
      glow(.97,0,.36,p[13],power*.83);
      glow(.97,0,.12,p[7],power);
      c.strokeStyle=p[7];
      c.beginPath();c.arc(0,0,.97,-.19,.19);stroke(power*.34,.035);
      c.beginPath();c.arc(0,0,.97,-.075,.075);stroke(power,.009);
      c.scale(1,2.4);glow(.97,0,.045,p[3],power);
      c.restore();
    }
    c.restore();
    // Reflections on the near side of the glass.
    const sheen=c.createRadialGradient(-.36,-.59,0,-.36,-.59,.48);
    sheen.addColorStop(0,translucent(p[12],0x48));sheen.addColorStop(1,translucent(p[12],0x00));
    c.globalAlpha=.68;c.fillStyle=sheen;
    c.beginPath();c.ellipse(-.35,-.61,.39,.115,-.54,0,tau);c.fill();
    c.strokeStyle=p[0];c.beginPath();c.arc(0,0,.945,.52,1.26);stroke(.28,.009);
    glow(0,0,.61+.14*bass,p[5],.47);
    glow(0,0,.32+.08*bass,p[4],.72+.17*pulse);
    const core=.135+.035*bass;
    const electrode=c.createRadialGradient(-.04,-.05,0,0,0,core);
    electrode.addColorStop(0,p[3]);
    electrode.addColorStop(.55,p[14]);
    electrode.addColorStop(.88,p[4]);
    electrode.addColorStop(1,p[3]);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    c.fillStyle=electrode;c.beginPath();c.arc(0,0,core,0,tau);c.fill();
    c.globalCompositeOperation='lighter';
    c.strokeStyle=p[12];
    c.beginPath();c.arc(0,0,.92,3.68,4.35);stroke(.14,.021);
    c.beginPath();c.arc(0,0,.94,3.83,4.24);stroke(.44,.008);
  }
}

function drawMeter(c:CanvasRenderingContext2D,eq:boolean,w:number,h:number,t:number,dt:number,
  levels:Float32Array,peaks:Float32Array,fft:Float32Array,meter:AnalyserNode|null,intro:number) {
  c.save();
  c.globalCompositeOperation='source-over';
  const left=-w/2+(eq?10:38), right=w/2-14, width=right-left;
  const base=h/2-24, height=max(1,h-40);
  const xAt=(hz:number)=>left+width*Math.log10(hz/20)/3;
  const rainbow=c.createLinearGradient(left,0,right,0);
  prism.forEach((color,i)=>rainbow.addColorStop(i/6,color));
  const n=eq ? min(96,max(18,Math.floor(width/13))) : max(1,min(1024,Math.ceil(width)));
  const hz=meter ? meter.context.sampleRate/meter.fftSize : 48000/2048;
  c.font='11px monospace';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=1;
  for(const f of (w<480?[20,100,1000,20000]:[20,50,100,200,500,1000,2000,5000,10000,20000])){
    const x=xAt(f);
    c.fillStyle='#9daec6';c.fillText(f>=1000?f/1000+'k':String(f),x,base+16);
    if(!eq){c.fillStyle=translucent('#adcbff',0x22);c.fillRect(x,base-height,1,height);}
  }
  if(!eq){
    c.textAlign='right';
    for(let d=0;d<=96;d+=height<180?24:12){
      const y=base-height*(1-d/96);
      c.fillStyle='#a5b4ce';c.fillText(d===0?'0 dB':'-'+d,left-6,y);
      c.fillStyle=translucent('#adcbff',0x22);c.fillRect(left,y,width,1);
    }
    c.textAlign='left';c.fillStyle='#a5b4ce';c.fillText('Hz',left-24,base+16);
  }
  const step=width/n;
  for(let i=0;i<n;i++){
    const u=(i+.5)/n;
    let target=0;
    {
      // Max dB per log band. Interpolate when a band is narrower than one FFT bin.
      const lo=20*1000**(i/n)/hz, hi=20*1000**((i+1)/n)/hz;
      const center=(lo+hi)/2, k=Math.floor(center);
      const db=(bin:number)=>max(-96,fft[bin]??-96);
      let value=db(k)+(db(k+1)-db(k))*(center-k);
      for(let j=Math.ceil(lo);j<hi && j<fft.length;j++) value=max(value,db(j));
      target=min(1,max(0,1+value/96));
    }
    levels[i]+=(target-levels[i])*(1-exp(-dt*(target>levels[i]?38:7)));
    peaks[i]=max(levels[i],peaks[i]-dt*.17);
  }
  const yAt=(v:number)=>base-height*v*(1-intro);
  if(eq){
    const rows=min(64,max(10,Math.floor(height/8))), pitch=height/rows;
    c.fillStyle=rainbow;
    for(let i=0;i<n;i++){
      const x=left+i*step, bar=step*.76;
      const count=Math.floor(levels[i]*rows*(1-intro));
      c.globalAlpha=.13;
      c.fillRect(x,yAt(levels[i]),bar,base-yAt(levels[i]));
      for(let j=0;j<count;j++){
        c.globalAlpha=.54+.46*j/count;
        c.fillRect(x,base-(j+1)*pitch,bar,pitch*.76);
      }
      c.globalAlpha=1;
      if(peaks[i]>.01) c.fillRect(x,yAt(peaks[i])-3,bar,2);
    }
  } else {
    const trace=(data:Float32Array)=>{
      c.beginPath();
      for(let i=0;i<n;i++) c.lineTo(left+(i+.5)*step,yAt(data[i]));
    };
    c.lineJoin='round';
    trace(peaks);c.strokeStyle=translucent('#cbeaff',0x88);c.lineWidth=1;c.stroke();
    trace(levels);c.strokeStyle=rainbow;c.lineWidth=2;c.stroke();
    c.globalAlpha=.15;c.lineWidth=7;c.stroke();
    c.lineTo(right,base);c.lineTo(left,base);c.closePath();
    c.globalAlpha=.37;c.fillStyle=rainbow;c.fill();
    const shade=c.createLinearGradient(0,base-height,0,base);
    shade.addColorStop(0,translucent('#04050b',0x00));shade.addColorStop(1,translucent('#04050b',0xde));
    c.globalAlpha=1;c.fillStyle=shade;c.fill();
  }
  c.restore();
}
