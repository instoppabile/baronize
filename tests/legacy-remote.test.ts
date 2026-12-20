import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {remote,tvStyle} from '../app/legacy/tv.ts';

test('TV transport draws a circular focus ring instead of the default outline',()=>{
  assert.match(tvStyle,/#transport button\{[^}]*border-radius:50%/);
  assert.match(tvStyle,/#transport button:focus\{[^}]*outline:none[^}]*box-shadow:[^}]*#d5fb75/);
});

test('TV: default pointer steering, held arrows, playlist boundaries, visuals and menu',()=>{
  type Point = {clientX:number, clientY:number};
  type MockNode = {
    id:string, hidden:boolean, offsetWidth:number, value:string, parentNode:object,
    children:MockNode[], focus():void, querySelectorAll():MockNode[],
    setAttribute?():void, onclick?:(point:Point)=>void, click?():void
  };
  type RemoteEvent = Partial<Point> & {
    target?:MockNode,movementX?:number,repeat?:boolean,key?:string, keyCode?:number, button?:number, isTrusted?:boolean,
    preventDefault():void, stopImmediatePropagation():void
  };
  type Listener = (event?:RemoteEvent)=>void;
  const nodes:Record<string,MockNode>={}, handlers:Record<string,Listener>={};
  const document={
    pointerLockElement:null as object|null,
    activeElement:{id:''},
    documentElement:{lang:'it',classList:{add(){}}},
    body:{className:"",appendChild(){},classList:{remove(){}}},
    createElement(){return {style:{}}}
  };
  function el(id:string):MockNode{
    return nodes[id]??={id,hidden:true,setAttribute(){},offsetWidth:100,value:'',parentNode:{},children:[],
      focus(){document.activeElement=this},querySelectorAll(){return this.children}};
  }
  let clock=1000,playing=true,scene=0;
  let time=20;
  let idle=()=>{};
  Object.assign(el('progress'),{style:{}});
  const sandbox={advance:0,probe:0,titles:{},ready:true,player:{getDuration:()=>200,getCurrentTime:()=>time,seekTo(t:number){time=t}},el,document,get playing(){return playing},window:{innerWidth:1920,addEventListener(k:string,f:Listener){handlers[k]=f}},linkInput:el('v'),
    location:{search:''},visualsOn:false,Date:{now:()=>clock},setVisuals(on:boolean){ctx.visualsOn=on},togglePlayback(){playing=!playing},frame:null as object|null,clearTimeout(){},setTimeout(fn:()=>void,ms:number){if(ms===7000)idle=fn},
    trackIndex:0,queueState(){ctx.songs=Array.from({length:50},(_,i)=>'song'+(i+1))}};
  Object.assign(el('home'),{insertBefore(){}});
  Object.assign(el('lookup'),{appendChild(){}});
  el('closePanel').click=()=>el('closePanel').onclick?.({clientX:0,clientY:0});
  el('search').children=[el('q')];
  el('home').children=[el('q'),el('mine1'),el('community1')];
  el('homeMine').children=[el('mine1')];
  el('homeCommunity').children=[el('community1')];
  el('menu').children=['goHome','searchPage','linkPage','minePage','usersPage','infoPage','tipsPage'].map(el);
  el('links').children=[el('v')];
  el('searchPage').click=()=>el('searchPage').onclick?.({clientX:0,clientY:0});
  el('linkPage').click=()=>el('linkPage').onclick?.({clientX:0,clientY:0});
  el('sceneNext').click=()=>scene++;
  el('scenePrev').click=()=>scene--;
  runInNewContext(remote,sandbox);
  // Globals installed by the legacy script in the VM.
  const ctx=sandbox as typeof sandbox & {
    show(index:number):void, advance?:number,probe?:number,viz:{state():void,video():void},cinemaOwnsScreen:boolean,
    renderCards(box:MockNode,items:{videoId:string}[]):void, songs:string[],
    syncWaitingControls(active:boolean,playable?:boolean):void
  };
  ctx.show(0);
  assert.equal(document.activeElement.id,'q');
  const press=(key:string)=>handlers.keydown({key,repeat:false,preventDefault(){},stopImmediatePropagation(){}});
  press('ArrowUp');
  assert.equal(ctx.visualsOn,true);
  press('ArrowDown');
  assert.equal(ctx.visualsOn,false);
  assert.equal(el('tracks').hidden,true);
  press('ArrowRight');
  assert.equal(el('overlay').hidden,false);
  press('Escape');
  assert.equal(document.activeElement.id,'q');
  press('ArrowDown');
  const release=(key:string)=>handlers.keyup({key,preventDefault(){},stopImmediatePropagation(){}});
  release('ArrowDown');
  assert.equal(document.activeElement.id,'mine1');
  release('Down');
  assert.equal(document.activeElement.id,'community1');
  ctx.frame={};
  for(const id of ['mixPrev','mixNext'])el(id).click=()=>el(id).onclick?.({clientX:0,clientY:0});
  ctx.renderCards=(box,items)=>{box.children=items.map(x=>el(x.videoId))};
  handlers.keydown({keyCode:40,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(document.activeElement.id,'pausePlay');
  idle();
  assert.equal(el('controls').hidden,true);
  el('waiting').hidden=false;
  ctx.syncWaitingControls(true);
  el('waiting').hidden=true;
  playing=false;
  press('Enter');
  assert.equal(playing,true);
  assert.equal(el('controls').hidden,true);
  ctx.syncWaitingControls(false,true);
  assert.equal(el('controls').hidden,true);
  assert.equal(document.activeElement.id,'watch');
  press('Enter');
  press('ArrowDown');
  assert.equal(document.activeElement.id,'seek');
  press('ArrowRight');
  press('ArrowRight');
  press('Enter');
  assert.equal(time,30);
  Object.assign(el('seek'),{getBoundingClientRect:()=>({left:100,width:800})});
  handlers.click({button:0,target:el('seek'),clientX:700,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(time,150);
  press('ArrowUp');
  press('ArrowDown');
  press('ArrowDown');
  assert.equal(el('tracks').hidden,false);
  assert.equal(document.activeElement.id,'song1');
  press('ArrowRight');
  assert.equal(document.activeElement.id,'song2');
  const holdRight=()=>handlers.keydown({key:'ArrowRight',repeat:true,preventDefault(){},stopImmediatePropagation(){}});
  holdRight();
  assert.equal(document.activeElement.id,'song2');
  clock+=340;
  for(let i=0;i<20;i++){holdRight();clock+=125;}
  assert.equal(document.activeElement.id,'mixNext');
  press('Enter');
  assert.equal(document.activeElement.id,'song21');
  press('ArrowLeft');
  assert.equal(document.activeElement.id,'mixPrev');
  press('ArrowLeft');
  assert.equal(document.activeElement.id,'song20');
  for(let i=0;i<21;i++)press('ArrowLeft');
  assert.equal(document.activeElement.id,'song1');
  assert.equal(el('menu').hidden,true);
  press('ArrowUp');
  ctx.trackIndex=22;
  press('ArrowDown');
  assert.equal(document.activeElement.id,'song23');
  assert.equal(el('songs').children.length,10);
  assert.equal(el('songs').children[0].id,'song21');
  for(let i=0;i<32;i++)press('ArrowRight');
  assert.equal(document.activeElement.id,'song50');
  press('ArrowUp');
  assert.equal(document.activeElement.id,'seek');
  press('ArrowUp');
  press('Enter');
  assert.equal(playing,false);
  press('Enter');
  assert.equal(playing,true);
  press('ArrowUp');
  assert.equal(ctx.visualsOn,true);
  press('ArrowRight');
  assert.equal(scene,1);
  press('ArrowLeft');
  assert.equal(scene,0);
  press('ArrowDown');
  assert.equal(ctx.visualsOn,false);
  assert.equal(el('tracks').hidden,true);
  press('ArrowLeft');
  assert.equal(el('menu').hidden,false);
  assert.ok(ctx.frame);
  press('ArrowRight');
  assert.equal(el('menu').hidden,true);
  assert.ok(ctx.frame);
  press('ArrowLeft');
  press('ArrowLeft');
  press('ArrowDown');
  const video=ctx.frame;
  press('Enter');
  assert.equal(ctx.frame,video);
  assert.equal(document.body.className,'cinema panel');
  assert.equal(document.activeElement.id,'v');
  press('ArrowLeft');
  assert.equal(el('menu').hidden,true);
  press('Escape');
  assert.equal(document.activeElement.id,'pausePlay');
  press('ArrowLeft');
  press('ArrowLeft');
  press('ArrowUp');
  press('Enter');
  assert.equal(document.activeElement.id,'q');
  assert.equal(document.body.className,'cinema panel');
  press('Escape');
  assert.equal(document.body.className,'cinema');
  assert.equal(ctx.frame,video);
  assert.equal(playing,true);
  press('ArrowRight');
  press('ArrowRight');
  assert.equal(el('overlay').hidden,false);
  assert.equal(el('lookup').hidden,false);
  assert.equal(document.activeElement.id,'q');
  assert.equal(ctx.frame,video);
  assert.equal(playing,true);
  press('ArrowUp');
  press('Enter');
  assert.equal(el('overlay').hidden,true);
  assert.equal(document.activeElement.id,'pausePlay');
  assert.equal(ctx.frame,video);
  assert.equal(playing,true);
  const keysNode=el('keys');
  Object.assign(keysNode,{appendChild(line:MockNode){keysNode.children.push(line)}});
  let seq=0;
  document.createElement=()=>{
    const node=el('key'+seq++);
    return Object.assign(node,{style:{},appendChild(child:MockNode){node.children.push(child)},
      click(){node.onclick?.({clientX:0,clientY:0})}});
  };
  press('ArrowRight');press('ArrowRight');
  el('q').value='abc';
  press('Enter');
  const bottom=el('keys').children[5].children;
  bottom[2].click?.();
  assert.equal(el('q').value,'ab');
  bottom[4].click?.();
  assert.equal(el('keys').hidden,true);
  assert.equal(el('overlay').hidden,false);
  assert.equal(document.activeElement.id,'q');
  press('Escape');
  let visualState=1;
  Object.assign(ctx,{viz:{state(value:number){visualState=value;},video(){}},waiting(){},transport(){},releaseScreen(){}});
  el('goHome').click=()=>el('goHome').onclick?.({clientX:0,clientY:0});
  press('ArrowLeft');press('ArrowLeft');press('ArrowUp');
  assert.equal(ctx.frame,video);
  press('Enter');
  assert.equal(ctx.frame,null);
  assert.equal(visualState,-1);
  el('q').value='';
  ctx.show(0);
  press('ArrowLeft');
  press('Enter');
  assert.equal(el('overlay').hidden,false);
  assert.equal(document.activeElement.id,'q');
  press('ArrowUp');
  assert.equal(document.activeElement.id,'closePanel');
  press('Enter');
  assert.equal(el('overlay').hidden,true);
  assert.equal(document.activeElement.id,'q');
  press('ArrowLeft');
  press('ArrowDown');
  press('Enter');
  assert.equal(document.activeElement.id,'v');
  press('ArrowUp');
  assert.equal(document.activeElement.id,'closePanel');
  press('Escape');
  assert.equal(el('overlay').hidden,true);
  assert.equal(document.activeElement.id,'q');
  const move=(clientX:number,clientY:number,dt=20)=>{
    clock+=dt;
    handlers.mousemove({clientX,clientY,preventDefault(){},stopImmediatePropagation(){}});
  };
  move(200,100);
  move(200,110);
  assert.equal(document.activeElement.id,'mine1');
  const cards=Array.from({length:20},(_,i)=>el('mine'+(i+1)));
  const rail={className:'rail',clientWidth:500,scrollLeft:0};
  cards.forEach((card,i)=>Object.assign(card,{
    parentNode:rail,offsetLeft:i*100,previousElementSibling:cards[i-1],nextElementSibling:cards[i+1]
  }));
  el('homeMine').children=cards;
  move(210,110);
  move(220,110);
  assert.equal(document.activeElement.id,'mine2');
  move(230,110,150);
  assert.equal(document.activeElement.id,'mine3');
  for(let i=1;i<=55;i++)move(230+i*5,110,60);
  assert.equal(document.activeElement.id,'mine20');
  assert.equal(rail.scrollLeft,1505);
  move(495,110);
  assert.equal(document.activeElement.id,'mine19');
  for(let i=1;i<=55;i++)move(495-i*5,110,60);
  assert.equal(document.activeElement.id,'mine1');
  assert.equal(rail.scrollLeft,0);
  cards.forEach(card=>{card.parentNode={}});
  assert.equal(el('menu').hidden,true);
  let clicked=false;
  el('mine1').click=()=>{clicked=true};
  handlers.click({button:0,isTrusted:true,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(clicked,true);
  move(1900,110);
  move(1919,110);
  move(1919,110,120);
  assert.equal(document.activeElement.id,'mine2');
  move(1919,110,120);
  move(1919,110,75);
  assert.equal(document.activeElement.id,'mine3');
  move(1919,110,45);
  assert.equal(document.activeElement.id,'mine4');
  move(1918,110,10);
  assert.equal(document.activeElement.id,'mine3');
  handlers.blur();
  move(0,110);
  assert.equal(document.activeElement.id,'mine3');
  move(1,110);
  assert.equal(document.activeElement.id,'mine4');
  document.pointerLockElement=document.documentElement;
  for(const movementX of [-6,-6,6]){
    clock+=250;
    handlers.mousemove({clientX:1919,clientY:110,movementX,preventDefault(){},stopImmediatePropagation(){}});
  }
  assert.equal(document.activeElement.id,'mine3');
  // Home uses local length for personal history and server pagination for users.
  const opened:string[]=[];
  Object.assign(ctx,{
    pageSize:20,myItems:cards.map(card=>({videoId:card.id})),
    myVideos(page:number){opened.push('mine:'+page)},
    recent(page:number){opened.push('users:'+page)}
  });
  for(const id of ['homeMine','homeCommunity']){
    const box=el(id);
    Object.assign(box,{appendChild(button:MockNode){
      button.offsetWidth=100;button.parentNode=box;
      button.focus=()=>{document.activeElement=button};
      button.click=()=>button.onclick?.({clientX:0,clientY:0});
      box.children.push(button);
    }});
  }
  runInNewContext('renderHomeMine()',ctx);
  assert.equal(el('homeMine').children.length,20);
  runInNewContext('myItems.push({videoId:"extra"});renderHomeMine();renderHomeHistory(el("homeCommunity"),myItems.slice(0,20).map(item=>({videoId:"user"+item.videoId})),true,3,"")',ctx);
  for(const id of ['homeMine','homeCommunity']){
    ctx.show(0);
    const row=el(id).children;
    assert.equal(row.length,21);
    row[19].focus();
    press('ArrowRight');
    assert.equal(document.activeElement,row[20]);
    press('Enter');
  }
  assert.deepEqual(opened,['mine:2','users:2']);
  let pending:{onload():void}|undefined;
  Object.assign(ctx,{XMLHttpRequest:class {
    status=200;
    responseText='{"methods":[],"svg":""}';
    onload=()=>{};
    open(){}
    send(){pending=this;}
  }});
  for(const name of ['mine','users']){
    Object.assign(el(name),{querySelector(){return el(name+'Nav')}});
  }
  for(const [index,id] of ['lookup','links','mine','users','info','coffee'].entries()){
    ctx.show(0);
    press('ArrowLeft');
    for(let i=0;i<index;i++)press('ArrowDown');
    const item=el('menu').children[index+1];
    item.click=()=>item.onclick?.({clientX:0,clientY:0});
    press('Enter');
    assert.equal(el(id).hidden,false);
    assert.equal(el('overlay').hidden,false);
    press('ArrowUp');
    assert.equal(document.activeElement.id,'closePanel');
    press('Enter');
    assert.equal(el('overlay').hidden,true);
    assert.equal(document.activeElement.id,'q');
  }
  assert.ok(pending);
  pending.onload();
  assert.equal(document.activeElement.id,'q');
});
