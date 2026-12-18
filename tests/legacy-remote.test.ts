import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {remote} from '../app/legacy/tv.ts';

test('TV: down moves through both home rails and opens the player playlist',()=>{
  type Point = {clientX:number, clientY:number};
  type MockNode = {
    id:string, hidden:boolean, offsetWidth:number, value:string, parentNode:object,
    children:MockNode[], focus():void, querySelectorAll():MockNode[],
    setAttribute?():void, onclick?:(point:Point)=>void, click?():void
  };
  type RemoteEvent = Partial<Point> & {
    key?:string, keyCode?:number, button?:number, isTrusted?:boolean,
    preventDefault():void, stopImmediatePropagation():void
  };
  type Listener = (event?:RemoteEvent)=>void;
  const nodes:Record<string,MockNode>={}, handlers:Record<string,Listener>={};
  const document={
    activeElement:{id:''},
    documentElement:{lang:'it',classList:{add(){}}},
    body:{appendChild(){},classList:{remove(){}}},
    createElement(){return {style:{}}}
  };
  function el(id:string):MockNode{
    return nodes[id]??={id,hidden:true,offsetWidth:100,value:'',parentNode:{},children:[],
      focus(){document.activeElement=this},querySelectorAll(){return this.children}};
  }
  const sandbox={el,document,window:{addEventListener(k:string,f:Listener){handlers[k]=f}},linkInput:el('v'),
    location:{search:'?remote=tizen&debugRemote=1'},frame:null as object|null,clearTimeout(){},setTimeout(){},
    bar:el('bar'),pause:el('pause'),trackIndex:0,queueState(){ctx.songs=['one','two']}};
  el('search').children=[el('q')];
  el('home').children=[el('q'),el('mine1'),el('community1')];
  el('homeMine').children=[el('mine1')];
  el('homeCommunity').children=[el('community1')];
  runInNewContext(remote,sandbox);
  // Globals installed by the legacy script in the VM.
  const ctx=sandbox as typeof sandbox & {
    show(index:number):void, diagnostic:{textContent:string},
    renderCards(box:MockNode):void, lastStep:number, songs:string[]
  };
  ctx.show(0);
  assert.equal(document.activeElement.id,'q');
  handlers.mousemove();
  assert.equal(ctx.diagnostic.textContent,'KEY - | UP - | POINTER 1');
  const press=(key:string)=>handlers.keydown({key,preventDefault(){},stopImmediatePropagation(){}});
  press('ArrowDown');
  const release=(key:string)=>handlers.keyup({key,preventDefault(){},stopImmediatePropagation(){}});
  release('ArrowDown');
  handlers.mousemove();
  assert.equal(ctx.diagnostic.textContent,'KEY 40 | UP 40 | POINTER 2');
  assert.equal(document.activeElement.id,'mine1');
  release('Down');
  assert.equal(document.activeElement.id,'community1');
  ctx.frame={};
  ctx.renderCards=box=>{box.children=[el('song1'),el('song2')]};
  handlers.keydown({keyCode:40,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(el('tracks').hidden,false);
  assert.equal(document.activeElement.id,'song1');
  press('ArrowRight');
  assert.equal(document.activeElement.id,'song2');
  el('pointerMode').setAttribute=()=>{};
  const pointer=el('pointerMode');
  assert.ok(pointer.onclick);
  pointer.onclick({clientX:200,clientY:100});
  const move=(clientX:number,clientY:number)=>handlers.mousemove({clientX,clientY,preventDefault(){},stopImmediatePropagation(){}});
  ctx.frame=null;
  move(200,110);
  assert.equal(document.activeElement.id,'mine1');
  let clicked=false;
  el('mine1').click=()=>{clicked=true};
  handlers.click({button:0,isTrusted:true,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(clicked,true);
  ctx.frame={};el('tracks').hidden=true;ctx.lastStep=0;
  move(200,120);
  assert.equal(el('tracks').hidden,false);
  assert.equal(document.activeElement.id,'song1');
});
