import test from 'node:test';
import assert from 'node:assert/strict';
import { EmbedHistory } from '../lib/youtube-history.ts';
const link=(n:number)=>'https://youtube.com/watch?v='+String(n).padStart(11,'0');
test('shared RAM history stores only date and normalized link, keeps newest 100 and paginates by 20',()=>{
  const history=new EmbedHistory();
  for(let n=0;n<105;n++)history.add(link(n),new Date(1700000000000+n));
  const first=history.page();assert.equal(first.total,100);assert.equal(first.pages,5);assert.equal(first.items.length,20);
  assert.ok(first.items[0].link.includes('00000000104'));assert.deepEqual(Object.keys(first.items[0]).sort(),['addedAt','link']);
  const last=history.page(5);assert.equal(last.items.length,20);assert.ok(last.items[19].link.includes('00000000005'));
  assert.equal(history.page(99).page,5);assert.equal(history.page(-1).page,1);assert.equal(history.page(1.5).page,1);
});
test('duplicate links move to the top with a new date; invalid links never enter history',()=>{
  const history=new EmbedHistory();history.add(link(1));history.add(link(2));history.add(link(1),new Date(0));
  assert.equal(history.page().total,2);assert.equal(history.page().items[0].addedAt,new Date(0).toISOString());
  assert.throws(()=>history.add('https://evil.example/watch?v=00000000001'));
  assert.equal(history.page().total,2);assert.equal(new EmbedHistory().page().total,0);
  const page=history.page();page.items[0].link='changed';assert.notEqual(history.page().items[0].link,'changed');
});
