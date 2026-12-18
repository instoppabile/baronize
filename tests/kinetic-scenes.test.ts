import test from 'node:test';
import assert from 'node:assert/strict';
import {animate,scenes} from '../lib/visual.ts';
import {kineticScenes} from '../lib/kinetic-scenes.ts';

test('kinetic scenes render and Phantom Trot leaves only scanlines on pause',()=>{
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
    window:new EventTarget(),document:{hidden:false,createElement:()=>({getContext:()=>({fillRect(){}})})},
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
      if(scene.name==='Phantom Trot'){
        const resting=run(140);
        assert.ok(moving.includes('stroke[]'));
        assert.equal(resting.filter(call=>call.startsWith('createPattern')).length,1);
        assert.ok(!resting.some(call=>/^(stroke|clip|fill\[|arc|bezierCurveTo)/.test(call)));
        assert.equal(next,undefined);
        engine.pause(false);
        assert.ok(run(180).includes('stroke[]'));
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
