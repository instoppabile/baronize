import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { youtubeOptions } from '../lib/youtubejs-provider.ts';
import { SearchError, searchFilters, searchResults, YouTubeSearch } from '../lib/youtube-search.ts';
const payload = { items: [{ id: { videoId: 'DlhWPVJNAOo' }, snippet: { title: 'Song &amp; artist', channelTitle: 'Artist' } }] };
test('search returns only valid, deduplicated video metadata and decodes titles as plain text', () => {
  const results = searchResults({ items: [...payload.items, ...payload.items, { id: { videoId: '<invalid>' }, snippet: { title: 'Invalid', channelTitle: 'x' } }] });
  assert.deepEqual(results, [{ videoId: 'DlhWPVJNAOo', title: 'Song & artist', channel: 'Artist' }]);
  assert.throws(() => searchResults({ error: 'secret-provider-detail' }), SearchError);
});
test('invalid searches never contact the provider', async () => {
  let calls = 0;
  const provider = async () => { calls++; return payload; };
  const service = new YouTubeSearch(80, provider);
  for (const q of ['', 'a', 'x'.repeat(121), 'bad\u0000query']) await assert.rejects(service.search(q));
  assert.equal(calls, 0);
});
test('search works without a Google key and normalizes the query', async () => {
  const service = new YouTubeSearch(80, async (query) => { assert.equal(query, 'My song'); return payload; });
  assert.equal((await service.search('  My   song  '))[0].videoId, 'DlhWPVJNAOo');
});
test('identical searches share an in-flight call and subsequent reads use RAM cache', async () => {
  let calls = 0;
  const provider = async () => { calls++; await new Promise(resolve => setTimeout(resolve, 5)); return payload; };
  const service = new YouTubeSearch(80, provider);
  const [a, b] = await Promise.all([service.search('Song'), service.search('song')]);
  assert.equal(calls, 1); assert.equal(a, b); await service.search(' SONG '); assert.equal(calls, 1);
});
test('each search provider initializes one private client even for simultaneous queries', async t => {
  const { Innertube } = await import('youtubei.js');
  let created = 0;
  const calls: number[] = [];
  t.mock.method(Innertube, 'create', async () => {
    const id = ++created;
    return { async search() { calls.push(id); return { videos: [] }; } };
  });
  const first = new YouTubeSearch(), second = new YouTubeSearch();
  assert.equal(created, 0);
  await Promise.all([first.search('one'), first.search('two')]);
  await second.search('three');
  await first.search('four');
  assert.equal(created, 2);
  assert.deepEqual(calls, [1, 1, 2, 1]);
});
test('the configured local budget blocks new provider calls but allows cache hits', async () => {
  let calls = 0;
  const provider = async () => { calls++; return payload; };
  const service = new YouTubeSearch(1, provider);
  await service.search('first'); await assert.rejects(service.search('second'), (error: unknown) => error instanceof SearchError && error.status === 429);
  await service.search('first'); assert.equal(calls, 1);
});
function captureDiagnostics(t: TestContext) {
  const previous = process.env.YOUTUBE_SEARCH_DIAGNOSTICS;
  process.env.YOUTUBE_SEARCH_DIAGNOSTICS = '1';
  t.after(() => {
    if (previous === undefined) delete process.env.YOUTUBE_SEARCH_DIAGNOSTICS;
    else process.env.YOUTUBE_SEARCH_DIAGNOSTICS = previous;
  });
  const warnings: unknown[][] = [];
  t.mock.method(console, 'warn', (...args: unknown[]) => { warnings.push(args); });
  return warnings;
}

test('provider failures hide internal response details and allow retry', async t => {
  const warnings = captureDiagnostics(t);
  let calls = 0;
  const service = new YouTubeSearch(80, async () => { if (++calls === 1) throw Error('internal-detail'); return payload; });
  await assert.rejects(service.search('song'), (error: unknown) => error instanceof SearchError && error.status === 503 && !error.message.includes('internal-detail'));
  assert.equal((await service.search('song')).length, 1);
  assert.deepEqual(warnings, [[{ event: 'youtube_search_failed', stage: 'provider', reason: 'unknown', upstream: {} }]]);
});

test('invalid payloads still return 502 and diagnostics can be disabled', async t => {
  const warnings = captureDiagnostics(t);
  const service = new YouTubeSearch(80, async () => ({ error: 'private-response' }));
  await assert.rejects(service.search('private-query'), { status: 502 });
  assert.deepEqual(warnings, [[{ event: 'youtube_search_failed', stage: 'results', reason: 'invalid_payload', upstream: {} }]]);
  process.env.YOUTUBE_SEARCH_DIAGNOSTICS = '0';
  await assert.rejects(service.search('private-query'), { status: 502 });
  assert.equal(warnings.length, 1);
});

test('YouTube.js failures separate session, HTTP, parsing and timeout without logging sensitive data', async t => {
  const warnings = captureDiagnostics(t);
  const { Innertube } = await import('youtubei.js');
  t.mock.method(Innertube, 'create', async () => { throw new TypeError('private-session'); }, { times: 1 });
  // Use the real YouTube.js client after the first failed initialization, entirely offline.
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname === '/sw.js_data') return new Response('private-session', { status: 403 });
    if (url.pathname === '/youtubei/v1/config') return Response.json({});
    const { query } = JSON.parse(String(init?.body));
    if (query === 'private-timeout') throw new DOMException('private-detail', 'TimeoutError');
    if (query === 'private-html') return new Response('private-html', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (query === 'private-json') return new Response('private-json', { headers: { 'Content-Type': 'application/json' } });
    return Response.json({ error: 'private-body' }, { status: 429, headers: { 'Set-Cookie': 'private-cookie' } });
  });
  const service = new YouTubeSearch();
  const unavailable = { status: 503, message: 'Ricerca YouTube temporaneamente non disponibile. Riprova tra poco o usa un link.' };
  await assert.rejects(service.search('private-session'), unavailable);
  await assert.rejects(service.search('private-query'), unavailable);
  await Promise.all(['private-timeout', 'private-html'].map(query => assert.rejects(service.search(query), unavailable)));
  await assert.rejects(service.search('private-json'), unavailable);
  assert.equal(warnings.length, 5);
  assert.doesNotMatch(JSON.stringify(warnings), /private-|youtube\.com|prettyPrint|Set-Cookie/);
  const events = warnings.map(([entry]) => entry as {
    stage: string; reason: string; upstream: Record<string, { status?: number; failure?: string; elapsedMs: number }>;
  });
  assert.equal(events[0].stage, 'session');
  assert.equal(events[1].stage, 'search');
  assert.equal(events[1].reason, 'http');
  assert.equal(events[1].upstream.session.status, 403);
  assert.equal(events[1].upstream.config.status, 200);
  assert.equal(events[1].upstream.search.status, 429);
  assert.ok(events[1].upstream.search.elapsedMs >= 0);
  const timeout = events.find(event => event.reason === 'timeout');
  assert.equal(timeout?.upstream.search.failure, 'timeout');
  assert.equal(timeout?.upstream.search.status, undefined);
  const html = events.find(event => event.reason === 'unexpected_html');
  assert.equal(html?.upstream.search.status, 200);
  assert.equal(html?.upstream.session, undefined);
  assert.equal(events[4].reason, 'invalid_json');
});
test('advanced filters reject malformed values before any provider request', async () => {
  let calls = 0;
  const provider = async () => { calls++; return payload; };
  const service = new YouTubeSearch(80, provider);
  for (const filters of [null, [], { order: 'unsupported' }, { order: ['date'] }, { duration: 'forever' }, { musicOnly: 'true' }]) await assert.rejects(service.search('Song', filters), SearchError);
  assert.equal(calls, 0);
  assert.deepEqual(searchFilters(), { order: 'relevance', duration: 'any', musicOnly: false });
});
test('filters reach the provider and have separate cache entries', async () => {
  const requested: unknown[] = [];
  const service = new YouTubeSearch(80, async (_query, filters) => { requested.push(filters); return payload; });
  await service.search('Song', { order: 'date', duration: 'medium', musicOnly: true });
  assert.deepEqual(requested[0], { order: 'date', duration: 'medium', musicOnly: true });
  await service.search('Song'); assert.equal(requested.length, 2);
  await service.search('SONG', { order: 'date', duration: 'medium', musicOnly: true }); assert.equal(requested.length, 2);
});
test('YouTube.js receives its current filter names and values', () => {
  assert.deepEqual(youtubeOptions(searchFilters()), { type: 'video', prioritize: 'relevance', duration: 'all' });
  assert.deepEqual(youtubeOptions({ order: 'viewCount', duration: 'short', musicOnly: false }), { type: 'video', prioritize: 'popularity', duration: 'under_three_mins' });
  assert.deepEqual(youtubeOptions({ order: 'date', duration: 'medium', musicOnly: false }), { type: 'video', prioritize: 'relevance', duration: 'three_to_twenty_mins', upload_date: 'month' });
});
test('one search returns up to 50 unique videos after skipping invalid cards', async () => {
  const items = Array.from({ length: 55 }, (_, i) => ({
    id: { videoId: String(i).padStart(11, '0') }, snippet: payload.items[0].snippet,
  }));
  let calls = 0;
  const service = new YouTubeSearch(1, async () => {
    calls++;
    return { items: [null, items[0], ...items] };
  });
  const results = await service.search('music');
  assert.equal(results.length, 50);
  assert.equal(results[49].videoId, items[49].id.videoId);
  assert.equal(calls, 1);
});

test('concurrent and cached searches share the original expiry until exactly 30 days', async t => {
  const now = Date.UTC(2026, 11, 1);
  const ttl = 30 * 86400000;
  t.mock.timers.enable({ apis: ['Date'], now });
  let calls = 0;
  const service = new YouTubeSearch(1, async () => { calls++; return payload; });
  const [first, concurrent] = await Promise.all([
    service.searchWithExpiry('My song'), service.searchWithExpiry('  MY   SONG '),
  ]);
  assert.equal(first, concurrent);
  assert.deepEqual(first, { results: searchResults(payload), expiresAt: now + ttl });
  t.mock.timers.tick(ttl - 1);
  assert.equal(await service.search('my song'), first.results);
  assert.equal((await service.searchWithExpiry('my song')).expiresAt, first.expiresAt);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  assert.equal((await service.searchWithExpiry('my song')).expiresAt, now + 2 * ttl);
  assert.equal(calls, 2);
});
