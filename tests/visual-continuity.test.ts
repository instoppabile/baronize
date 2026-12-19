import test from 'node:test';
import assert from 'node:assert/strict';
import {animate,scenes} from '../lib/visual.ts';
import {createAmbient} from '../lib/ambient.ts';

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
      assert.ok(hues.length>3);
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
