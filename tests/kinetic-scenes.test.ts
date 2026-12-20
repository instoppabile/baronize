import test from 'node:test';
import assert from 'node:assert/strict';
import {animate,scenes} from '../lib/visual.ts';
import {attachCheetah,kineticScenes} from '../lib/kinetic-scenes.ts';
import {createMusic} from '../lib/music.ts';

test('kinetic scenes render and Phantom Gallop keeps the exact last frame on pause',()=>{
  let next:FrameRequestCallback|undefined;
  const calls:string[]=[];
  const brush=new Proxy({},{
    get(_,name){return (...args:unknown[])=>{
      assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)));
      calls.push(String(name)+JSON.stringify(args));
      return {addColorStop(){}};
    };}
  });
  const canvas=Object.assign(new EventTarget(),{
    clientWidth:960,clientHeight:540,style:{removeProperty(){}},getContext:()=>brush
  }) as unknown as HTMLCanvasElement;
  const globals={
    window:new EventTarget(),document:{hidden:false,createElement:(tag:string)=>tag==='video'?{pause(){},load(){},removeAttribute(){},readyState:2,videoWidth:960,videoHeight:540}:({getContext:()=>({fillRect(){},arc(){},beginPath(){},lineTo(){},closePath(){},fill(){}})})},
    requestAnimationFrame:(cb:FrameRequestCallback)=>{next=cb;return 1;},
    cancelAnimationFrame:()=>{next=undefined;}
  };
  Object.assign(globalThis,globals);
  const run=(time:number)=>{const cb=next;next=undefined;assert.ok(cb);calls.length=0;cb(time);return calls.slice();};
  try{
    for(const scene of kineticScenes){
      const engine=animate(canvas,scenes.indexOf(scene.name),()=>null,()=>true,false,()=>assert.fail(scene.name),true);
      const moving=run(100);
      if(scene.name==='Cheetah')assert.ok(moving.some(call=>call.startsWith('drawImage')));
      else assert.ok(moving.length>10,scene.name);
      engine.pause(true);
      if(scene.name==='Phantom Gallop'){
        assert.ok(moving.includes('clip[]'));
        assert.ok(!moving.includes('stroke[]'));
        assert.equal(moving.filter(call=>call.startsWith('createPattern')).length,1);
        assert.equal(next,undefined);
        assert.deepEqual(calls,moving);
        engine.pause(false);
        const resumed=run(180);
        assert.ok(resumed.includes('clip[]'));
        assert.notDeepEqual(resumed,moving);
      }else if(scene.illusion){
        const resting=run(140);
        assert.notDeepEqual(resting,moving);
        assert.equal(next,undefined);
        engine.pause(false);
        assert.notDeepEqual(run(180),resting);
      }
      engine.destroy();
    }
  }finally{
    for(const key of Object.keys(globals))Reflect.deleteProperty(globalThis,key);
  }
});

test('Phantom Gallop cycles through 24 distinct body poses and loops',t=>{
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>({fillRect(){},arc(){},beginPath(){},fill(){}})})}});
  t.after(()=>{Reflect.deleteProperty(globalThis,'document');});
  const scene=kineticScenes.find(scene=>scene.name==='Phantom Gallop')!;
  const brush=new Proxy({}, {get(_,key){
    if(key==='bezierCurveTo')return (...coords:number[])=>curves.push(coords);
    return ()=>({});
  }}) as CanvasRenderingContext2D;
  const curves:number[][]=[];
  const frame=(i:number)=>{
    curves.length=0;
    scene.draw(brush,960,540,270,0,0,0,0,i/24/1.04,false);
    return JSON.stringify(curves.flat().map(x=>x.toFixed(3)));
  };
  assert.equal(new Set(Array.from({length:24},(_,i)=>frame(i))).size,24);
  assert.equal(frame(0),frame(24));
});

test('Cheetah loops muted, fits the canvas and tints the video',()=>{
  assert.equal(scenes[scenes.indexOf('Medusa')+1],'Cheetah');
  const video={
    currentTime:0,playbackRate:1,src:'',muted:false,loop:false,playsInline:false,paused:true,
    readyState:2,videoWidth:1920,videoHeight:1080,
    play(){this.paused=false;return Promise.resolve();},
    pause(){this.paused=true;},removeAttribute(){this.src='';},load(){}
  };
  Object.assign(globalThis,{document:{createElement:()=>video}});
  const colors:string[]=[];
  const trails:number[][]=[];
  const mist:number[][]=[];
  const fog={addColorStop(){}};
  let origin:number[]=[];
  const dust:number[][]=[];
  let viewport=960;
  const brush={save(){},restore(){},fillStyle:'' as unknown,globalCompositeOperation:'',
    createRadialGradient:()=>fog,translate(x:number,y:number){origin=[x,y];},rotate(){},scale(){},
    beginPath(){},fill(){},arc(x:number,y:number){dust.push([x,y]);},
    createLinearGradient(){return {addColorStop(_:number,color:string){
      if(color.startsWith('hsla'))colors.push(color);
    }};},
    drawImage(...args:unknown[]){assert.deepEqual(args,[video,-480,-270,960,540]);},
    fillRect(x:number,y:number,w:number,h:number){
      if(this.fillStyle===fog){mist.push(origin);return;}
      if(this.globalCompositeOperation==='lighter')trails.push([x,y+h/2,w]);
      else {
        assert.equal(this.globalCompositeOperation,'multiply');
        assert.deepEqual([x,w],[-viewport/2,viewport]);
      }
    }
  };
  const ctx=brush as unknown as CanvasRenderingContext2D;
  const clip=attachCheetah(ctx,()=>{},()=>assert.fail());
  try{
    assert.equal(video.src,'/cheetah.mp4');
    assert.ok(video.loop && video.muted && video.playsInline);
    const scene=kineticScenes.find(s=>s.name==='Cheetah')!;
    scene.draw(ctx,960,600,270,0,0,0,0,.1,false);
    assert.equal(video.paused,false);
    assert.ok(dust.some(([x,y])=>x>200 && y>70));
    assert.ok(dust.some(([x,y])=>x<-100 && y<50));
    const initialMist=mist.splice(0);
    assert.equal(initialMist.length,29);
    assert.deepEqual(initialMist,dust.filter((_,i)=>i%7===0));
    const initialDust=dust.splice(0);
    assert.equal(initialDust.length,200);
    assert.ok(initialDust.slice(144).every(([x])=>x<-.35*960 && x>-.5*960));
    assert.equal(trails.length,0);
    assert.equal(new Set(colors).size,15);
    function span(){
      const hue=(i:number)=>Number(colors[i].slice(5).split(',')[0]);
      return (hue(14)-hue(0)+360)%360;
    }
    assert.ok(Math.abs(span()-300)<.01);
    scene.draw(ctx,960,600,270,0,1,0,0,.1,true);
    assert.notEqual(colors[0],colors[15]);
    assert.ok(video.paused);
    assert.deepEqual(dust.splice(0),initialDust);
    assert.deepEqual(mist.splice(0),initialMist);
    video.currentTime=.1;
    scene.draw(ctx,960,600,270,0,1,0,0,2,false);
    assert.notDeepEqual(dust,initialDust);
    assert.notDeepEqual(mist,initialMist);
    assert.notEqual(colors[15],colors[30]);
    assert.equal(video.paused,false);
    const playingRate=video.playbackRate;
    clip.setMotion(.5);
    scene.draw(ctx,960,600,270,0,1,0,0,2,false);
    assert.ok(video.playbackRate<playingRate);
    clip.pause();
    assert.equal(video.paused,true);
    clip.setMotion(1);
    viewport=1440;
    trails.length=0;
    for(let frame=0;frame<300;frame++){
      dust.length=0;
      video.currentTime+=1/60;
      scene.draw(ctx,viewport,540,270,0,0,0,0,2+frame/60,false);
      assert.ok(dust.slice(144).every(([x])=>x<-.35*960 && x>-.5*960));
    }
    assert.equal(trails.length,0);
    for(const seconds of [48,96]){
      colors.length=0;
      scene.draw(ctx,viewport,540,270,0,0,0,0,seconds,true);
      assert.ok(Math.abs(span()-(seconds===48?90:300))<.01);
    }
  }finally{
    clip.destroy();
    Reflect.deleteProperty(globalThis,'document');
  }
  assert.equal(video.src,'');
});

test('Cheetah eases through reverse and returns to the paused source without seeking',()=>{
  let position=0,stamp=0,allocated=0,slow=1,fast=1;
  const video={paused:true,playbackRate:1,readyState:2,videoWidth:854,videoHeight:480,
    duration:97/24,get currentTime(){return position%this.duration;},
    play(){this.paused=false;},pause(){this.paused=true;},removeAttribute(){},load(){}};
  const frame=()=>{
    allocated++;
    return {stamp:0,getContext(){return {drawImage:()=>{this.stamp=position;}};}};
  };
  Object.assign(globalThis,{document:{createElement:(tag:string)=>tag==='video'?video:frame()}});
  const brush={globalAlpha:1,save(){},restore(){this.globalAlpha=1;},beginPath(){},arc(){},fill(){},fillRect(){},
    createRadialGradient:()=>({addColorStop(){}}),translate(){},rotate(){},scale(){},
    createLinearGradient:()=>({addColorStop(){}}),
    drawImage(source:{stamp?:number}){
      stamp+=((source.stamp??position)-stamp)*this.globalAlpha;
    }};
  const ctx=brush as unknown as CanvasRenderingContext2D;
  const clip=attachCheetah(ctx,()=>{},()=>assert.fail());
  const scene=kineticScenes.find(e=>e.name==='Cheetah')!;
  const samples:number[]=[];
  try{
    const music=createMusic(false)(new Uint8Array(1024),24,.05);
    function tick(i:number,level:number){
      music.beats=i/30;
      music.kick=i%30===0 ? 1 : 0;
      music.snare=i%60===30 ? 1 : 0;
      music.hat=i%15===0 ? 1 : 0;
      const rate=video.playbackRate;
      if(!video.paused)position+=rate/60;
      scene.draw(ctx,960,540,270,0,level,level,level,i/60,false,music);
      assert.ok(Math.abs(video.playbackRate-rate)<.04);
      slow=Math.min(slow,rate);fast=Math.max(fast,rate);
      samples.push(stamp);
    }
    for(let i=0;i<=168*30;i++){
      tick(i,.75);
      if(i===1170){
        const frozen=stamp;
        scene.draw(ctx,960,540,270,0,.7,.5,0,i/60,true,music);
        assert.equal(stamp,frozen);
        assert.ok(video.paused);
      }
    }
    assert.ok(allocated>=6 && allocated<=100);
    for(const [start,length] of [[32,8],[80,4],[120,16]]){
      const first=start*30,mid=first+length*30,end=mid+length*30;
      assert.ok(samples[first]-samples[mid]>1);
      assert.ok(Math.abs(samples[first]-samples[end])<.06);
      for(let i=first+1;i<=mid;i++)assert.ok(samples[i]<=samples[i-1]+1e-6);
      for(let i=mid+1;i<=end;i++)assert.ok(samples[i]>=samples[i-1]-1e-6);
    }
    assert.equal(video.paused,false);
    assert.ok(fast>2 && fast<=2.6);
    for(let i=168*30+1;i<=183*30;i++)tick(i,0);
    assert.equal(video.playbackRate,.1);
  }finally{clip.destroy();Reflect.deleteProperty(globalThis,'document');}
});
