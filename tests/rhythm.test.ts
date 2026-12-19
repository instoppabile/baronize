import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRhythm} from '../lib/rhythm.ts';
import {createAmbient} from '../lib/ambient.ts';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const tv:{BaronRhythm:typeof createRhythm}=runInNewContext(
  readFileSync('public/legacy-visuals.js','utf8')+';window',{window:{}});
for(const factory of [createRhythm,tv.BaronRhythm]){
  const name=factory===createRhythm?'web':'TV';
  test(name+' sync follows title, pause, buffering, seek, rate and unavailable player',()=>{
    const clock=factory();
    let state=1, time=10;
    const player={getCurrentTime:()=>time,getPlayerState:()=>state,
      getPlaybackRate:()=>1.5,getVideoData:()=>({title:'Song 132 BPM'})};
    assert.equal(clock.read(player,0)?.beat,22);
    assert.equal(clock.read(player,200)?.time,10.3);
    for(state of [2,3,0])assert.equal(clock.read(player,300)?.running,false);
    state=1;time=45;
    assert.equal(clock.read(player,500)?.beat,99);
    assert.equal(clock.read(player,1000)?.running,false);
    assert.equal(clock.read(null,1001),null);
    assert.equal(clock.read({...player,getCurrentTime(){throw Error();}},1002),null);
  });
  test(name+' four taps calibrate phase and tempo until track changes',()=>{
    const clock=factory();
    let time=10,id='a';
    const player={getCurrentTime:()=>time,getPlayerState:()=>1,getVideoData:()=>({video_id:id,title:'Song'})};
    for(let i=0;i<4;i++){
      time=10+i*.6;
      assert.equal(clock.tap(player,i*600),i===3?'100 BPM':(i+1)+'/4');
    }
    assert.equal(clock.read(player,1800)?.beat,0);
    time=12.4;
    assert.ok(Math.abs(clock.read(player,2400)!.beat-1)<.001);
    id='b';
    assert.equal(clock.read(player,2500)?.bpm,120);
  });
}
test('smart bass peaks at the beat, rests on pause and handles backwards seeks',()=>{
  const synth=createAmbient(()=>.5);
  const bass=(beat:number,running=true)=>synth(.02,new Uint8Array(32),new Float32Array(32),{time:1,beat,running,bpm:120}).bass;
  assert.ok(bass(0)>bass(.5)*3);
  for(let i=0;i<60;i++)bass(0,false);
  assert.ok(bass(0,false)<.001);
  assert.equal(bass(-4096.5),bass(127.5));
});

