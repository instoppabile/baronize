import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioCapture, tabCaptureOptions, captureError, isFirefox, type AudioStatus } from '../lib/audio-capture.ts';

test('Firefox screen sharing is identified separately from shared audio support', () => {
  assert.equal(isFirefox('Mozilla/5.0 (Windows NT 10.0; rv:146.0) Gecko/20100101 Firefox/146.0'), true);
  assert.equal(isFirefox('Mozilla/5.0 FxiOS/146.0 Mobile Safari/605.1.15'), true);
  assert.equal(isFirefox('Mozilla/5.0 Chrome/143.0.0.0 Safari/537.36'), false);
  assert.equal(isFirefox('Mozilla/5.0 Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'), false);
  assert.equal(isFirefox(''), false);
});

class Track extends EventTarget {
  readyState = 'live'; muted = false; enabled = true; stopped = false;
  stop() { this.stopped = true; this.readyState = 'ended'; }
}
function fixture() {
  const calls: string[] = [], statuses: AudioStatus[] = [];
  const audio = new Track(), video = new Track();
  const stream = { getTracks: () => [audio, video], getAudioTracks: () => [audio] } as unknown as MediaStream;
  let release: (stream: MediaStream) => void = () => {};
  const selection = new Promise<MediaStream>(resolve => { release = resolve; });
  const silent = { gain: { value: 1 }, connect() { calls.push('sink-connected'); }, disconnect() {} };
  const node = { connect() {}, disconnect() {} };
  const meter = { ...node, fftSize: 1024, getFloatTimeDomainData(samples: Float32Array) { samples.fill(0.1); } };
  const context = {
    state: 'running', destination: {},
    resume() { calls.push('resume'); return Promise.resolve(); },
    close() { calls.push('close'); this.state = 'closed'; return Promise.resolve(); },
    createMediaStreamSource() { calls.push('source'); return node; },
    createGain() { return silent; }, createAnalyser() { return meter; },
  };
  const deps = {
    context: () => { calls.push('context'); return context as unknown as AudioContext; },
    select: () => { calls.push('picker'); return selection; },
    status: (status: AudioStatus) => statuses.push(status),
  };
  return { calls, statuses, audio, video, stream, release, context, silent, deps, meter };
}

test('capture requests the current tab with own audio included and no local suppression', () => {
  assert.equal(tabCaptureOptions.preferCurrentTab, true);
  assert.equal(tabCaptureOptions.selfBrowserSurface, 'include');
  assert.equal(tabCaptureOptions.audio.restrictOwnAudio, false);
  assert.equal(tabCaptureOptions.audio.suppressLocalAudioPlayback, false);
});
test('audio is unlocked and picker opened synchronously before async setup; signal starts visual', async () => {
  const f = fixture(), capture = new AudioCapture(f.deps);
  try {
    const connecting = capture.connect();
    assert.deepEqual(f.calls, ['context', 'resume', 'picker']);
    f.release(f.stream); await connecting;
    assert.ok(capture.connected); assert.equal(capture.analyser, f.meter); assert.ok(f.statuses.includes('running'));
    assert.equal(f.silent.gain.value, 0); assert.ok(f.calls.includes('sink-connected'));
  } finally { capture.stop(); }
  assert.ok(f.audio.stopped && f.video.stopped); assert.equal(f.context.state, 'closed');
});
test('missing shared audio does not leave tracks, context or a stuck connection', async () => {
  const f = fixture(), capture = new AudioCapture(f.deps);
  const connecting = capture.connect();
  f.release({ getTracks: () => [f.video], getAudioTracks: () => [] } as unknown as MediaStream);
  await assert.rejects(connecting, /Nessuna traccia audio/);
  assert.equal(capture.connected, false); assert.ok(f.video.stopped); assert.equal(f.context.state, 'closed');
});
test('cancelled permission request releases context and allows retry', async () => {
  const f = fixture(); let attempt = 0;
  const capture = new AudioCapture({ ...f.deps, select: () => { if (!attempt++) return Promise.reject(new DOMException('Denied', 'NotAllowedError')); return Promise.resolve(f.stream); } });
  await assert.rejects(capture.connect());
  assert.equal(capture.connected, false); assert.ok(f.calls.includes('close'));
  f.context.state = 'running';
  try { await capture.connect(); assert.ok(capture.connected); } finally { capture.stop(); }
});
test('stop while permission picker is open releases a late stream without starting analyser', async () => {
  const f = fixture(), capture = new AudioCapture(f.deps);
  const connecting = capture.connect(); capture.stop(); f.release(f.stream); await connecting;
  assert.ok(f.audio.stopped && f.video.stopped); assert.ok(!f.calls.includes('source')); assert.equal(capture.connected, false);
});
test('browser Stop Sharing ends analyser, tracks and external AudioContext', async () => {
  const f = fixture(), capture = new AudioCapture(f.deps);
  const connecting = capture.connect(); f.release(f.stream); await connecting;
  f.video.dispatchEvent(new Event('ended'));
  assert.equal(capture.connected, false); assert.equal(f.context.state, 'closed'); assert.equal(capture.analyser, null); assert.ok(f.audio.stopped);
});
test('silence remains a waiting state and a suspended context offers resume', async () => {
  const f = fixture(); f.meter.getFloatTimeDomainData = samples => samples.fill(0);
  const capture = new AudioCapture(f.deps);
  try { const connecting = capture.connect(); f.release(f.stream); await connecting; assert.equal(f.statuses.at(-1), 'waiting'); } finally { capture.stop(); }
  const other = fixture(); other.context.state = 'suspended'; const suspended = new AudioCapture(other.deps);
  try { const connecting = suspended.connect(); other.release(other.stream); await connecting; assert.equal(other.statuses.at(-1), 'suspended'); await suspended.resume(); assert.ok(other.calls.filter(c=>c==='resume').length>=3); } finally { suspended.stop(); }
});
test('tab and microphone capture wake on sound, ignore short gaps and release sustained silence', async t => {
  t.mock.timers.enable({apis:['setInterval']});
  for (const microphone of [false,true]) {
    const f=fixture();
    let level=microphone ? .0008 : 0;
    f.meter.getFloatTimeDomainData=samples=>samples.fill(level);
    const capture=new AudioCapture({...f.deps,microphone});
    try {
      const connecting=capture.connect();f.release(f.stream);await connecting;
      assert.equal(f.statuses.at(-1),'waiting');
      level=.05;t.mock.timers.tick(40);
      assert.equal(f.statuses.at(-1),'running');
      level=0;t.mock.timers.tick(40);
      assert.equal(f.statuses.at(-1),'running');
      t.mock.timers.tick(40);t.mock.timers.tick(40);
      assert.equal(f.statuses.at(-1),'waiting');
      level=.05;t.mock.timers.tick(40);
      assert.equal(f.statuses.at(-1),'running');
      f.audio.muted=true;t.mock.timers.tick(40);
      assert.equal(f.statuses.at(-1),'muted');
    } finally { capture.stop(); }
  }
});
test('repeated connect clicks do not open duplicate pickers', async () => {
  const f = fixture(), capture = new AudioCapture(f.deps);
  try { const first = capture.connect(); await capture.connect(); f.release(f.stream); await first; assert.equal(f.calls.filter(c=>c==='picker').length, 1); } finally { capture.stop(); }
});
test('permission failures have actionable messages', () => {
  assert.match(captureError(new DOMException('denied','NotAllowedError')), /Riprova/);
  assert.match(captureError(new DOMException('unreadable','NotReadableError')), /scheda/);
});
