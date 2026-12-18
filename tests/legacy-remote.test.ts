import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {remote} from '../app/legacy/tv.ts';

test('TV: down moves through both home rails and opens the player playlist',()=>{
  const nodes={},handlers={};
  const document={documentElement:{lang:'it',classList:{add(){}}},body:{appendChild(){}},createElement(){return {style:{}}}};
  function el(id){
    return nodes[id]??={id,hidden:true,offsetWidth:100,value:'',parentNode:{},children:[],
      focus(){document.activeElement=this},querySelectorAll(){return this.children}};
  }
  const ctx={el,document,window:{addEventListener(k,f){handlers[k]=f}},linkInput:el('v'),
    location:{search:'?remote=tizen&debugRemote=1'},frame:null,clearTimeout(){},setTimeout(){},
    bar:el('bar'),pause:el('pause'),trackIndex:0,queueState(){ctx.songs=['one','two']}};
  el('search').children=[el('q')];
  el('home').children=[el('q'),el('mine1'),el('community1')];
  el('homeMine').children=[el('mine1')];
  el('homeCommunity').children=[el('community1')];
  runInNewContext(remote,ctx);
  ctx.show(0);
  assert.equal(document.activeElement.id,'q');
  handlers.mousemove();
  assert.equal(ctx.diagnostic.textContent,'KEY - | UP - | POINTER 1');
  const press=key=>handlers.keydown({key,preventDefault(){},stopImmediatePropagation(){}});
  press('ArrowDown');
  const release=key=>handlers.keyup({key,preventDefault(){},stopImmediatePropagation(){}});
  release('ArrowDown');
  handlers.mousemove();
  assert.equal(ctx.diagnostic.textContent,'KEY 40 | UP 40 | POINTER 2');
  assert.equal(document.activeElement.id,'mine1');
  release('Down');
  assert.equal(document.activeElement.id,'community1');
  ctx.frame={};
  ctx.renderCards=box=>{box.children=[el('song1'),el('song2')]};
  document.body.classList={remove(){}};
  handlers.keydown({keyCode:40,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(el('tracks').hidden,false);
  assert.equal(document.activeElement.id,'song1');
  press('ArrowRight');
  assert.equal(document.activeElement.id,'song2');
  el('pointerMode').setAttribute=()=>{};
  el('pointerMode').onclick({clientX:200,clientY:100});
  const move=(clientX,clientY)=>handlers.mousemove({clientX,clientY,preventDefault(){},stopImmediatePropagation(){}});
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
