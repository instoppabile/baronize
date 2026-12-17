import test from 'node:test';
import assert from 'node:assert/strict';
import { continuePlaylist, youtubeEmbed, youtubeSource } from '../lib/youtube.ts';
const id='M7lc1UVf-VE';
test('missing radio parameter is added once and Mix is explicitly experimental',()=>{
  const source=youtubeSource(`https://www.youtube.com/watch?v=${id}`)!;
  const watch=new URL(source.watchUrl);
  assert.equal(watch.searchParams.get('start_radio'),'1');assert.equal(watch.searchParams.getAll('start_radio').length,1);
  assert.equal(source.playlistId,`RD${id}`);assert.equal(source.experimentalRadio,true);
});
test('an existing playlist and radio parameter are preserved, not replaced with a generated Mix',()=>{
  const source=youtubeSource(`https://youtu.be/${id}?list=PLabc123&start_radio=0`)!;
  assert.equal(source.playlistId,'PLabc123');assert.equal(new URL(source.watchUrl).searchParams.get('start_radio'),'0');assert.equal(source.experimentalRadio,false);
});
test('explicitly disabled radio does not generate a Mix',()=>{
  const source=youtubeSource(`https://youtube.com/watch?v=${id}&start_radio=0`)!;
  assert.equal(source.playlistId,null);assert.equal(source.experimentalRadio,false);
});
test('embed keeps list and radio, enables official API and has a single-video fallback',()=>{
  const source=youtubeSource(`https://youtube.com/watch?v=${id}&list=RDabc123&start_radio=1`)!;
  const embed=new URL(youtubeEmbed(source,'https://baronize.example'));
  assert.equal(embed.hostname,'www.youtube-nocookie.com');assert.equal(embed.searchParams.get('list'),'RDabc123');assert.equal(embed.searchParams.get('start_radio'),'1');assert.equal(embed.searchParams.get('enablejsapi'),'1');assert.equal(embed.searchParams.get('origin'),'https://baronize.example');
  const fallback=new URL(youtubeEmbed(source,'https://baronize.example',true));assert.equal(fallback.searchParams.has('list'),false);assert.equal(fallback.searchParams.has('start_radio'),false);
});
test('untrusted URLs, invalid IDs and malformed playlists are rejected',()=>{
  for(const url of [`https://youtube.com.evil/watch?v=${id}`,`javascript://youtube.com/watch?v=${id}`,`https://user:pass@youtube.com/watch?v=${id}`,'https://youtube.com/watch?v=wrong',`https://youtube.com/watch?v=${id}&list=%3Cscript%3E`])assert.equal(youtubeSource(url),null);
});
test('next is invoked only when another playlist item exists',()=>{
  let next=0;const player={getPlaylist:()=>['one','two'],getPlaylistIndex:()=>0,nextVideo:()=>next++};assert.equal(continuePlaylist(player),true);assert.equal(next,1);
  player.getPlaylistIndex=()=>1;assert.equal(continuePlaylist(player),false);assert.equal(next,1);
  player.getPlaylist=()=>[];player.getPlaylistIndex=()=>-1;assert.equal(continuePlaylist(player),false);
});
