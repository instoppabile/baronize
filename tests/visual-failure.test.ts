import test from 'node:test';
import assert from 'node:assert/strict';
import { animate } from '../lib/visual.ts';

test('a failed frame stops only its visual, even after resize or resume',()=>{
  let failures=0;
  let next:FrameRequestCallback|null=null;
  const events=new EventTarget();
  const canvas=Object.assign(new EventTarget(),{
    clientWidth:1280,clientHeight:720,style:{removeProperty(){}},
    getContext:()=>({setTransform(){throw Error('drawing failed');}})
  }) as unknown as HTMLCanvasElement;
  const globals={
    window:events,document:{hidden:false},
    requestAnimationFrame:(cb:FrameRequestCallback)=>{next=cb;return 1;},
    cancelAnimationFrame:()=>{next=null;}
  };
  Object.assign(globalThis,globals);
  try{
    const engine=animate(canvas,0,()=>null,()=>true,false,()=>failures++,true);
    const run=()=>{if(next)next(100);};
    run();
    assert.equal(failures,1);
    engine.resize();
    engine.pause(false);
    canvas.dispatchEvent(new Event('contextlost'));
    assert.equal(next,null);
    assert.equal(failures,1);
    engine.destroy();
  }finally{
    for(const key of Object.keys(globals))Reflect.deleteProperty(globalThis,key);
  }
});
