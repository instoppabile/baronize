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
  let sample!:()=>RhythmSample, playing!:()=>boolean, wakes=0;
  const viz=runInNewContext(visualScript+';createVisual()',{
    player,Date:{now:()=>now},setTimeout(){},
    el:(id:string)=>elements[id]??{},
    document:{
      addEventListener(){},createElement:()=>({}),
      head:{appendChild:(script:{onload:()=>void})=>script.onload()}
    },
    window:{BaronRhythm:createRhythm,BaronVisuals:{
      scenes:['Prism EQ'],animate(...args:unknown[]){
        sample=args[7] as typeof sample;
        playing=args[3] as typeof playing;
        return {wake(){wakes++;}};
      }
    }}
  });
  button.onclick();
  assert.equal(playing(),false);
  viz.state(1);
  assert.equal(playing(),true);
  assert.equal(wakes,1);
  assert.equal(sample()?.running,true);
  now=900;
  assert.equal(sample(),null);
  seconds=11;
  assert.equal(sample()?.time,11);
  state=2;
  viz.state(state);
  assert.equal(playing(),false);
  assert.equal(sample()?.running,false);
});

for(const scenario of ['missing','throw','callback','stalled','black','healthy','limited','tizen','skip']){
  test('TV visual recovery: '+scenario,()=>{
    const tasks=new Map<number,{fn:()=>void,delay:number}>();
    let serial=0,starts=0,painted=0,label='',heartbeat=()=>{},now=100;
    function step(delay:number){
      const task=[...tasks].find(([,v])=>v.delay===delay);
      assert.ok(task);
      tasks.delete(task[0]);task[1].fn();
    }
    const gradient=()=>({addColorStop(){}});
    const context=new Proxy({
      createLinearGradient:gradient,createRadialGradient:gradient,
      fillRect(){painted++},
      getImageData(){return {data:[0,0,0,255,scenario==='black'?0:200,0,0,255]}}
    },{get(target,key){return Reflect.get(target,key)??(()=>{});}});
    const canvas={
      getContext:()=>context,cloneNode:()=>({...canvas}),parentNode:{replaceChild(){}},
      setAttribute(_:string,value:string){label=value}
    };
    const nodes:Record<string,any>={
      art:canvas,stage:{hidden:true,contains:()=>false},visual:{scrollIntoView(){}},
      visualToggle:{setAttribute(){}},scenePicker:{focus(){},appendChild(){}}
    };
    let playing=false;
    const video={readyState:2,videoWidth:1280,videoHeight:720,src:'',muted:false,loop:false,
      play(){playing=true},pause(){playing=false},setAttribute(){},removeAttribute(){},load(){}};
    const profiles:boolean[]=[];
    const viz=runInNewContext(visualScript+';createVisual()',{
      Date:{now:()=>now},
      el:(id:string)=>nodes[id]??={},
      setTimeout(fn:()=>void,delay:number){tasks.set(++serial,{fn,delay});return serial;},
      clearTimeout(id:number){tasks.delete(id)},
      document:{addEventListener(){},createElement:(tag:string)=>tag==='video'?video:{...canvas},
        head:{appendChild(script:{onload():void}){script.onload()}}},
      window:{navigator:{userAgent:scenario==='tizen'?'SMART-TV Tizen 4.0':''},BaronVisuals:scenario==='missing'?null:{
        scenes:scenario==='skip'?['Broken','Modern','Other']:['Modern'],animate(...args:any[]){
          starts++;
          profiles.push(args[9]);
          if(scenario==='limited'&&!args[9]||scenario==='skip'&&args[1]===0)throw Error('heavy');
          if(scenario==='throw')throw Error('unsupported');
          if(scenario==='callback')args[5]();
          heartbeat=args[7];
          return {destroy(){}};
        }
      }}
    });
    nodes.visualToggle.onclick();
    if(scenario==='missing'){
      assert.ok(painted>0);
      assert.ok(![...tasks.values()].some(t=>t.delay===55));
      viz.state(1);
      now+=55;step(55);
      viz.state(2);
      now+=55;step(55);
      const atPause=painted;
      now+=1000;step(55);
      assert.ok(painted>atPause);
      now+=1000;step(55);
      assert.ok(![...tasks.values()].some(t=>t.delay===55));
      viz.state(1);
      assert.ok([...tasks.values()].some(t=>t.delay===55));
    }
    if(scenario==='healthy'){
      step(2000);step(2000);
      assert.equal(starts,1);
    }
    viz.state(1);
    if(scenario==='stalled'){step(2000);step(2000);}
    if(scenario==='black'){heartbeat();step(2000);heartbeat();step(2000);}
    if(['black','healthy','tizen','limited','skip'].includes(scenario)){
      for(let j=0;j<2;j++){heartbeat();step(2000);}
    }
    if(['healthy','limited','tizen','skip'].includes(scenario)){
      assert.deepEqual(profiles,scenario==='healthy'?[false]:scenario==='tizen'?[true]:scenario==='skip'?[false,true,true]:[false,true]);
      if(scenario==='skip'){
        nodes.scenePrev.onclick();
        assert.match(label,/Other/);
        nodes.sceneNext.onclick();
      }
      assert.match(label,/Modern/);
      assert.equal(painted,0);
      viz.video(true);
      assert.ok(![...tasks.values()].some(t=>t.delay===2000));
      return;
    }
    assert.ok(painted>0);
    for(const name of ['EQ','Spectral','Warp','Time Traveler','Silk','Halo','Outrun','Orrery','Cathedral']){
      assert.equal(playing,false);
      assert.equal(label,name+' - Ambient');
      assert.equal(nodes.visualFailure.hidden,true);
      nodes.sceneNext.onclick();
    }
    assert.equal(label,'EQ - Ambient');
    nodes.scenePrev.onclick();
    assert.equal(label,'Cathedral - Ambient');
    viz.video(true);viz.video(false);
    assert.equal(starts,scenario==='missing'?0:2);
  });
}
