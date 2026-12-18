import test from 'node:test';
import assert from 'node:assert/strict';
import {createMusic} from '../lib/music.ts';

test('isolated frequencies drive distinct bands and columns at common sample rates',()=>{
  for(const sampleRate of [44100,48000]){
    const hz=sampleRate/2048;
    const columns=new Set<number>();
    for(const [index,f] of [45,100,300,900,3000,6000,12500].entries()){
      const bins=new Uint8Array(1024);
      bins[Math.round(f/hz)]=240;
      const frame=createMusic()(bins,hz,.04);
      assert.ok(frame.bands[index]>0);
      assert.equal(frame.bands.filter(Boolean).length,1);
      assert.equal(frame.columns.filter(Boolean).length,1);
      columns.add(frame.columns.findIndex(Boolean));
    }
    assert.equal(columns.size,7);
  }
});

test('regular kicks establish tempo, sustain does not retrigger, silence releases',()=>{
  for(const period of [40,50,60]){
    const read=createMusic(), bins=new Uint8Array(1024);
    let kicks=0;
    for(let i=0;i<period*12;i++){
      bins.fill(i%period<8?220:0,1,7);
      const frame=read(bins,48000/2048,.01);
      if(frame.kick===1)kicks++;
    }
    assert.equal(kicks,12);
    const frame=read(bins,48000/2048,.01);
    assert.ok(Math.abs(frame.bpm-6000/period)<.1);
    for(let i=0;i<200;i++)read(bins,48000/2048,.01);
    assert.ok(frame.energy<.001 && frame.kick<.001 && frame.attack<.001);
  }
});

test('a treble transient does not launch a bass burst and pause freezes phase',()=>{
  const read=createMusic(), bins=new Uint8Array(1024);
  bins.fill(255,180,330);
  const frame=read(bins,48000/2048,.04,8,145);
  assert.ok(frame.attack>0);
  assert.equal(frame.kick,0);
  assert.ok(frame.eruption<0);
  const before=JSON.stringify(frame);
  read(bins.fill(255),48000/2048,0,20,90);
  assert.equal(JSON.stringify(frame),before);
});

test('kick, snare and hat have descending speed influence and distinct releases',()=>{
  const read=[createMusic(),createMusic(),createMusic()];
  const samples=[new Uint8Array(1024).fill(210,1,7),
    new Uint8Array(1024).fill(210,7,22).fill(210,86,171),
    new Uint8Array(1024).fill(210,256,680)];
  const [kick,snare,hat]=read.map((f,i)=>f(samples[i],48000/2048,.02));
  assert.ok(kick.kick>.9 && !kick.snare && !kick.hat);
  assert.ok(snare.snare>.9 && !snare.kick && !snare.hat);
  assert.ok(hat.hat>.9 && !hat.kick && !hat.snare);
  assert.ok(kick.speed>snare.speed && snare.speed>hat.speed);
  for(let i=0;i<5;i++)for(const f of read)f(new Uint8Array(1024),48000/2048,.02);
  assert.ok(kick.kick>snare.snare && snare.snare>hat.hat && hat.hat<.11);
});

test('sixteenth hats and backbeat leave the 100 BPM kick clock intact',()=>{
  const read=createMusic(false), bins=new Uint8Array(1024);
  let hats=0,snares=0;
  for(let i=0;i<1200;i++){
    bins.fill(0);
    if(i%60===0)bins.fill(220,1,7);
    if(i%120===60)bins.fill(210,7,22).fill(210,86,171);
    if(i%15===0)bins.fill(240,256,680);
    const frame=read(bins,48000/2048,.01);
    if(frame.hat===1)hats++;
    if(frame.snare===1)snares++;
    if(i>600)assert.ok(Math.abs(frame.bpm-100)<.1);
  }
  assert.equal(hats,80);
  assert.equal(snares,10);
});
