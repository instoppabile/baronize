import test from 'node:test';
import assert from 'node:assert/strict';
import { EmbedHistory } from '../lib/youtube-history.ts';
import { youtubeSource } from '../lib/youtube.ts';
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

test('a random trial can reach both ends of all 100 community entries without changing history', () => {
  const history = new EmbedHistory();
  for (let i = 0; i < 100; i++) history.add(link(i));
  const saved = history.snapshot();
  assert.equal(history.randomPlaylist(null, () => 0), saved[0].link);
  assert.equal(history.randomPlaylist(null, () => .9999), saved[99].link);
  assert.equal(history.randomPlaylist('RD00000000099', () => 0), saved[1].link);
  assert.deepEqual(history.snapshot(), saved);
});

test('trials preserve explicit playlists and avoid every entry of the current list when possible', () => {
  const history = new EmbedHistory();
  history.add(link(1) + '&start_radio=0');
  const playlist = history.add(link(2) + '&list=PLgroup&start_radio=0');
  history.add(link(3) + '&list=PLgroup&start_radio=0');
  assert.equal(history.randomPlaylist(null, () => .4), playlist.link);
  const mix = history.randomPlaylist('PLgroup');
  assert.ok(mix);
  assert.equal(youtubeSource(mix)?.playlistId, 'RD00000000001');
  assert.equal(youtubeSource(history.snapshot()[2].link)?.playlistId, null);
});

test('invalid or empty archives return no trial and a single valid choice can repeat', () => {
  const params = new URLSearchParams('random=playlist&exclude=RD00000000001');
  assert.deepEqual(new EmbedHistory().read(params), {link: null});
  const history = new EmbedHistory([{link: 'broken', addedAt: ''}]);
  assert.deepEqual(history.read(params), {link: null});
  const only = history.add(link(1));
  assert.deepEqual(history.read(params), {link: only.link});
});
