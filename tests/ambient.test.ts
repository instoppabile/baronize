import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmbient } from '../lib/ambient.ts';

test('ambient evolves across phrases with bounded, coherent spectrum data', () => {
  let seed = 42;
  const sample = createAmbient(() => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296));
  const bins = new Uint8Array(1024), fft = new Float32Array(1024);
  let minimum = 1, maximum = 0;
  const snapshots = new Set<string>();
  for (let frame = 0; frame < 3600; frame++) {
    const bands = sample(1 / 60, bins, fft);
    minimum = Math.min(minimum, bands.bass);
    maximum = Math.max(maximum, bands.bass);
    for (const value of Object.values(bands)) assert.ok(value >= 0 && value <= 1);
    if (frame % 600 === 0) snapshots.add(bins.slice(0, 100).join(','));
  }
  assert.equal(snapshots.size, 6);
  assert.ok(maximum - minimum > .2, 'percussive accents change the energy');
  assert.ok(fft.every(value => Number.isFinite(value) && value >= -96 && value <= -6));
  assert.ok(bins.some(value => value > 0));
  const before = bins.slice();
  sample(0, bins, fft);
  assert.deepEqual(bins, before, 'a paused ambient signal does not evolve');
});
