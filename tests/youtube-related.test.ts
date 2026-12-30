import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { GET } from '../app/legacy/route.ts';
import { continuePlaylist, isRadio, radioFallback, youtubeSource } from '../lib/youtube.ts';
import { fetchPlaylistTitles, radioQueue, type YTPlayer } from '../lib/youtube-player.ts';
import { RelatedVideos, relatedIds } from '../lib/youtube-related.ts';
import { YouTubeSearch } from '../lib/youtube-search.ts';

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

test('Radio and manual searches keep independent clients when either operation fails', async t => {
  const { Innertube } = await import('youtubei.js');
  let created = 0;
  const calls: string[] = [];
  t.mock.method(Innertube, 'create', async () => {
    const id = ++created;
    return {
      async getInfo(videoId: string) {
        calls.push('related-' + id);
        if (videoId === original) throw Error('suggestions unavailable');
        return { watch_next_feed: [{ type: 'Video', video_id: next }] };
      },
      async search(query: string) {
        calls.push('search-' + id);
        if (query === 'unavailable') throw Error('search unavailable');
        return { videos: [{ is: () => true, id: original, title: 'Song', author: { name: 'Artist' } }] };
      },
    };
  });
  const related = new RelatedVideos(), search = new YouTubeSearch();
  await assert.rejects(related.get(original), /suggestions unavailable/);
  assert.deepEqual(await search.search('song'), [{ videoId: original, title: 'Song', channel: 'Artist' }]);
  await assert.rejects(search.search('unavailable'), { status: 503 });
  assert.deepEqual(await related.get(other), [next]);
  assert.deepEqual(calls, ['related-1', 'search-2', 'search-2', 'related-1']);
  assert.equal(created, 2);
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
    getVolume: () => 65, isMuted: () => false,
    playVideoAt() {}, playVideo() {}, pauseVideo() {}, nextVideo() {}, previousVideo() {}, destroy() {}, seekTo() {},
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
  assert.equal(f.player.getVolume?.(), 65);
  assert.equal(f.player.isMuted?.(), false);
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

// Exercise the emitted ES5 player with fake iframe events, without loading the visualizer.
async function tvFixture(path: string, suffix = '') {
  const url = 'https://example.org/' + path + '?lang=it&v=' + original + suffix;
  const html = await GET(new Request(url, { headers: { 'x-nonce': 'A'.repeat(22) + '==' } })).text();
  const src = html.match(/<iframe id="video"[^>]* src="([^"]+)"/)?.[1];
  assert.ok(src);
  const script = html.slice(html.indexOf("var frame=el('video')"), html.indexOf('var playing=false, visualsOn=false'));
  const data = { state: 1, items: [original], loaded: [] as string[], calls: 0 };
  let events!: { onReady(): void; onStateChange(e: { data: number }): void; onAutoplayBlocked(): void };
  const YT = { Player: class {
    constructor(_frame: unknown, options: { events: typeof events }) { events = options.events; }
    getPlayerState() { return data.state; }
    getPlaylist() { return data.items; }
    getPlaylistIndex() { return 0; }
    loadPlaylist(ids: string[], index: number) { data.loaded.push(ids[index]); }
  } };
  const sandbox = {
    window: { YT }, YT, setTimeout, clearTimeout, songs: [] as string[],
    el: () => ({ src: src.replaceAll('&amp;', '&') }), viz: { state() {} }, transport() {}, english: false,
    request(path: string, body: { videoId: string }, done: (error: null, result: { ids: string[] }) => void) {
      assert.equal(path, 'related');
      assert.equal(body.videoId, original);
      data.calls++;
      const timer = setTimeout(() => done(null, { ids: [next, other] }), 1);
      return { abort() { clearTimeout(timer); } };
    },
  };
  runInNewContext(script + '\nstart();', sandbox);
  events.onReady();
  events.onStateChange({ data: data.state });
  return { data, events, sandbox };
}

for (const path of ['legacy', 'tizen-player']) {
  test(path + ' skips suggestions for a manual single, a playlist or a disabled radio', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    for (const suffix of ['&single=1', '&list=PLabc', '&list=RDabc&start_radio=0']) {
      const { data } = await tvFixture(path, suffix);
      t.mock.timers.tick(radioFallback.startMs);
      assert.equal(data.calls, 0, suffix);
    }
  });

  test(path + ' prefers a late native Mix and respects autoplay blocking', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const native = await tvFixture(path);
    const blocked = await tvFixture(path);
    blocked.events.onAutoplayBlocked();
    t.mock.timers.tick(radioFallback.settleMs);
    assert.equal(native.data.calls, 1);
    native.data.items.push(other);
    t.mock.timers.tick(1);
    assert.deepEqual(Array.from(native.sandbox.songs), [original, other]);
    assert.deepEqual(native.data.loaded, []);
    assert.equal(blocked.data.calls, 0);
  });

  test(path + ' keeps the original playing and advances via the suggested queue', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { data, events, sandbox } = await tvFixture(path);
    t.mock.timers.tick(radioFallback.settleMs);
    t.mock.timers.tick(1);
    assert.equal(data.calls, 1);
    assert.deepEqual(Array.from(sandbox.songs), [original, next, other]);
    assert.equal(data.loaded.length, 0);
    data.state = 0;
    events.onStateChange({ data: data.state });
    t.mock.timers.tick(1600);
    assert.deepEqual(data.loaded, [next]);
  });
}

test('selecting a suggested track starts at the selected index without an initial reload', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture(1);
  t.mock.timers.tick(radioFallback.settleMs);
  await setImmediate();
  f.player.playVideoAt(3);
  assert.equal(f.data.loaded.length, 0);
  f.player.playVideoAt(2);
  assert.deepEqual(f.data.loaded, [{ ids: [original, next, other], index: 2 }]);
  f.queue.finish();
});

test('one videos.list request looks up 50 titles and maps out-of-order results by ID', async () => {
  const ids = Array.from({ length: 50 }, (_, i) => String(i).padStart(11, '0'));
  const calls: URL[] = [];
  const titles = new Map<string, string>();
  await fetchPlaylistTitles([...ids, 'invalid', ids[0]], 'test-key', new AbortController().signal,
    batch => batch.forEach((value, id) => titles.set(id, value)), async (input, init) => {
      calls.push(new URL(String(input)));
      assert.equal(new Headers(init?.headers).get('X-Goog-Api-Key'), 'test-key');
      assert.equal(init?.credentials, 'omit');
      assert.equal(init?.referrerPolicy, 'strict-origin');
      return Response.json({ items: [ids[49], other, ids[0]].map(id => ({ id, snippet: { title: 'Track ' + id } })) });
    });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].pathname, '/youtube/v3/videos');
  assert.equal(calls[0].searchParams.get('id'), ids.join(','));
  assert.ok(!calls[0].href.includes('test-key'));
  assert.equal(titles.size, 2);
  assert.equal(titles.get(ids[49]), 'Track ' + ids[49]);
});

test('without a browser key, playlist titles use batches of 20 and tolerate missing titles', async () => {
  const ids = Array.from({ length: 50 }, (_, i) => String(i).padStart(11, '0'));
  const sizes: number[] = [];
  const titles: string[] = [];
  await fetchPlaylistTitles(ids, undefined, new AbortController().signal, batch => titles.push(...batch.keys()),
    async (input, init) => {
      const url = new URL(String(input), 'https://baronize.pages.dev');
      assert.equal(url.pathname, '/api/youtube/titles');
      assert.equal(new Headers(init?.headers).has('X-Goog-Api-Key'), false);
      const batch = url.searchParams.get('ids')!.split(',');
      sizes.push(batch.length);
      if (sizes.length === 2) throw Error('unavailable');
      return Response.json({ titles: { [batch[0]]: 'Song' } });
    });
  assert.deepEqual(sizes, [20, 20, 10]);
  assert.deepEqual(titles, [ids[0], ids[40]]);
});

test('a late native Mix replaces queued suggestions even without a playback event', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture(1);
  t.mock.timers.tick(radioFallback.settleMs);
  await setImmediate();
  assert.equal(f.player.getPlaylist().length, 3);
  f.data.items = Array.from({ length: 50 }, (_, i) => String(i).padStart(11, '0'));
  f.queue.refresh();
  assert.deepEqual(f.player.getPlaylist(), f.data.items);
  assert.equal(f.data.loaded.length, 0);
});
