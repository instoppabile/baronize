export type AudioStatus = 'idle' | 'selecting' | 'waiting' | 'running' | 'muted' | 'suspended';

// getDisplayMedia existing does not imply support for shared audio. Firefox
// currently exposes screen video only; there is no audio-capability probe.
export function isFirefox(userAgent: string): boolean {
  return /(?:Firefox|FxiOS)\//i.test(userAgent);
}
type Dependencies = {
  microphone?: boolean;
  context(): AudioContext;
  select(): Promise<MediaStream>;
  status(status: AudioStatus): void;
};

export const tabCaptureOptions: DisplayMediaStreamOptions & {
  preferCurrentTab: boolean;
  selfBrowserSurface: 'include';
  systemAudio: 'exclude';
  surfaceSwitching: 'include';
  audio: MediaTrackConstraints & { suppressLocalAudioPlayback: boolean; restrictOwnAudio: boolean };
} = {
  video: { displaySurface: 'browser' },
  audio: { suppressLocalAudioPlayback: false, restrictOwnAudio: false, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  preferCurrentTab: true,
  selfBrowserSurface: 'include',
  systemAudio: 'exclude',
  surfaceSwitching: 'include',
};

export class AudioCapture {
  private deps: Dependencies;
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private meter: AnalyserNode | null = null;
  private sink: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private generation = 0;
  private pending = false;
  private ended = () => this.stop();
  get connected() { return this.meter !== null; }
  get analyser() { return this.meter; }
  constructor(deps: Dependencies) { this.deps = deps; }

  async connect() {
    if (this.pending || this.connected) return;
    this.stop();
    const generation = ++this.generation;
    this.pending = true;
    this.deps.status('selecting');
    let selected: MediaStream | null = null;
    try {
      // These calls must run directly inside the click, before any await/import.
      const context = this.deps.context();
      this.context = context;
      void context.resume().catch(() => {});
      const selection = this.deps.select();
      selected = await selection;
      if (generation !== this.generation) { selected.getTracks().forEach(t => t.stop()); return; }
      const track = selected.getAudioTracks().find(t => t.readyState === 'live');
      if (!track) throw new Error('Nessuna traccia audio condivisa. Seleziona questa scheda e attiva “Condividi audio della scheda”.');
      this.stream = selected;
      selected.getTracks().forEach(t => t.addEventListener('ended', this.ended, { once: true }));
      this.source = context.createMediaStreamSource(selected);
      // A silent destination keeps the processing graph alive without echoing
      // the captured YouTube audio back into the same tab.
      this.sink = context.createGain();
      this.sink.gain.value = 0;
      this.sink.connect(context.destination);
      this.meter = context.createAnalyser();
      this.meter.fftSize = 2048;
      this.meter.smoothingTimeConstant = 0.62;
      this.source.connect(this.meter);
      this.meter.connect(this.sink);
      void context.resume().catch(() => {});
      const samples = new Float32Array(this.meter.fftSize);
      // Ignore the microphone noise floor. The animation engine handles the long release.
      const threshold = this.deps.microphone ? 0.003 : 0.0001;
      let quietSamples = 3;
      let previous: AudioStatus | undefined;
      const report = (status: AudioStatus) => {
        if (previous !== status) this.deps.status(status);
        previous = status;
      };
      const sample = () => {
        if (context.state !== 'running') { quietSamples = 3; report('suspended'); return; }
        if (track.muted || !track.enabled) { quietSamples = 3; report('muted'); return; }
        this.meter?.getFloatTimeDomainData(samples);
        let energy = 0;
        for (const value of samples) energy += value * value;
        quietSamples = energy / samples.length > threshold * threshold ? 0 : Math.min(3, quietSamples + 1);
        report(quietSamples < 3 ? 'running' : 'waiting');
      };
      sample();
      this.timer = setInterval(sample, 40);
    } catch (error) {
      if (generation !== this.generation) return;
      selected?.getTracks().forEach(t => t.removeEventListener('ended', this.ended));
      selected?.getTracks().forEach(t => t.stop());
      this.stop();
      throw error;
    } finally {
      if (generation === this.generation) this.pending = false;
    }
  }

  resume() { return this.context?.resume(); }
  stop() {
    this.generation++;
    this.pending = false;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const stream = this.stream, context = this.context;
    this.stream = null; this.context = null;
    stream?.getTracks().forEach(t => t.removeEventListener('ended', this.ended));
    stream?.getTracks().forEach(t => t.stop());
    this.source?.disconnect(); this.meter?.disconnect(); this.sink?.disconnect();
    this.source = null; this.meter = null; this.sink = null;

    if (context && context.state !== 'closed') void context.close().catch(() => {});
    this.deps.status('idle');
  }
}

export function captureError(error: unknown, locale: 'it' | 'en' = 'it'): string {
  const name = error instanceof Error ? error.name : '';
  if (locale === 'en') {
    if (name === 'NotAllowedError') return 'Audio sharing was denied. Try again and allow this tab’s audio.';
    if (name === 'NotReadableError') return 'This source could not be captured. Choose a browser tab with audio.';
    if (name === 'InvalidStateError') return 'Switch to this window and try sharing again.';
    return 'Could not connect audio. Select this tab with audio sharing enabled in Chrome or Edge on desktop.';
  }
  if (name === 'NotAllowedError') return 'Condivisione non autorizzata. Premi Riprova e consenti l’audio di questa scheda.';
  if (name === 'NotReadableError') return 'Il browser o il sistema non può acquisire questa sorgente. Scegli una scheda del browser con audio, non una finestra.';
  if (name === 'InvalidStateError') return 'Attiva questa finestra e premi Riprova per autorizzare la condivisione.';
  return error instanceof Error ? error.message : 'Collegamento audio non riuscito. Riprova con Chrome o Edge su desktop.';
}
