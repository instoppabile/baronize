import test from 'node:test';
import assert from 'node:assert/strict';
import {animate,scenes} from '../lib/visual.ts';
import {kineticScenes} from '../lib/kinetic-scenes.ts';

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
    window:new EventTarget(),document:{hidden:false,createElement:()=>({getContext:()=>({fillRect(){},arc(){},beginPath(){},lineTo(){},closePath(){},fill(){}})})},
    requestAnimationFrame:(cb:FrameRequestCallback)=>{next=cb;return 1;},
    cancelAnimationFrame:()=>{next=undefined;}
  };
  Object.assign(globalThis,globals);
  const run=(time:number)=>{const cb=next;next=undefined;assert.ok(cb);calls.length=0;cb(time);return calls.slice();};
  try{
    for(const scene of kineticScenes){
      const engine=animate(canvas,scenes.indexOf(scene.name),()=>null,()=>true,false,()=>assert.fail(scene.name),true);
      const moving=run(100);
      assert.ok(moving.length>10);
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

test('Cheetah follows Medusa and loops through 16 poses per beat',()=>{
  assert.equal(scenes[scenes.indexOf('Medusa')+1],'Cheetah');
  const scene=kineticScenes.find(s=>s.name==='Cheetah')!;
  const curves:number[][]=[];
  const brush=new Proxy({}, {get(_,key){
    if(key==='bezierCurveTo')return (...coords:number[])=>curves.push(coords);
    return ()=>({});
  }}) as CanvasRenderingContext2D;
  function pose(beats:number){
    curves.length=0;
    scene.draw(brush,960,540,270,0,0,0,0,0,false,{beats,kick:0} as import('../lib/music.ts').Music);
    return JSON.stringify(curves);
  }
  const frames=Array.from({length:16},(_,i)=>pose(i/16));
  assert.equal(new Set(frames).size,16);
  assert.equal(pose(1),frames[0]);
});
