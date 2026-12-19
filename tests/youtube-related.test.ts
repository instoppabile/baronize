import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { GET } from '../app/legacy/route.ts';
import { continuePlaylist, isRadio, radioFallback, youtubeSource } from '../lib/youtube.ts';
import { radioQueue, type YTPlayer } from '../lib/youtube-player.ts';
import { RelatedVideos, relatedIds } from '../lib/youtube-related.ts';

const original = 'M7lc1UVf-VE', next = 'DlhWPVJNAOo', other = 'abc12345678';

test('only radio links qualify, including normalized history links', () => {
  const link = 'https://youtu.be/' + original;
  const source = youtubeSource(link)!;
  assert.ok(isRadio(source));
  assert.ok(isRadio(youtubeSource(source.watchUrl)!));
  for (const suffix of ['?list=PLabc', '?start_radio=0', '?list=RDabc&start_radio=0']) {
    assert.equal(isRadio(youtubeSource(link + suffix)!), false);
  }
});

test('watch next keeps the first 20 distinct videos in order, ignoring playlists and the original', () => {
  const ids = relatedIds(original, [
    { type: 'CompactVideo', video_id: original },
    { type: 'LockupView', content_type: 'PLAYLIST', content_id: other },
    { type: 'LockupView', content_type: 'VIDEO', content_id: next },
    { type: 'CompactVideo', video_id: next },
    { type: 'Video', video_id: '<invalid>' },
    { type: 'CompactVideo', video_id: other },
    ...Array.from({ length: 25 }, (_, i) => ({ type: 'Video', video_id: String(i).padStart(11, '0') })),
  ]);
  assert.deepEqual(ids.slice(0, 3), [next, other, '00000000000']);
  assert.equal(ids.length, 20);
});

test('invalid IDs never reach YouTube, concurrent and cached requests share work, failures allow retry', async () => {
  let calls = 0;
  const service = new RelatedVideos(async () => {
    if (++calls === 1) throw Error('unavailable');
    return [{ type: 'Video', video_id: next }];
  });
  await assert.rejects(service.get('invalid'));
  assert.equal(calls, 0);
  await assert.rejects(service.get(original));
  const results = await Promise.all([service.get(original), service.get(original)]);
  assert.deepEqual(results, [[next], [next]]);
  assert.deepEqual(await service.get(original), [next]);
  assert.equal(calls, 2);
});

function fixture(state: number, lookup = async (): Promise<string[]> => [next, other]) {
  const data = {
    state, items: [original], calls: 0, singles: 0,
    loaded: [] as { ids: string[]; index: number }[],
  };
  const target: YTPlayer = {
    getPlaylist: () => data.items, getPlaylistIndex: () => 0,
    getPlayerState: () => data.state, getVideoData: () => ({ video_id: original }),
    loadPlaylist(ids, index) { data.loaded.push({ ids, index }); },
    getCurrentTime: () => 42, getDuration: () => 100,
    playVideo() {}, pauseVideo() {}, nextVideo() {}, previousVideo() {}, destroy() {}, seekTo() {},
  };
  let current = target;
  const queue = radioQueue(target, original, player => { current = player; }, () => data.singles++,
    async () => { data.calls++; return lookup(); });
  queue.ready();
  return { queue, data, get player() { return current; } };
}

test('a late native Mix wins before the probe or during the lookup', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const first = fixture(1);
  first.data.items.push(other);
  t.mock.timers.tick(radioFallback.settleMs);
  assert.equal(first.data.calls, 0);
  const second = fixture(1);
  t.mock.timers.tick(radioFallback.settleMs);
  second.data.items.push(other);
  await setImmediate();
  assert.equal(second.data.calls, 1);
  assert.deepEqual(second.player.getPlaylist(), [original, other]);
  assert.equal(second.data.loaded.length, 0);
});

test('a playing original is not interrupted and the first advance starts at the next video', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture(1);
  t.mock.timers.tick(radioFallback.settleMs);
  f.data.state = 2;
  f.queue.stateChanged(2);
  await setImmediate();
  assert.equal(f.data.loaded.length, 0);
  assert.deepEqual(f.player.getPlaylist(), [original, next, other]);
  assert.equal(continuePlaylist(f.player), true);
  assert.deepEqual(f.data.loaded, [{ ids: [original, next, other], index: 1 }]);
  f.queue.stateChanged(1);
  assert.equal(f.data.calls, 1);
});

test('startup error and timeout try suggestions once before the single video', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const failed = fixture(-1);
  failed.queue.error();
  failed.queue.error();
  await setImmediate();
  assert.equal(failed.data.calls, 1);
  assert.deepEqual(failed.data.loaded, [{ ids: [original, next, other], index: 0 }]);
  failed.queue.error();
  assert.equal(failed.data.singles, 1);
  const stalled = fixture(3, async () => []);
  t.mock.timers.tick(radioFallback.startMs);
  await setImmediate();
  assert.equal(stalled.data.singles, 1);
  const playing = fixture(1, async () => { throw Error('offline'); });
  t.mock.timers.tick(radioFallback.settleMs);
  await setImmediate();
  assert.equal(playing.data.singles, 0);
  assert.equal(playing.queue.waiting(), false);
});

test('a short video ending during lookup advances once, a failed startup keeps the first video', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const short = fixture(1);
  t.mock.timers.tick(radioFallback.settleMs);
  short.data.state = 0;
  short.queue.stateChanged(0);
  const unstarted = fixture(0);
  t.mock.timers.tick(1);
  await setImmediate();
  assert.deepEqual(short.data.loaded.map(x => x.index), [1]);
  assert.deepEqual(unstarted.data.loaded.map(x => x.index), [0]);
});

test('autoplay blocking and a change of video cancel automatic actions', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const blocked = fixture(-1);
  blocked.queue.blocked();
  t.mock.timers.tick(radioFallback.startMs);
  assert.equal(blocked.data.calls, 0);
  const replaced = fixture(-1);
  replaced.queue.error();
  replaced.queue.finish();
  await setImmediate();
  assert.equal(replaced.data.loaded.length, 0);
  assert.equal(replaced.data.singles, 0);
});

for (const path of ['legacy', 'tizen-player']) {
  test(path + ' keeps the original playing and advances via the suggested queue', async t => {
    const url = 'https://example.org/' + path + '?lang=it&v=' + original;
    const html = await GET(new Request(url, { headers: { 'x-nonce': 'A'.repeat(22) + '==' } })).text();
    const src = html.match(/<iframe id="video"[^>]* src="([^"]+)"/)?.[1];
    assert.ok(src);
    // Exercise the emitted ES5 player with fake iframe events, without loading the visualizer.
    const script = html.slice(html.indexOf("var frame=el('video')"), html.indexOf('var playing=false, visualsOn=false'));
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let state = 1, calls = 0;
    const loaded: string[] = [];
    let events!: { onReady(): void; onStateChange(e: { data: number }): void };
    const YT = { Player: class {
      constructor(_frame: unknown, options: { events: typeof events }) { events = options.events; }
      getPlayerState() { return state; }
      getPlaylist() { return [original]; }
      getPlaylistIndex() { return 0; }
      loadPlaylist(ids: string[], index: number) { loaded.push(ids[index]); }
    } };
    const sandbox = {
      window: { YT }, YT, setTimeout, clearTimeout, songs: [] as string[],
      el: () => ({ src: src.replaceAll('&amp;', '&') }), viz: { state() {} }, transport() {},
      request(path: string, data: { videoId: string }, done: (error: null, result: { ids: string[] }) => void) {
        assert.equal(path, 'related');
        assert.equal(data.videoId, original);
        calls++;
        setTimeout(() => done(null, { ids: [next, other] }), 1);
      },
    };
    runInNewContext(script + '\nstart();', sandbox);
    events.onReady();
    events.onStateChange({ data: state });
    t.mock.timers.tick(radioFallback.settleMs);
    t.mock.timers.tick(1);
    assert.equal(calls, 1);
    assert.deepEqual(Array.from(sandbox.songs), [original, next, other]);
    assert.equal(loaded.length, 0);
    state = 0;
    events.onStateChange({ data: state });
    t.mock.timers.tick(1600);
    assert.deepEqual(loaded, [next]);
  });
}
