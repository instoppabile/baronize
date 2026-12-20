import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../components/YouTubeSearch.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  fileName: 'YouTubeSearch.tsx',
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const video = { videoId: 'abc12345678', title: 'Echoes', channel: 'Studio' };

// Keep hook state between renders and stand in for the browser's native dialog.
function searchPage(fetch: (url: string, init: RequestInit) => Promise<Response>) {
  const selected: string[] = [];
  const dialog = {
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
  };
  type Props = {
    id?: string; className?: string; role?: string; children?: unknown;
    src?: string; value?: string; 'aria-pressed'?: boolean; 'aria-hidden'?: string; 'aria-busy'?: boolean;
    ref?: {current: object};
    onSubmit(event: {preventDefault(): void}): Promise<void>;
    onChange(event: {target: {value: string}}): void;
    onClick(event?: {target: object; currentTarget: typeof dialog}): void;
    onClose(event: {currentTarget: typeof dialog}): void;
  };
  const elements = new Map<string, Props>();
  const state: unknown[] = [];
  let index = 0;
  function jsx(type: string, props: Props) {
    if (type === 'dialog' && props.ref) props.ref.current = dialog;
    elements.set(props.id || props.className || props.role || type, props);
    return props;
  }
  const modules: Record<string, unknown> = {
    react: {
      useState(initial: unknown) {
        const key = index++;
        if (!(key in state)) state[key] = initial;
        return [state[key], (value: unknown) => { state[key] = value; }];
      },
      useRef(current: unknown) { return state[index++] ??= {current}; },
      useId: () => 'heading',
      useEffect() {},
    },
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    './LocaleProvider': { useLanguage: () => ({locale: 'it', t: (it: string) => it}) },
  };
  const exports = {default: (_props: object) => {}};
  runInNewContext(compiled, {
    exports, fetch, AbortController, require: (id: string) => modules[id] ?? {default: id},
  });
  function render() {
    index = 0;
    elements.clear();
    exports.default({selectedVideoId: video.videoId, onSelect: (url: string) => selected.push(url)});
    return Object.fromEntries(elements);
  }
  function submit() {
    render()['song-query'].onChange({target: {value: ' Echoes '}});
    return render().form.onSubmit({preventDefault() {}});
  }
  return {dialog, selected, render, submit};
}

test('search opens a modal with a preview and independent copy and playback controls', async () => {
  const page = searchPage(async () => Response.json({results: [video]}));
  assert.equal(page.dialog.open, false);
  const pending = page.submit();
  assert.equal(page.dialog.open, true);
  const loading = page.render();
  assert.equal(loading.status.children, 'Ricerca…');
  assert.equal(loading['results-body']['aria-busy'], true);
  assert.equal(loading['results-grid']['aria-hidden'], 'true');
  const placeholders = loading['results-grid'].children;
  assert.ok(Array.isArray(placeholders));
  assert.equal(placeholders.length, 8);
  assert.ok(placeholders.every(item => item.className === 'result-skeleton'));
  assert.equal(loading['result-play'], undefined);
  await pending;
  const view = page.render();
  assert.equal(view['results-body']['aria-busy'], false);
  assert.equal(view['result-skeleton'], undefined);
  assert.equal(view.img.src, 'https://i.ytimg.com/vi/abc12345678/hqdefault.jpg');
  assert.equal(view.strong.children, video.title);
  assert.equal(view.small.children, video.channel);
  assert.equal(view['result-play']['aria-pressed'], true);
  const url = 'https://www.youtube.com/watch?v=abc12345678';
  assert.equal(view['./CopyLinkButton'].value, url);
  const children = view['result-card'].children;
  assert.ok(Array.isArray(children));
  assert.equal(children[0], view['result-play']);
  assert.equal(children[1], view['./CopyLinkButton']);
  view['search-lightbox'].onClick({target: view['./CopyLinkButton'], currentTarget: page.dialog});
  assert.equal(page.dialog.open, true);
  assert.deepEqual(page.selected, []);
  view['result-play'].onClick();
  assert.equal(page.dialog.open, false);
  assert.deepEqual(page.selected, [url]);
});

test('closing during a search aborts the request and ignores late results', async () => {
  let signal: AbortSignal | null | undefined;
  const page = searchPage(async (_, init) => {
    signal = init.signal;
    return Response.json({results: [video]});
  });
  const pending = page.submit();
  const modal = page.render()['search-lightbox'];
  modal.onClick({target: page.dialog, currentTarget: page.dialog});
  assert.equal(page.dialog.open, false);
  modal.onClose({currentTarget: page.dialog});
  assert.equal(signal?.aborted, true);
  await pending;
  assert.equal(page.render()['results-grid'], undefined);
  assert.equal(page.dialog.open, false);
  assert.deepEqual(page.selected, []);
});

test('empty results and errors stay in the lightbox and can be dismissed', async () => {
  const page = searchPage(async () => Response.json({results: []}));
  await page.submit();
  assert.equal(page.render().status.children, 'Nessun video riproducibile trovato.');
  page.render()['results-close'].onClick();
  assert.equal(page.dialog.open, false);
  const failure = searchPage(async () => Response.json({error: 'Riprova'}, {status: 503}));
  await failure.submit();
  assert.equal(failure.dialog.open, true);
  assert.equal(failure.render().error.children, 'Riprova');
  assert.equal(failure.render()['results-grid'], undefined);
  assert.equal(failure.render()['result-skeleton'], undefined);
});
