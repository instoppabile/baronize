import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { NextRequest } from 'next/server.js';
import { GET } from '../app/tizen-player/route.ts';
import { GET as legacy } from '../app/legacy/route.ts';
import nextConfig from '../next.config.mjs';
import { proxy } from '../proxy.ts';
import { browserSearchLabels, videoSearchUrl } from '../lib/youtube-search-common.ts';

const testing: typeof import('next/experimental/testing/server.js') =
  createRequire(import.meta.url)('next/experimental/testing/server.js');
const origin = 'https://baronize.pages.dev';

test('only the widget player permits local frames and retains the TV media policy', async () => {
  for (const path of ['/tizen-player', '/legacy', '/login', '/tizen-player/extra', '/tizen-player-copy']) {
    const url = origin + path + '?remote=tizen';
    const { headers } = await testing.unstable_getResponseFromNextConfig({
      url, nextConfig: { headers: nextConfig.headers }
    });
    const policy = proxy(new NextRequest(url)).headers.get('content-security-policy')!;
    if (path === '/tizen-player') {
      assert.equal(headers.get('x-frame-options'), null);
      assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.match(policy, /frame-ancestors file: chrome-extension:;/);
      assert.match(policy, /img-src [^;]*https:\/\/i\.ytimg\.com/);
      assert.match(policy, /frame-src https:\/\/www\.youtube-nocookie\.com/);
    } else {
      assert.equal(headers.get('x-frame-options'), 'DENY');
      assert.match(policy, /frame-ancestors 'none'/);
    }
  }
});

async function render(url: string) {
  const headers = proxy(new NextRequest(url)).headers;
  const nonce = headers.get('x-middleware-request-x-nonce');
  assert.ok(nonce);
  const request = new Request(url, { headers: { 'x-nonce': nonce } });
  return (new URL(url).pathname === '/legacy' ? legacy : GET)(request).text();
}

test('the language switch stays inside the widget and query parameters cannot enable it on /legacy', async () => {
  const html = await render(origin + '/tizen-player?remote=tizen&lang=it');
  assert.ok(html.includes('href="/tizen-player?remote=tizen&amp;lang=en"'));
  const ordinary = await render(origin + '/legacy?remote=tizen&lang=it');
  assert.ok(ordinary.includes('href="/legacy?remote=tizen&amp;lang=en"'));
  assert.doesNotMatch(ordinary, /baronize:ready/);
});

type Listeners = Record<string, (event: object) => void>;
type MockChild = { textContent: string; children: MockChild[] };
type SearchStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function startPlayer(html: string, parent: object, visible: () => boolean, XMLHttpRequest: new () => object, localStorage?: SearchStorage) {
  const script = html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/);
  assert.ok(script);

  const body = { id: 'body', className: '' };
  const videoSrc = html.match(/<iframe id="video"[^>]* src="([^"]+)"/)?.[1];
  const video = videoSrc ? { src: videoSrc.replaceAll('&amp;', '&') } : null;
  const nodes: Record<string, ReturnType<typeof element>> = {};
  function element(id: string) {
    return {
      id, className: '', hidden: true, offsetWidth: 100, value: '', parentNode: body,
      disabled: false, textContent: '', onsubmit: (_event: {preventDefault(): void}) => {},
      firstChild: null as MockChild | null,
      children: [] as MockChild[],
      appendChild(child: MockChild) {
        this.firstChild ??= child;
        this.children.push(child);
      },
      style: {}, setAttribute() {}, addEventListener() {}, insertBefore() {},
      querySelector(selector: string) { return selector === '.card' ? this.firstChild : null; },
      querySelectorAll() { return this.children; },
      focus() { if (visible()) document.activeElement = this; }
    };
  }
  const clock = { now: 1000 };
  let locks = 0;
  const document = {
    body, head: { appendChild() {} }, activeElement: body, addEventListener() {}, createElement: element,
    documentElement: { lang: 'it', classList: { add() {} }, requestPointerLock() { locks++; } },
    getElementById(id: string) { return id === 'video' ? video : (nodes[id] ??= element(id)); }
  };
  const player: Listeners = {};
  const sandbox = {
    document, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {}, Date: { now: () => clock.now },
    XMLHttpRequest, localStorage,
    window: {
      parent, XMLHttpRequest, innerWidth: 1920, requestAnimationFrame(fn: () => void) { fn(); },
      addEventListener(name: string, fn: Listeners[string]) { player[name] = fn; }
    }
  };
  runInNewContext(script[1], sandbox);
  nodes.search.children = [nodes.q, nodes.find ??= element('find')];
  function connectVideo(initialState = 1) {
    let state = initialState;
    let events!: { onReady(): void; onStateChange(e: { data: number }): void; onAutoplayBlocked(): void };
    const YT = { Player: class {
      constructor(_frame: unknown, options: { events: typeof events }) { events = options.events; }
      getPlayerState() { return state; }
      getDuration() { return 100; }
      getCurrentTime() { return 25; }
      getPlaylist() { return []; }
      getPlaylistIndex() { return -1; }
    } };
    Object.assign(sandbox, { YT });
    Object.assign(sandbox.window, { YT });
    (sandbox.window as typeof sandbox.window & { onYouTubeIframeAPIReady(): void }).onYouTubeIframeAPIReady();
    events.onReady();
    return {
      change(data: number) { state = data; events.onStateChange({ data }); },
      blocked() { events.onAutoplayBlocked(); }
    };
  }
  return { player, document, nodes, element, clock, sandbox, connectVideo, get locks() { return locks; } };
}

for (const path of ['/tizen-player', '/legacy']) {
  test(path + ' hides all controls until playback and restores the selected control after buffering', async () => {
    const html = await render(origin + path + '?lang=it&v=abc12345678');
    const { nodes, document, player, connectVideo } = startPlayer(html, { postMessage() {} },
      () => true, class { open() {} send() {} });
    const press = (keyCode: number) => {
      const event = { keyCode, repeat: false, preventDefault() {}, stopImmediatePropagation() {} };
      player.keydown(event);
      player.keyup(event);
    };
    function loading() {
      assert.equal(nodes.waiting.hidden, false);
      assert.equal(nodes.controls.hidden, true);
      assert.equal(document.activeElement.id, 'watch');
    }
    loading();
    const video = connectVideo(-1);
    video.change(-1);
    press(13);
    video.change(3);
    press(40);
    loading();
    video.change(1);
    assert.equal(nodes.waiting.hidden, true);
    assert.equal(nodes.controls.hidden, false);
    assert.equal(document.activeElement.id, 'pausePlay');
    press(39);
    assert.equal(document.activeElement.id, 'skipForward');
    video.change(3);
    video.change(3);
    loading();
    video.change(1);
    assert.equal(document.activeElement.id, 'skipForward');
    press(40);
    assert.equal(document.activeElement.id, 'seek');
    video.change(3);
    loading();
    video.change(2);
    assert.equal(document.activeElement.id, 'seek');
    video.change(3);
    press(39);
    video.change(1);
    assert.equal(document.activeElement.id, 'q');
    assert.equal(nodes.controls.hidden, true);
  });

  test(path + ' keeps Play accessible when autoplay is blocked', async () => {
    const html = await render(origin + path + '?lang=it&v=abc12345678');
    const { nodes, document, connectVideo } = startPlayer(html, { postMessage() {} },
      () => true, class { open() {} send() {} });
    connectVideo(-1).blocked();
    assert.equal(nodes.waiting.hidden, true);
    assert.equal(nodes.controls.hidden, false);
    assert.equal(document.activeElement.id, 'pausePlay');
  });

  test(path + ' accepts a video already cued when the iframe becomes ready', async () => {
    const html = await render(origin + path + '?lang=it&v=abc12345678');
    const { nodes, document, connectVideo } = startPlayer(html, { postMessage() {} },
      () => true, class { open() {} send() {} });
    connectVideo(5);
    assert.equal(nodes.waiting.hidden, true);
    assert.equal(nodes.controls.hidden, false);
    assert.equal(document.activeElement.id, 'pausePlay');
  });
}

test('only the widget announces readiness, even when the initial history request fails', async () => {
  for (const path of ['/tizen-player', '/legacy']) {
    const calls: string[] = [];
    const parent = { postMessage(message: string) { calls.push(message); } };
    const html = await render(origin + path + '?remote=tizen&lang=it');
    const { nodes, player } = startPlayer(html, parent, () => true, class {
      open() { calls.push('history'); throw Error('offline'); }
    });
    assert.equal(nodes.homeCommunity.textContent, 'Connessione non disponibile. Riprova.');
    if (path === '/legacy') {
      assert.deepEqual(calls, ['history']);
      assert.equal(player.message, undefined);
    } else {
      assert.deepEqual(calls, ['baronize:ready', 'history']);
      player.message({ source: parent, origin: 'file://', data: { type: 'keydown', code: 39 } });
      assert.equal(nodes.overlay.hidden, false);
    }
  }
});

test('Without results, Right returns to the video from Tizen search unless the keyboard is open', async () => {
  const html = await render(origin + '/tizen-player?lang=it&v=abc12345678');
  const parent = { postMessage() {} };
  const { player, document, nodes, clock, connectVideo } = startPlayer(html, parent, () => true,
    class { open() {} send() {} });
  connectVideo();
  const send = (type: string, code: number, repeat = false) =>
    player.message({ source: parent, origin: 'null', data: { type, code, repeat } });
  const press = (code: number) => { send('keydown', code); send('keyup', code); };
  assert.equal(document.activeElement.id, 'pausePlay');
  press(39);
  assert.equal(document.activeElement.id, 'skipForward');
  send('keydown', 39);
  assert.equal(document.activeElement.id, 'q');
  clock.now += 400;
  send('keydown', 39, true);
  send('keyup', 39);
  assert.equal(nodes.overlay.hidden, false);
  press(13);
  const letter = document.activeElement;
  press(39);
  assert.notEqual(document.activeElement, letter);
  assert.equal(nodes.keys.hidden, false);
  press(10009);
  assert.equal(document.activeElement.id, 'q');
  nodes.q.value = 'test artist';
  press(39);
  assert.equal(nodes.overlay.hidden, true);
  assert.equal(document.body.className, 'cinema');
  assert.equal(document.activeElement.id, 'pausePlay');
  assert.equal(nodes.q.value, 'test artist');

  press(39);
  press(39);
  nodes.results.textContent = 'Nessun risultato.';
  press(38);
  assert.equal(document.activeElement.id, 'closePanel');
  press(39);
  assert.equal(nodes.overlay.hidden, true);
  assert.equal(document.activeElement.id, 'pausePlay');
});

test('With results, only Right on the first Tizen result returns to the video', async () => {
  const html = await render(origin + '/tizen-player?lang=it&v=abc12345678');
  const parent = { postMessage() {} };
  const { player, document, nodes, element, connectVideo } = startPlayer(html, parent, () => true,
    class { open() {} send() {} });
  connectVideo();
  const press = (code: number) => {
    for (const type of ['keydown', 'keyup']) {
      player.message({ source: parent, origin: 'null', data: { type, code, repeat: false } });
    }
  };
  press(39);
  press(39);
  const cards = ['first', 'second', 'last'].map(element);
  const rail = Object.assign(nodes.results, {
    className: 'rail', clientWidth: 150, scrollLeft: 0, children: cards,
    firstElementChild: cards[0], lastElementChild: cards[2]
  });
  cards.forEach((card, i) => Object.assign(card, {
    parentNode: rail, offsetWidth: 100, offsetLeft: i * 100,
    previousElementSibling: cards[i - 1], nextElementSibling: cards[i + 1]
  }));
  assert.equal(document.activeElement.id, 'q');
  press(39);
  assert.equal(document.activeElement.id, 'find');
  press(39);
  assert.equal(nodes.overlay.hidden, false);
  press(37);
  press(40);
  assert.equal(document.activeElement.id, 'first');
  press(37);
  assert.equal(document.activeElement.id, 'last');
  assert.ok(rail.scrollLeft > 0);
  press(37);
  assert.equal(document.activeElement.id, 'second');
  press(39);
  assert.equal(document.activeElement.id, 'last');
  press(39);
  assert.equal(nodes.overlay.hidden, false);
  press(37);
  press(37);
  assert.equal(document.activeElement.id, 'first');
  press(39);
  assert.equal(nodes.overlay.hidden, true);
  assert.equal(document.activeElement.id, 'pausePlay');
});

test('Right still selects the search button in the legacy video panel and on Tizen without a video', async () => {
  for (const path of ['/legacy?lang=it&v=abc12345678', '/tizen-player?lang=it']) {
    const { player, document, nodes, connectVideo } = startPlayer(await render(origin + path),
      { postMessage() {} }, () => true, class { open() {} send() {} });
    if (path.startsWith('/legacy')) connectVideo();
    const right = () => {
      const event = { keyCode: 39, repeat: false, preventDefault() {}, stopImmediatePropagation() {} };
      player.keydown(event);
      player.keyup(event);
    };
    if (path.startsWith('/legacy')) right();
    right();
    assert.equal(document.activeElement.id, 'q');
    right();
    assert.equal(nodes.overlay.hidden, false);
    assert.equal(document.activeElement.id, 'find');
  }
});

const browserKey = 'AIza' + 'a'.repeat(35);
const storageKey = 'baronize:search:v2';
const thirtyDays = 30 * 24 * 60 * 60 * 1000;
const cachedVideo = { videoId: 'abc12345678', title: 'Echoes', channel: 'Artist' };
function searchStorage(limit?: number) {
  const data = new Map<string, string>();
  return {
    getItem(name: string) { return data.get(name) ?? null; },
    removeItem(name: string) { data.delete(name); },
    setItem(name: string, raw: string) {
      if (limit !== undefined && name === storageKey && JSON.parse(raw).length > limit) throw new DOMException('Full', 'QuotaExceededError');
      data.set(name, raw);
    },
  };
}
async function searchFixture(path: string, key?: string, lang = 'it', storage?: SearchStorage) {
  const previous = process.env.YOUTUBE_BROWSER_API_KEY;
  const requests: WebRequest[] = [];
  class WebRequest {
    method = '';
    url = '';
    headers: Record<string, string> = {};
    body: string | null = null;
    status = 200;
    timeout = 0;
    responseText = '';
    onload = () => {};
    onerror = () => {};
    ontimeout = () => {};
    open(method: string, url: string) { this.method = method; this.url = url; }
    setRequestHeader(name: string, value: string) { this.headers[name] = value; }
    send(body: string | null) { this.body = body; requests.push(this); }
  }
  try {
    if (key === undefined) delete process.env.YOUTUBE_BROWSER_API_KEY;
    else process.env.YOUTUBE_BROWSER_API_KEY = key;
    const html = await render(origin + path + '?remote=tizen&lang=' + lang);
    const player = startPlayer(html, { postMessage() {} }, () => true, WebRequest, storage);
    function submit(query: string) {
      player.nodes.q.value = query;
      player.nodes.search.onsubmit({ preventDefault() {} });
    }
    return { ...player, requests, WebRequest, html, submit };
  } finally {
    if (previous === undefined) delete process.env.YOUTUBE_BROWSER_API_KEY;
    else process.env.YOUTUBE_BROWSER_API_KEY = previous;
  }
}

for (const path of ['/tizen-player', '/legacy']) {
  test(path + ' uses the expected request context after the iframe loads', async () => {
    const { nodes, sandbox, requests, WebRequest, html } = await searchFixture(path);
    assert.ok(!html.includes(videoSearchUrl));
    assert.ok(!html.includes(browserSearchLabels.it.notice));
    class LocalRequest extends WebRequest {
      send(body: string | null) { super.send(body); this.onerror(); }
    }
    const home = requests[0];
    assert.equal(home.method, 'GET');
    assert.equal(home.url, '/api/youtube/recent?page=1');
    home.responseText = JSON.stringify({ items: [], pages: 1 });
    home.onload();

    // The simulator attaches to the iframe after its initial script ran.
    sandbox.XMLHttpRequest = sandbox.window.XMLHttpRequest = LocalRequest;
    nodes.q.value = 'test artist';
    nodes.search.onsubmit({ preventDefault() {} });
    assert.equal(requests.length, 2);
    const search = requests[1];
    assert.equal(search.method, 'POST');
    assert.equal(search.url, '/api/youtube/search');
    assert.equal(search.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(search.body!), { query: 'test artist', filters: {} });
    if (path === '/tizen-player') {
      assert.equal(search instanceof LocalRequest, false);
      search.responseText = JSON.stringify({ results: [{ videoId: 'abc12345678', title: 'Test song' }] });
      search.onload();
      assert.equal(nodes.results.children.length, 1);
      assert.equal(nodes.results.children[0].children[1].textContent, 'Test song');
    } else {
      // The regular browser must still resolve the current global constructor.
      assert.ok(search instanceof LocalRequest);
      assert.equal(nodes.results.textContent, 'Connessione non disponibile. Riprova.');
    }
    assert.equal(nodes.find.disabled, false);
  });

  test(path + ' queries YouTube directly, filters invalid videos and caches in RAM for 30 days without storage', async () => {
    const { nodes, requests, submit, clock, html } = await searchFixture(path, browserKey);
    assert.ok(html.includes('<small>' + browserSearchLabels.it.notice + '</small>'));
    assert.deepEqual(requests[0].headers, {});
    submit('  Rock  & Soul ');
    submit('ignored');
    assert.equal(requests.length, 2);
    const search = requests[1];
    assert.equal(search.method, 'GET');
    assert.equal(search.url, videoSearchUrl + '&q=Rock%20%26%20Soul');
    assert.equal(search.body, null);
    assert.deepEqual(search.headers, { 'X-Goog-Api-Key': browserKey });
    assert.ok(search.timeout > 0);
    nodes.q.value = 'Rock  & Soul';
    const video = { id: { videoId: '-bc12345678' }, snippet: { title: 'R&amp;B &#39;26', channelTitle: 'Artist' } };
    search.responseText = JSON.stringify({ items: [null, { ...video, id: { videoId: 'invalid' } }, video, video] });
    search.onload();
    assert.equal(nodes.find.disabled, false);
    assert.equal(nodes.results.children.length, 1);
    assert.equal(nodes.results.children[0].children[1].textContent, "R&B '26");
    clock.now += thirtyDays - 1;
    submit('rock & soul');
    assert.equal(requests.length, 2);
    assert.equal(nodes.find.disabled, false);
    clock.now++;
    submit('rock & soul');
    assert.equal(requests.length, 3);
  });

  test(path + ' persists only 50 results and reuses them after reopening without extending the 30-day expiry', async () => {
    const storage = searchStorage();
    const first = await searchFixture(path, browserKey, 'it', storage);
    first.submit(' Test   ARTIST ');
    const search = first.requests[1];
    assert.equal(new URL(search.url).searchParams.get('maxResults'), '50');
    const items = Array.from({ length: 51 }, (_, n) => ({
      id: { videoId: String(n).padStart(11, '0') }, snippet: { title: 'Song ' + n, channelTitle: 'Artist' },
    }));
    search.responseText = JSON.stringify({ items });
    search.onload();
    assert.equal(first.nodes.results.children.length, 50);
    const raw = storage.getItem(storageKey)!;
    assert.ok(!raw.includes(browserKey));
    const [entry] = JSON.parse(raw);
    assert.equal(entry.key, JSON.stringify(['google', 'test artist', 'relevance', 'any', false]));
    assert.equal(entry.results.length, 50);
    assert.equal(entry.expiresAt, first.clock.now + thirtyDays);
    const reopened = await searchFixture(path, browserKey, 'en', storage);
    reopened.clock.now = entry.expiresAt - 1;
    reopened.submit('test artist');
    assert.equal(reopened.requests.length, 1);
    assert.equal(reopened.nodes.results.children.length, 50);
    assert.equal(storage.getItem(storageKey), raw);
    reopened.clock.now++;
    reopened.submit('test artist');
    assert.equal(reopened.requests.length, 2);
    assert.equal(storage.getItem(storageKey), null);
  });

  test(path + ' respects expiry from the server and isolates server results from Google searches', async () => {
    const storage = searchStorage();
    const server = await searchFixture(path, undefined, 'it', storage);
    server.submit('Echoes');
    const expiresAt = server.clock.now + 12345;
    server.requests[1].responseText = JSON.stringify({ results: [cachedVideo], expiresAt });
    server.requests[1].onload();
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)!), [{
      key: JSON.stringify(['server', 'echoes', 'relevance', 'any', false]), expiresAt, results: [cachedVideo],
    }]);
    const direct = await searchFixture(path, browserKey, 'it', storage);
    direct.submit('Echoes');
    assert.equal(direct.requests[1].url, videoSearchUrl + '&q=Echoes');
    const reopened = await searchFixture(path, undefined, 'it', storage);
    reopened.clock.now = expiresAt - 1;
    reopened.submit('ECHOES');
    assert.equal(reopened.requests.length, 1);
    assert.equal(reopened.nodes.results.children[0].children[1].textContent, 'Echoes');
    reopened.clock.now++;
    reopened.submit('Echoes');
    assert.equal(reopened.requests[1].url, '/api/youtube/search');
    reopened.requests[1].responseText = JSON.stringify({ results: [cachedVideo] });
    reopened.requests[1].onload();
    assert.equal(storage.getItem(storageKey), null);
  });

  test(path + ' never resubmits a failed browser search to Baronize', async () => {
    const { nodes, requests, submit } = await searchFixture(path, browserKey, 'en');
    const labels = browserSearchLabels.en;
    for (const [status, response, expected] of [
      [429, '', labels.quota],
      [403, '{"error":{"errors":[{"reason":"quotaExceeded"}]}}', labels.quota],
      [403, '{"error":{"message":"private"}}', labels.configuration],
      [400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', labels.configuration],
      [200, 'not json', labels.unavailable],
      [503, '{}', labels.unavailable],
      [0, 'timeout', labels.unavailable],
      [0, 'network', labels.unavailable],
    ] as const) {
      const count = requests.length;
      submit('test artist');
      const search = requests[count];
      assert.equal(search.url, videoSearchUrl + '&q=test%20artist');
      search.status = status;
      search.responseText = response;
      if (response === 'timeout') search.ontimeout();
      else if (response === 'network') search.onerror();
      else search.onload();
      assert.equal(nodes.results.textContent, expected);
      assert.equal(nodes.find.disabled, false);
      assert.equal(requests.length, count + 1);
    }
  });

  test(path + ' rejects invalid browser configuration without disclosing it or sending a query', async () => {
    const key = 'invalid</script><script>unexpected()</script>';
    const storage = searchStorage();
    const live = ['server', 'google'].map(mode => ({
      key: JSON.stringify([mode, 'test artist', 'relevance', 'any', false]), expiresAt: 12345, results: [cachedVideo],
    }));
    storage.setItem(storageKey, JSON.stringify([...live, { ...live[0], expiresAt: 1000 }]));
    const { nodes, requests, submit, html } = await searchFixture(path, key, 'it', storage);
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)!), live);
    assert.ok(!html.includes(key));
    assert.ok(!html.includes(browserSearchLabels.it.notice));
    submit('test artist');
    assert.equal(nodes.results.textContent, browserSearchLabels.it.configuration);
    assert.equal(nodes.find.disabled, false);
    assert.equal(requests.length, 1);
  });
}

test('TV parses search storage only when another client changes it and still checks expiry on every hit', async () => {
  const storage = searchStorage();
  const tv = await searchFixture('/legacy', undefined, 'it', storage);
  tv.submit('echoes');
  tv.requests[1].responseText = JSON.stringify({ results: [cachedVideo], expiresAt: 12345 });
  tv.requests[1].onload();
  let parses = 0;
  Object.assign(tv.sandbox, { JSON: {
    stringify: JSON.stringify,
    parse(raw: string) { parses++; return JSON.parse(raw); },
  } });
  tv.submit('echoes');
  assert.equal(parses, 0);
  assert.equal(tv.requests.length, 2);
  const [entry] = JSON.parse(storage.getItem(storageKey)!);
  storage.setItem(storageKey, JSON.stringify([{ ...entry, expiresAt: 2000 }]));
  tv.submit('echoes');
  assert.ok(parses > 0);
  const count = parses;
  tv.clock.now = 2000;
  tv.submit('echoes');
  assert.equal(parses, count);
  assert.equal(tv.requests.length, 3);
  assert.equal(storage.getItem(storageKey), null);
});

test('TV cleans corrupted, invalid and expired search cache entries on startup without clearing web filters', async () => {
  const storage = searchStorage();
  storage.setItem(storageKey, 'broken');
  await searchFixture('/legacy', browserKey, 'it', storage);
  assert.equal(storage.getItem(storageKey), null);
  const valid = { key: JSON.stringify(['google', 'echoes', 'date', 'medium', true]), results: [cachedVideo], expiresAt: 2345 };
  storage.setItem(storageKey, JSON.stringify([
    null, valid, { ...valid, expiresAt: 1000 }, { ...valid, expiresAt: thirtyDays + 1001 },
    { ...valid, results: [{ ...cachedVideo, videoId: 'bad' }] }, { ...valid, results: [{ ...cachedVideo, channel: 1 }] },
    { ...valid, results: [{ ...cachedVideo, title: null }] }, { ...valid, results: Array(51).fill(cachedVideo) },
  ]));
  const tv = await searchFixture('/legacy', browserKey, 'it', storage);
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)!), [valid]);
  tv.submit('echoes');
  assert.equal(tv.requests.length, 2);
});

test('TV evicts oldest searches first when storage capacity is lower than the record limit', async () => {
  const storage = searchStorage(1);
  const tv = await searchFixture('/legacy', browserKey, 'it', storage);
  for (const query of ['first', 'second']) {
    tv.submit(query);
    const request = tv.requests.at(-1)!;
    request.responseText = '{"items":[]}';
    request.onload();
  }
  const entries = JSON.parse(storage.getItem(storageKey)!);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].key, JSON.stringify(['google', 'second', 'relevance', 'any', false]));
});

test('TV keeps the newest hundred entries and falls back to memory when no entry fits', async () => {
  const storage = searchStorage();
  const entries = Array.from({ length: 101 }, (_, n) => ({
    key: JSON.stringify(['server', 'song ' + n, 'relevance', 'any', false]), expiresAt: 12345, results: [cachedVideo],
  }));
  storage.setItem(storageKey, JSON.stringify(entries));
  await searchFixture('/legacy', undefined, 'it', storage);
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)!), entries.slice(1));
  const full = searchStorage(0);
  const tv = await searchFixture('/legacy', undefined, 'it', full);
  tv.submit('echoes');
  tv.requests[1].responseText = JSON.stringify({ results: [cachedVideo], expiresAt: 12345 });
  tv.requests[1].onload();
  tv.submit('echoes');
  assert.equal(tv.requests.length, 2);
  assert.equal(full.getItem(storageKey), null);
});

test('the widget opens the player, keeps focus stable and forwards the remote keys', async () => {
  const widget: Listeners = {};
  const registered: string[] = [];
  let exited = false, pending = false;
  const parent = {
    postMessage(data: string) {
      widget.message({ source: app.contentWindow, origin, data });
    }
  };
  const app = {
    src: '', style: { visibility: '' },
    contentWindow: {
      postMessage(data: object, target: string) {
        assert.equal(target, origin);
        player.message({ source: parent, origin: 'null', data });
      }
    }
  };
  runInNewContext(readFileSync(new URL('../deploy/tizen/remote.js', import.meta.url), 'utf8'), {
    document: { getElementById: (id: string) => id === 'app' ? app : {} },
    window: {
      addEventListener(name: string, fn: Listeners[string]) { widget[name] = fn; },
      tizen: {
        tvinputdevice: { registerKey(name: string) { registered.push(name); } },
        application: { getCurrentApplication: () => ({ exit() { exited = true; } }) }
      }
    },
    setTimeout() { pending = true; return 1; },
    clearTimeout() { pending = false; }
  });
  assert.ok(registered.includes('Exit'));
  assert.equal(new URL(app.src).pathname, '/tizen-player');
  assert.equal(app.style.visibility, 'hidden');
  assert.ok(pending);
  const html = await render(app.src);
  const session = startPlayer(html, parent, () => app.style.visibility === 'visible',
    class { open() {} send() {} });
  const { player, document, nodes, element, clock } = session;
  assert.equal(app.style.visibility, 'visible');
  assert.equal(pending, false);
  assert.equal(document.activeElement.id, 'q');
  const right = { type: 'keydown', code: 39, repeat: false };
  player.message({ source: {}, origin: 'null', data: right });
  player.message({ source: parent, origin: 'https://other.example', data: right });
  player.message({ source: parent, origin: 'null', data: { ...right, type: 'click' } });
  assert.equal(nodes.overlay.hidden, true);

  const mouse = { button: 0, isTrusted: true, preventDefault() {}, stopImmediatePropagation() {} };
  for (const clientX of [100, 103, 1919, 1919, 0]) {
    clock.now += 300;
    player.mousemove({ ...mouse, clientX, clientY: 100 });
    assert.equal(nodes.overlay.hidden, true);
    assert.equal(nodes.menu.hidden, true);
    assert.equal(document.activeElement.id, 'q');
  }
  let confirmations = 0;
  const selected = Object.assign(element('selected'), { click() { confirmations++; } });
  selected.focus();
  for (const duration of [50, 1200]) {
    const event = { ...mouse, target: nodes.q };
    player.mousedown(event);
    clock.now += duration;
    player.mouseup(event);
    player.click(event);
    assert.equal(document.activeElement.id, 'selected');
  }
  assert.equal(confirmations, 2);
  assert.equal(session.locks, 0);
  assert.equal(exited, false);

  // Some TVs still have focus on the widget when the first key arrives.
  document.activeElement = document.body;
  const press = (keyCode: number) => {
    for (const type of ['keydown', 'keyup']) widget[type]({ type, keyCode, preventDefault() {} });
  };
  for (const back of [10182, 10009, 27]) {
    press(39);
    assert.equal(nodes.overlay.hidden, false);
    press(back);
    assert.equal(nodes.overlay.hidden, true);
    assert.equal(exited, false);
    // The iframe can also receive native keys directly after it gains focus.
    press(39);
    assert.equal(nodes.overlay.hidden, false);
    player.keydown({ keyCode: back, preventDefault() {}, stopImmediatePropagation() {} });
    assert.equal(nodes.overlay.hidden, true);
    assert.equal(exited, false);
  }
  press(10009);
  assert.equal(exited, true);
});
