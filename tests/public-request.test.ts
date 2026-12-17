import test from 'node:test';
import assert from 'node:assert/strict';
import { publicSameOrigin } from '../lib/public-request.ts';

const request = (headers: Record<string, string>) => new Request('http://localhost:3000/api/youtube/search', { method: 'POST', headers });

test('public search accepts browser same-origin requests behind a proxy without APP_ORIGIN', () => {
  assert.equal(publicSameOrigin(request({ origin: 'https://music.example', 'sec-fetch-site': 'same-origin' }), ''), true);
  assert.equal(publicSameOrigin(request({ origin: 'http://localhost:3000' }), ''), true);
});

test('public search rejects external sites, sibling sites and opaque origins', () => {
  for (const site of ['cross-site', 'same-site', 'none']) {
    assert.equal(publicSameOrigin(request({ origin: 'http://localhost:3000', 'sec-fetch-site': site })), false);
  }
  for (const origin of ['null', 'https://attacker.example', 'invalid']) {
    assert.equal(publicSameOrigin(request({ origin })), false);
  }
  assert.equal(publicSameOrigin(request({})), false);
});

test('older clients can use the configured public origin behind a proxy', () => {
  assert.equal(publicSameOrigin(request({ origin: 'https://music.example' }), 'https://music.example/'), true);
});


