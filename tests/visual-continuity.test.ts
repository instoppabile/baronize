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

test('Drops keeps one crest hue and advances through buffering and a new song',()=>{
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
    let last=0;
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
      if(last)assert.ok(Math.abs(hues[0]-last-.12)<1e-6);
      last=hues[0];
    }
    engine.destroy();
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
