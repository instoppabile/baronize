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

test('both ambient modes sustain motion between distinct beat accents', () => {
  for (const smart of [false, true]) {
    const sample = createAmbient(() => 0);
    const bins = new Uint8Array(8), fft = new Float32Array(8);
    let sum = 0, peaks = 0, previous = 0;
    for (let frame = 0; frame < 600; frame++) {
      const time = frame / 60;
      const sync = smart ? {time, beat: time * 2, bpm: 120, running: true} : undefined;
      const {bass} = sample(1 / 60, bins, fft, sync);
      if (bass > previous + .3) peaks++;
      sum += bass;
      previous = bass;
    }
    assert.ok(sum / 600 > .28);
    assert.ok(peaks >= 19);
  }
});
