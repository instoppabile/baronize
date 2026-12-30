import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { youtubeSource } from '../lib/youtube.ts';
import { EmbedHistory } from '../lib/youtube-history.ts';

// Exercise the page's event handlers without starting YouTube or a browser.
function compile(fileName: string) {
  return ts.transpileModule(
    readFileSync(new URL('../components/' + fileName, import.meta.url), 'utf8'),
    { fileName, compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
    } },
  ).outputText;
}
const outputText = compile('Experience.tsx');
const language = { useLanguage: () => ({locale: 'it', t: (it: string) => it}) };

function page(screen: object = {}, fetchRecent: (url: string, init: RequestInit) => Promise<Response> = async () => Response.json({link: null})) {
  const state: unknown[] = [];
  let index = 0;
  const hooks = {
    useState(initial: unknown) {
      const slot = index++;
      if (!(slot in state)) state[slot] = typeof initial === 'function' ? initial() : initial;
      return [state[slot], (value: unknown) => { state[slot] = typeof value === 'function' ? value(state[slot]) : value; }];
    },
    useRef(current: unknown) { return state[index++] ??= {current}; },
    useEffect() {},
  };
  type Props = {
    className?: string; children?: unknown; hidden?: boolean; open?: boolean; status?: string;
    ref?: {current: object}; source?: {videoId: string}; link?: string; 'data-screen'?: string; 'aria-pressed'?: boolean;
    trying: boolean; onTry(): Promise<void>; onChange(value: string): void;
    playing: boolean; onPlaybackChange(value: boolean): void;
    onSubmit(event: {preventDefault(): void}): void;
    onClick(): void; onSelect(link: string, remember: boolean): void;
    fullscreen(): void | Promise<void>; switchView(video: boolean): void; onCinema(): void;
  };
  const elements = new Map<string, Props>();
  function jsx(type: string, props: Props) {
    if (type === 'main' && props.ref) props.ref.current = screen;
    const name = type === 'button' && typeof props.children === 'string'
      ? props.children : props.className || type;
    // A nested MobileAction is represented by a string in this VM, just like plain button text.
    if (type === 'button' && props.className) elements.set(props.className, props);
    elements.set(name, props);
    return name;
  }
  const modules: Record<string, unknown> = {
    react: hooks, 'react/jsx-runtime': { jsx, jsxs: jsx },
    './LocaleProvider': language,
    './YouTubeRadioPlayer': { __esModule: true, default: './YouTubeRadioPlayer', RadioToolbar: 'empty-toolbar' },
    '../lib/audio-capture.ts': {
      isFirefox: () => false,
      AudioCapture: class {
        status: (value: string) => void;
        connected = false;
        constructor(options: {status: (value: string) => void}) { this.status = options.status; }
        async connect() { this.connected = true; this.status('running'); }
      },
    },
    '../lib/youtube.ts': { youtubeSource }, '../lib/youtube-history.ts': { EmbedHistory },
  };
  const exports = {default: (_props: object) => {}};
  runInNewContext(outputText, {
    exports, require: (id: string) => modules[id] ?? {default: id},
    fetch: fetchRecent, URLSearchParams, AbortController, setTimeout, clearTimeout,
    document: {fullscreenElement: null},
    window: {isSecureContext: true}, navigator: {mediaDevices: {getDisplayMedia() {}}},
  });
  return () => {
    index = 0;
    elements.clear();
    exports.default({});
    return Object.fromEntries(elements);
  };
}

test('the same toolbar renders before selection, for a Mix and after a fallback', () => {
  const require = createRequire(import.meta.url);
  const actions = {};
  runInNewContext(compile('MobileAction.tsx'), { exports: actions, require });
  const modules: Record<string, unknown> = {
    './LocaleProvider': language, './MobileAction': actions, './RadioPlaylist': {},
    '../lib/youtube.ts': {}, '../lib/youtube-player.ts': {},
  };
  const radio = {} as typeof import('../components/YouTubeRadioPlayer');
  runInNewContext(compile('YouTubeRadioPlayer.tsx'), {
    exports: radio, require: (id: string) => modules[id] ?? require(id),
  });
  const render = (props: ComponentProps<typeof radio.RadioToolbar>) =>
    renderToStaticMarkup(createElement(radio.RadioToolbar, props));
  const empty = render({});
  assert.equal(empty.match(/<button\b/g)?.length, 4);
  assert.equal(empty.match(/<button[^>]* disabled/g)?.length, 4);
  assert.doesNotMatch(empty, /<iframe/);
  const active = render({ position: {current: 3, total: 25}, message: 'Prossimo brano automatico',
    onPrevious() {}, onNext() {}, onToggleMix() {}, onCinema() {} });
  assert.doesNotMatch(active, / disabled/);
  assert.match(active, /Precedente.*Successivo.*Mix <strong>3<\/strong><span>\/<\/span>25.*Solo questo video.*Cinema/);
  assert.match(active, /role="status">Mix 3 \/ 25\. Prossimo brano automatico/);
  const queue = render({ position: {current: 1, total: 50}, onPlaylist() {} });
  assert.match(queue, /aria-haspopup="dialog"[^>]*title="Scaletta"/);
  assert.doesNotMatch(empty, /radio-list-toggle/);
  const single = render({ single: true, onToggleMix() {}, onCinema() {}, notice: 'Premi Play' });
  assert.equal(single.match(/<button[^>]* disabled/g)?.length, 2);
  assert.match(single, /Riprova Mix/);
  assert.match(single, /<details[^>]* open[^>]*>.*Premi Play/);
});

test('the first screen offers the community trial below the player and the demo for an empty archive', async () => {
  const render = page();
  const start = render();
  assert.deepEqual(Array.from(start['listening-screen'].children as string[]), ['header', 'listening-section']);
  const controls = Array.from(start['listening-section'].children as string[]).filter(Boolean);
  assert.deepEqual(controls, ['./YouTubeSearch', 'visualizer-box youtube-panel', './YouTubeInput']);
  assert.equal(start['./YouTubeInput'].link, '');
  assert.ok(start['empty-toolbar']);
  assert.ok(start['sound-mark']);
  await start['./YouTubeInput'].onTry();
  assert.equal(render()['empty-toolbar'], undefined);
  assert.equal(render()['./YouTubeRadioPlayer'].source?.videoId, 'DlhWPVJNAOo');
});

test('trial requests exclude the current playlist, preserve typed URLs and never repost selections', async () => {
  const requests: string[] = [];
  const render = page({}, async (url, init) => {
    requests.push(url);
    assert.equal(init.method ?? 'GET', 'GET');
    return Response.json({link: 'https://youtu.be/M7lc1UVf-VE?list=PLcommunity'});
  });
  render()['./YouTubeSearch'].onSelect('https://youtu.be/DlhWPVJNAOo?list=PLcurrent', false);
  const typed = 'https://youtu.be/abc12345678';
  render()['./YouTubeInput'].onChange(typed);
  const pending = render()['./YouTubeInput'].onTry();
  assert.equal(render()['./YouTubeInput'].trying, true);
  await render()['./YouTubeInput'].onTry();
  await pending;
  assert.deepEqual(requests, ['/api/youtube/recent?random=playlist&exclude=PLcurrent']);
  const result = render();
  assert.equal(result['./YouTubeInput'].trying, false);
  assert.equal(result['./YouTubeInput'].link, typed);
  assert.equal(result['./YouTubeRadioPlayer'].source?.videoId, 'M7lc1UVf-VE');
});

test('manual playback wins over a late community response', async () => {
  const render = page({}, async () => Response.json({link: 'https://youtu.be/M7lc1UVf-VE'}));
  const pending = render()['./YouTubeInput'].onTry();
  render()['./YouTubeSearch'].onSelect('https://youtu.be/abc12345678', false);
  await pending;
  assert.equal(render()['./YouTubeRadioPlayer'].source?.videoId, 'abc12345678');
  assert.equal(render()['./YouTubeInput'].trying, false);
});

test('a failed community request still starts the demo', async () => {
  const render = page({}, async () => { throw new Error('Offline'); });
  await render()['./YouTubeInput'].onTry();
  assert.equal(render()['./YouTubeRadioPlayer'].source?.videoId, 'DlhWPVJNAOo');
});

test('switching inline views keeps the same YouTube source and hides the unused view', () => {
  const render = page();
  const start = render();
  assert.ok(start['video-empty']);
  assert.ok(start['visualizer-connect mobile-action']);
  assert.equal(start.Video['aria-pressed'], true);
  start['./YouTubeSearch'].onSelect('https://youtu.be/DlhWPVJNAOo', false);
  const video = render();
  const source = video['./YouTubeRadioPlayer'].source;
  assert.ok(source);
  assert.ok(video['./YouTubeInput'].link?.includes(source.videoId));
  assert.equal(video['visualizer-body'].hidden, true);
  video.Visuals.onClick();
  const visuals = render();
  assert.equal(visuals.main['data-screen'], undefined);
  assert.equal(visuals['./Visualizer'].open, true);
  assert.equal(visuals['visualizer-body'].hidden, false);
  assert.equal(visuals['./YouTubeRadioPlayer'].source, source);
  visuals.Video.onClick();
  assert.equal(render()['./Visualizer'].open, false);
});

test('opening Visuals and selecting a source do not imitate a playback event', () => {
  const render = page();
  render().Visuals.onClick();
  assert.equal(render()['./Visualizer'].playing, false);
  render()['./YouTubeSearch'].onSelect('https://youtu.be/DlhWPVJNAOo', false);
  assert.equal(render()['./Visualizer'].playing, false);
  render()['./YouTubeRadioPlayer'].onPlaybackChange(true);
  assert.equal(render()['./Visualizer'].playing, true);
  render()['./YouTubeRadioPlayer'].onPlaybackChange(false);
  assert.equal(render()['./Visualizer'].playing, false);
});

test('connecting tab audio leaves the video selected', async () => {
  const render = page();
  render()['visualizer-connect mobile-action'].onClick();
  await Promise.resolve();
  const connected = render();
  assert.equal(connected['./Visualizer'].status, 'running');
  assert.equal(connected.Video['aria-pressed'], true);
  assert.equal(connected['visualizer-body'].hidden, true);
  assert.equal(connected.error, undefined);
});

test('without native fullscreen, cinema keeps the switch and exit preserves the selected view', () => {
  const render = page();
  render()['./YouTubeSearch'].onSelect('https://youtu.be/DlhWPVJNAOo', false);
  render()['./YouTubeRadioPlayer'].onCinema();
  const cinema = render();
  assert.ok(cinema.main['data-screen']);
  assert.equal(cinema['visualizer-body'].hidden, false);
  assert.equal(cinema['./Visualizer'].open, false);
  cinema['./Visualizer'].switchView(false);
  render()['./Visualizer'].fullscreen();
  const inline = render();
  assert.equal(inline.main['data-screen'], undefined);
  assert.equal(inline.Visuals['aria-pressed'], true);
  inline['./Visualizer'].fullscreen();
  assert.ok(render().main['data-screen']);
  assert.equal(render()['./Visualizer'].open, true);
});

test('Visuals requests native fullscreen and stays expanded if the browser denies it', async () => {
  let requests = 0;
  const render = page({async requestFullscreen() { requests++; throw new Error('Denied'); }});
  render().Visuals.onClick();
  assert.equal(render()['video-empty'], undefined);
  assert.ok(render()['empty-toolbar']);
  await render()['./Visualizer'].fullscreen();
  assert.equal(requests, 1);
  assert.ok(render().main['data-screen']);
  assert.equal(render()['./Visualizer'].open, true);
});

test('cinema collapses after seven idle seconds and the bottom edge restores the controls', () => {
  const listeners = new Map<string, () => void>();
  const timers = new Map<number, () => void>();
  const cleanups: (() => void)[] = [];
  const state: unknown[] = [];
  let slot = 0, mounted = false, serial = 0;
  const hooks = {
    useState(initial: unknown) {
      const key = slot++;
      if (!mounted) state[key] = typeof initial === 'function' ? initial() : initial;
      return [state[key], (value: unknown) => { state[key] = value; }];
    },
    useRef(current: unknown) { return state[slot++] ??= {current}; },
    useEffect(effect: () => void | (() => void)) {
      if (mounted) return;
      const cleanup = effect();
      if (cleanup) cleanups.push(cleanup);
    },
  };
  type ElementProps = {className?: string; 'data-idle'?: boolean; 'aria-label'?: string};
  const elements = new Map<string, ElementProps>();
  function jsx(type: string, props: ElementProps) {
    elements.set(props.className || type, props);
  }
  const modules: Record<string, unknown> = {
    react: hooks, 'react/jsx-runtime': {jsx, jsxs: jsx}, './LocaleProvider': language,
    '../lib/rhythm.ts': {createRhythm: () => ({})},
    '../lib/visual.ts': {scenes: ['Spectrum']},
  };
  const exports = {default: (_props: object) => {}};
  runInNewContext(compile('Visualizer.tsx'), {
    exports, require: (id: string) => modules[id],
    document: {
      addEventListener(name: string, handler: () => void) { listeners.set(name, handler); },
      removeEventListener(name: string) { listeners.delete(name); },
    },
    setTimeout(callback: () => void, delay: number) {
      assert.equal(delay, 7000);
      timers.set(++serial, callback);
      return serial;
    },
    clearTimeout(id: number) { timers.delete(id); },
  });
  function render() {
    slot = 0;
    elements.clear();
    exports.default({mode: true, video: true, hasVideo: true, open: false});
    mounted = true;
    return Object.fromEntries(elements);
  }
  assert.equal(render().vision['data-idle'], false);
  listeners.get('pointermove')!();
  assert.equal(timers.has(1), false);
  for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin', 'click']) {
    assert.equal(timers.size, 1);
    timers.get(serial)!();
    const collapsed = render();
    assert.equal(collapsed.vision['data-idle'], true);
    assert.equal(collapsed['cinema-reveal']['aria-label'], 'Mostra comandi video');
    listeners.get(event)!();
    const visible = render();
    assert.equal(visible.vision['data-idle'], false);
    assert.equal(visible['cinema-reveal'], undefined);
    assert.ok(visible['track-controls']);
  }
  cleanups.forEach(cleanup => cleanup());
  assert.equal(timers.size, 0);
  assert.equal(listeners.size, 0);
});

test('the web playlist renders all 50 positions, preserves repeated videos and marks the active track', () => {
  const require = createRequire(import.meta.url);
  const modules: Record<string, unknown> = {
    './LocaleProvider': language, './Icon': { default: 'svg' }, '../lib/youtube-player.ts': {},
  };
  const playlist = {} as typeof import('../components/RadioPlaylist');
  runInNewContext(compile('RadioPlaylist.tsx'), {
    exports: playlist, require: (id: string) => modules[id] ?? require(id),
  });
  const ids = Array.from({ length: 50 }, (_, i) => String(i % 49).padStart(11, '0'));
  const markup = renderToStaticMarkup(createElement(playlist.default, {
    ids, current: 49, cache: { current: new Map() }, onClose() {}, onSelect() {},
  }));
  assert.equal(markup.match(/<li>/g)?.length, 50);
  assert.equal(markup.match(/aria-current="true"/g)?.length, 1);
  assert.match(markup, /aria-current="true".*Brano 50/);
  assert.equal(markup.match(/\/vi\/00000000000\/mqdefault.jpg/g)?.length, 2);
});
