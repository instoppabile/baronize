import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server.js';
import { browserSearchFailure, createBrowserSearch } from '../lib/youtube-browser-search.ts';
import { createSearchCache } from '../lib/youtube-search-cache.ts';
import { browserSearchKey } from '../lib/youtube-search-config.ts';
import { searchFilters, videoSearchOrigin } from '../lib/youtube-search-common.ts';
import { proxy } from '../proxy.ts';

const key = 'AIza' + 'a'.repeat(35);
const video = { id: { videoId: 'abc12345678' }, snippet: { title: 'R&amp;B', channelTitle: 'Artist' } };
const filters = searchFilters();
const signal = new AbortController().signal;

test('only the dedicated public key enables Google connections on the video pages', t => {
  const saved = process.env;
  t.after(() => { process.env = saved; });
  process.env = { ...saved, YOUTUBE_API_KEY: key };
  delete process.env.YOUTUBE_BROWSER_API_KEY;
  function policy(path: string) {
    const headers = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130' };
    return proxy(new NextRequest('https://baronize.pages.dev' + path, { headers })).headers.get('content-security-policy')!;
  }
  assert.equal(browserSearchKey(), undefined);
  assert.ok(!policy('/it').includes(videoSearchOrigin));
  process.env.YOUTUBE_BROWSER_API_KEY = 'invalid</script>';
  assert.equal(browserSearchKey(), '');
  assert.ok(!policy('/legacy').includes(videoSearchOrigin));
  process.env.YOUTUBE_BROWSER_API_KEY = ' ' + key + ' ';
  assert.equal(browserSearchKey(), key);
  for (const path of ['/it', '/en', '/legacy', '/tizen-player']) {
    const csp = policy(path);
    assert.ok(csp.match(/connect-src [^;]+/)?.[0].includes(videoSearchOrigin));
    assert.ok(!csp.includes(key));
    assert.ok(!csp.includes('*.googleapis.com'));
  }
  for (const path of ['/login', '/iptv', '/admin', '/tizen-player/extra']) {
    assert.ok(!policy(path).includes(videoSearchOrigin));
  }
});

test('one direct request filters for videos, encodes the query, omits cookies and sends only the site origin', async () => {
  const requests: URL[] = [];
  const search = createBrowserSearch(async (input, init) => {
    const url = new URL(String(input));
    requests.push(url);
    assert.equal(url.origin + url.pathname, 'https://youtube.googleapis.com/youtube/v3/search');
    assert.ok(!url.href.includes(key));
    assert.equal(new Headers(init?.headers).get('X-Goog-Api-Key'), key);
    assert.equal(init?.credentials, 'omit');
    assert.equal(init?.cache, 'no-store');
    assert.equal(init?.redirect, 'error');
    assert.equal(init?.referrerPolicy, 'strict-origin');
    assert.equal(url.searchParams.get('type'), 'video');
    assert.equal(url.searchParams.get('maxResults'), '50');
    assert.equal(url.searchParams.get('videoEmbeddable'), 'true');
    assert.equal(url.searchParams.get('videoSyndicated'), 'true');
    return Response.json({ items: [video, video, null, { ...video, id: { channelId: 'abc12345678' } }] });
  });
  const result = await search(key, '  R&B   è #1  ', filters, signal);
  assert.deepEqual(result, [{ videoId: video.id.videoId, title: 'R&B', channel: 'Artist' }]);
  assert.equal(requests[0].searchParams.get('q'), 'R&B è #1');
  await search(key, 'r&b è #1', filters, signal);
  assert.equal(requests.length, 1);
  await search(key, 'R&B è #1', { order: 'viewCount', duration: 'short', musicOnly: true }, signal);
  assert.equal(requests[1].searchParams.get('order'), 'viewCount');
  assert.equal(requests[1].searchParams.get('videoDuration'), 'short');
  assert.equal(requests[1].searchParams.get('q'), 'R&B è #1 music');
  const start = Date.now();
  await search(key, 'R&B è #1', { ...filters, order: 'date' }, signal);
  const cutoff = Date.parse(requests[2].searchParams.get('publishedAfter')!) + 30 * 86400000;
  assert.ok(cutoff >= start && cutoff <= Date.now());
  assert.equal(requests[2].searchParams.get('order'), 'relevance');
});

test('invalid input, unset credentials and cancelled calls do not contact Google', async () => {
  let calls = 0;
  const search = createBrowserSearch(async () => { calls++; return Response.json({ items: [] }); });
  await assert.rejects(search('', 'artist', filters, signal), { status: 403 });
  await assert.rejects(search(key, 'a', filters, signal), { status: 400 });
  await assert.rejects(search(key, 'artist', filters, AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(calls, 0);
});

test('failures are classified without exposing details, retrying or caching', async () => {
  const responses = [
    Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 }),
    new Response('private', { status: 429 }),
    Response.json({ error: { details: [{ reason: 'API_KEY_INVALID' }] } }, { status: 400 }),
    new Response('private', { status: 403 }),
    new Response('private', { status: 503 }),
    Response.json({ invalid: true }),
    Response.json({ items: [] }),
  ];
  const search = createBrowserSearch(async () => responses.shift()!);
  for (const expected of ['quota', 'quota', 'configuration', 'configuration', 'unavailable', 'unavailable']) {
    await assert.rejects(search(key, 'artist', filters, signal), (error: Error) => {
      assert.equal(browserSearchFailure(error), expected);
      assert.ok(!error.message.includes('private'));
      return true;
    });
  }
  assert.deepEqual(await search(key, 'artist', filters, signal), []);
  assert.equal(responses.length, 0);
});

test('cache lives for 30 days and pending requests time out', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  let calls = 0;
  const search = createBrowserSearch(async (_, init) => {
    if (++calls <= 2) return Response.json({ items: [] });
    return new Promise<Response>((_, reject) => {
      init!.signal!.addEventListener('abort', () => reject(new Error('timeout')));
    });
  });
  await search(key, 'artist', filters, signal);
  t.mock.timers.tick(30 * 86400000 - 1);
  await search(key, 'artist', filters, signal);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  await search(key, 'artist', filters, signal);
  assert.equal(calls, 2);
  const pending = search(key, 'other artist', filters, signal);
  t.mock.timers.tick(15000);
  await assert.rejects(pending, /timeout/);
});

function testStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (id: string) => values.get(id) ?? null,
    setItem: (id: string, value: string) => { values.set(id, value); },
    removeItem: (id: string) => { values.delete(id); },
  };
}

test('50 valid results survive a new search form and a cache hit never extends the original TTL', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 10000 });
  const storage = testStorage();
  const items = Array.from({ length: 60 }, (_, i) => ({ ...video, id: { videoId: String(i).padStart(11, '0') } }));
  let calls = 0;
  const open = () => createBrowserSearch(async () => {
    calls++;
    return Response.json({ items: [null, items[0], ...items] });
  }, createSearchCache(storage));
  const results = await open()(key, '  Test  song  ', filters, signal);
  assert.equal(results.length, 50);
  assert.equal(results[49].videoId, items[49].id.videoId);
  assert.equal(calls, 1);
  assert.ok(!JSON.stringify([...storage.values]).includes(key));
  t.mock.timers.tick(30 * 86400000 - 1);
  assert.deepEqual(await open()(key, 'TEST song', filters, signal), results);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  const reopened = open();
  assert.equal(storage.values.size, 0);
  await reopened(key, 'test song', filters, signal);
  assert.equal(calls, 2);
});

test('server search uses the original expiration and isolates sources and filters on the same device', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 50000 });
  const storage = testStorage();
  const requests: string[] = [];
  const open = () => createBrowserSearch(async input => {
    requests.push(String(input));
    return input === '/api/youtube/search'
      ? Response.json({ results: [], expiresAt: Date.now() + 500 })
      : Response.json({ items: [video] });
  }, createSearchCache(storage));
  await open()(undefined, 'test', filters, signal);
  await open()(undefined, 'Test', filters, signal);
  assert.equal(requests.length, 1);
  assert.equal((await open()(key, 'test', filters, signal)).length, 1);
  await open()(key, 'test', { ...filters, musicOnly: true }, signal);
  assert.equal(requests.length, 3);
  t.mock.timers.tick(500);
  await open()(undefined, 'test', filters, signal);
  await open()(key, 'test', filters, signal);
  assert.equal(requests.length, 4);
  assert.equal(requests[3], '/api/youtube/search');
});

test('malformed entries are removed and denied storage falls back to memory', async () => {
  const storage = testStorage();
  const id = 'baronize:search:v2';
  storage.setItem(id, '{bad');
  createSearchCache(storage);
  assert.equal(storage.getItem(id), null);
  const entry = {
    key: JSON.stringify(['google', 'artist', 'relevance', 'any', false]), expiresAt: Date.now() + 50000,
    results: [{ videoId: '../invalid', title: 'wrong', channel: 'Artist' }],
  };
  storage.setItem(id, JSON.stringify([entry]));
  createSearchCache(storage);
  assert.equal(storage.getItem(id), null);
  storage.setItem = () => { throw Error('full'); };
  let calls = 0;
  const search = createBrowserSearch(async () => { calls++; return Response.json({ items: [video] }); }, createSearchCache(storage));
  await search(key, 'artist', filters, signal);
  await search(key, 'artist', filters, signal);
  assert.equal(calls, 1);
});
