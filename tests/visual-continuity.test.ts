import test from 'node:test';
import assert from 'node:assert/strict';
import {animate,scenes} from '../lib/visual.ts';
import {createAmbient} from '../lib/ambient.ts';
import {createMusic} from '../lib/music.ts';
import {extraScenes} from '../lib/extra-scenes.ts';

test('Drops builds on beat subdivisions and thins out after the music fades',()=>{
  const scene=extraScenes.find(s=>s.name==='Drops')!;
  const music=createMusic(false)(new Uint8Array(1024),24,.05);
  let count=0,previous=0;
  const brush=new Proxy({translate(){count++;},createRadialGradient:()=>({addColorStop(){}})},
    {get:(target,key)=>Reflect.get(target,key)??(()=>{})}) as unknown as CanvasRenderingContext2D;
  for(let i=0;i<=1000;i++){
    const level=i<700?.8:0;
    music.beats=i/10;
    music.level=music.energy=level;
    count=0;
    scene.draw(brush,960,540,270,0,level,level,level,i/20,false,music);
    if(count>previous)assert.equal(i%5,0);
    if(i===0)assert.equal(count,1);
    if(i===80)assert.ok(count<=4);
    if(i===680)assert.ok(count>=26);
    if(i===720)assert.ok(count>=20);
    if(i===1000)assert.ok(count<=9);
    previous=count;
  }
});

test('Drops keeps a single hue, slows through buffering and resumes without a jump',()=>{
  let next:FrameRequestCallback|undefined;
  let running=true,time=150;
  const hues:number[]=[];
  const brush=new Proxy({createRadialGradient:()=>({addColorStop(_:number,color:string){
    if(color.endsWith(',95%,79%)'))hues.push(parseFloat(color.slice(4)));
  }})},{get:(target,key)=>Reflect.get(target,key)??(()=>{})});
  const canvas=Object.assign(new EventTarget(),{
    clientWidth:960,clientHeight:540,style:{removeProperty(){}},getContext:()=>brush
  }) as unknown as HTMLCanvasElement;
  const mocks={window:new EventTarget(),document:{hidden:false},
    requestAnimationFrame:(cb:FrameRequestCallback)=>{next=cb;return 1;},
    cancelAnimationFrame:()=>{next=undefined;}};
  Object.assign(globalThis,mocks);
  try{
    const engine=animate(canvas,scenes.indexOf('Drops'),()=>null,()=>running,false,()=>assert.fail(),true,
      ()=>({time,beat:time*2,bpm:120,running}));
    let last=0,previousStep=Infinity;
    for(let i=1;i<=90;i++){
      running=i<20||i>=60;
      if(i===60)time=0;
      if(running)time+=.04;
      hues.length=0;
      assert.ok(next);
      next(i*40);
      if(i===1)assert.equal(hues.length,1);
      assert.ok(hues.length>0);
      assert.equal(new Set(hues).size,1);
      if(last){
        const step=hues[0]-last;
        if(i>20 && i<60){
          assert.ok(step>0 && step<previousStep);
          if(i===59)assert.ok(step<.025);
        }else assert.ok(Math.abs(step-.12)<1e-6);
        previousStep=step;
      }
      last=hues[0];
    }
    engine.destroy();
  }finally{for(const key of Object.keys(mocks))Reflect.deleteProperty(globalThis,key);}
});

test('every idle scene paints once, coasts to a full stop and wakes on player or live audio',()=>{
  let next:FrameRequestCallback|undefined, draws=0, playing=false, live=false;
  const gradient=()=>({addColorStop(){}});
  const context=(main=false)=>new Proxy({
    canvas:{width:480,height:420},setTransform(){if(main)draws++;},
    getTransform:()=>({a:1,d:1,e:240,f:210}),
    createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:gradient,createRadialGradient:gradient,createConicGradient:gradient,
  },{get:(target,key)=>Reflect.get(target,key)??(()=>{})});
  const video={paused:true,readyState:2,videoWidth:480,videoHeight:270,
    currentTime:0,playbackRate:1,play(){this.paused=false;},pause(){this.paused=true;},removeAttribute(){},load(){}};
  const meter={context:{sampleRate:48000},fftSize:2048,
    getFloatFrequencyData(values:Float32Array){values.fill(-42);},
    getByteFrequencyData(values:Uint8Array){values.fill(96);}} as unknown as AnalyserNode;
  const mocks={window:new EventTarget(),document:{hidden:false,
    createElement:(tag:string)=>tag==='video'?video:{getContext:()=>context()}},
    requestAnimationFrame:(cb:FrameRequestCallback)=>{next=cb;return 1;},
    cancelAnimationFrame:()=>{next=undefined;}};
  Object.assign(globalThis,mocks);
  function run(now:number){
    const callback=next;next=undefined;
    assert.ok(callback);callback(now);
  }
  try{
    for(const name of scenes){
      draws=0;
      const brush=context(true);
      const canvas=Object.assign(new EventTarget(),{clientWidth:480,clientHeight:420,
        style:{removeProperty(){}},getContext:()=>brush}) as unknown as HTMLCanvasElement;
      const engine=animate(canvas,scenes.indexOf(name),()=>live?meter:null,()=>playing,false,()=>assert.fail(name));
      run(100);
      assert.equal(draws,1,name);
      assert.equal(next,undefined,name);
      assert.equal(video.paused,true,name);
      playing=true;engine.wake();run(200);
      if(name==='Cheetah')assert.equal(video.paused,false);
      playing=false;run(250);
      run(1250);run(2200);
      assert.equal(draws,5,name);
      const finalFrame=draws;
      run(2250);
      assert.equal(draws,finalFrame);
      assert.equal(next,undefined);
      assert.equal(video.paused,true,name);
      live=true;engine.wake();run(2600);
      assert.equal(draws,finalFrame+1);
      live=false;run(2650);run(4650);
      assert.equal(next,undefined);
      engine.resize();run(4700);
      assert.equal(next,undefined);
      engine.destroy();
    }
  }finally{for(const key of Object.keys(mocks))Reflect.deleteProperty(globalThis,key);}
});

test('Smart Ambient releases energy gradually during a track gap',()=>{
  const sample=createAmbient(()=>.5), bins=new Uint8Array(32), fft=new Float32Array(32);
  const sync={time:120,beat:240,bpm:120,running:true};
  const before=sample(.04,bins,fft,sync).bass;
  sync.running=false;
  const first=sample(.04,bins,fft,sync).bass;
  assert.ok(first>0 && first<before);
  for(let i=0;i<30;i++)sample(.04,bins,fft,sync);
  assert.ok(sample(.04,bins,fft,sync).bass<.001);
});

test('Tesseract scales with player volume, preserves scale across track gaps and respects mute',()=>{
  let next:FrameRequestCallback,volume=100,muted=false,missing=false,time=0;
  const scales:number[]=[];
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({scale(x:number){scales.push(x);},createLinearGradient:gradient,createRadialGradient:gradient},
    {get:(target,key)=>Reflect.get(target,key)??(()=>{})});
  const canvas=Object.assign(new EventTarget(),{clientWidth:960,clientHeight:540,
    style:{removeProperty(){}},getContext:()=>ctx}) as unknown as HTMLCanvasElement;
  const mocks={window:new EventTarget(),document:{hidden:false},cancelAnimationFrame(){},
    requestAnimationFrame:(cb:FrameRequestCallback)=>{next=cb;return 1;}};
  Object.assign(globalThis,mocks);
  try{
    const engine=animate(canvas,scenes.indexOf('Tesseract'),()=>null,()=>true,false,()=>assert.fail(),
      true,undefined,undefined,false,()=>missing?undefined:{getVolume:()=>volume,isMuted:()=>muted});
    function render(value:number){
      volume=value;
      scales.length=0;
      next(time+=50);
      return scales[1]??0;
    }
    const full=render(100);
    assert.ok(full>0);
    assert.equal(render(75),full);
    assert.equal(render(37.5),full/2);
    missing=true;
    assert.equal(render(100),full/2);
    missing=false;
    assert.equal(render(0),0);
    muted=true;
    assert.equal(render(100),0);
    muted=false;
    assert.equal(render(100),full);
    engine.destroy();
  }finally{for(const key of Object.keys(mocks))Reflect.deleteProperty(globalThis,key);}
});
