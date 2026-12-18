import test from 'node:test';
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
test('the configured local budget blocks new provider calls but allows cache hits', async () => {
  let calls = 0;
  const provider = async () => { calls++; return payload; };
  const service = new YouTubeSearch(1, provider);
  await service.search('first'); await assert.rejects(service.search('second'), (error: unknown) => error instanceof SearchError && error.status === 429);
  await service.search('first'); assert.equal(calls, 1);
});
test('provider failures hide internal response details and allow retry', async () => {
  let calls = 0;
  const service = new YouTubeSearch(80, async () => { if (++calls === 1) throw Error('internal-detail'); return payload; });
  await assert.rejects(service.search('song'), (error: unknown) => error instanceof SearchError && error.status === 503 && !error.message.includes('internal-detail'));
  assert.equal((await service.search('song')).length, 1);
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
test('one search returns up to 20 unique videos after skipping invalid cards', async () => {
  const items = Array.from({ length: 25 }, (_, i) => ({
    id: { videoId: String(i).padStart(11, '0') }, snippet: payload.items[0].snippet,
  }));
  let calls = 0;
  const service = new YouTubeSearch(1, async () => {
    calls++;
    return { items: [null, items[0], ...items] };
  });
  const results = await service.search('music');
  assert.equal(results.length, 20);
  assert.equal(results[19].videoId, items[19].id.videoId);
  assert.equal(calls, 1);
});
