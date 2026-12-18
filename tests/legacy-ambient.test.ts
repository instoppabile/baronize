import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {visualScript} from '../app/legacy/visual.ts';
import {createRhythm, type RhythmSample} from '../lib/rhythm.ts';

test('TV falls back to ambient on stale time, resyncs and respects pause',()=>{
  let now=0, seconds=10, state=1;
  const player={getCurrentTime:()=>seconds,getPlayerState:()=>state};
  const button={onclick:()=>{},setAttribute(){}};
  const stage={hidden:true};
  const art={
    cloneNode:()=>art,parentNode:{replaceChild(){}},setAttribute(){}
  };
  const elements:Record<string,unknown>={
    visualToggle:button,stage,art,visual:{scrollIntoView(){}},
    scenePicker:{appendChild(){},focus(){}}
  };
  let sample!:()=>RhythmSample;
  const viz=runInNewContext(visualScript+';createVisual()',{
    player,Date:{now:()=>now},setTimeout(){},
    el:(id:string)=>elements[id]??{},
    document:{
      addEventListener(){},createElement:()=>({}),
      head:{appendChild:(script:{onload:()=>void})=>script.onload()}
    },
    window:{BaronRhythm:createRhythm,BaronVisuals:{
      scenes:['Prism EQ'],animate(...args:unknown[]){sample=args[7] as typeof sample;}
    }}
  });
  button.onclick();
  viz.state(1);
  assert.equal(sample()?.running,true);
  now=900;
  assert.equal(sample(),null);
  seconds=11;
  assert.equal(sample()?.time,11);
  state=2;
  viz.state(state);
  assert.equal(sample()?.running,false);
});
