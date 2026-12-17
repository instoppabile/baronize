import test from 'node:test';
import assert from 'node:assert/strict';
import { EmbedHistoryObject } from '../lib/embed-history-object.mjs';

test('persistent community history survives object recreation and retains only 100 links', async () => {
  const values = new Map();
  const storage = {
    async get(key: string) { return structuredClone(values.get(key)); },
    async put(key: string, value: unknown) { values.set(key, structuredClone(value)); },
    async transaction(callback: (txn: unknown) => Promise<unknown>) { return callback(this); },
  };
  const object = new EmbedHistoryObject({ storage });
  for (let n = 0; n < 103; n++) {
    const result = await object.fetch(new Request('https://history/', {
      method: 'POST', body: JSON.stringify({ link: 'https://youtube.com/watch?v=' + String(n).padStart(11, '0') }),
    }));
    assert.equal(result.status, 201);
  }
  const recreated = new EmbedHistoryObject({ storage });
  const result = await (await recreated.fetch(new Request('https://history/?page=5'))).json();
  assert.equal(result.total, 100);
  assert.equal(result.items.length, 20);
  assert.ok(result.items.at(-1).link.includes('00000000003'));
  assert.deepEqual(Object.keys(values.get('entries')[0]).sort(), ['addedAt', 'link']);
});
