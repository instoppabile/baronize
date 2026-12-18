// A silent, evolving musical spectrum: shared by meters and every spatial scene.
export function createAmbient(random = Math.random) {
  let time = 0, beat = 0, nextPhrase = 0;
  let tempo = 110, targetTempo = 110, energy = .6, targetEnergy = .6;
  let tone = .45, targetTone = .45;
  let kick = 0, snare = 0, hat = 0, step = -1;
  const phases = Array.from({length: 8}, () => random() * Math.PI * 2);
  return (dt: number, bins: Uint8Array, fft: Float32Array, sync?: import('./rhythm.ts').RhythmSample) => {
    if(sync){
      time=sync.time;
      beat=((sync.beat%128)+128)%128;
      const phrase=(beat%32)/32;
      energy=sync.running ? .65+.32*phrase : 0;
      tone=.5+.4*Math.sin(beat*Math.PI/32);
      kick=Math.exp(-6*(beat%1));
      snare=Math.exp(-9*((beat+1)%2));
      const subdivision=phrase>.875 ? 4 : 2;
      hat=Math.exp(-5*((beat*subdivision)%1));
    } else {
      time += dt;
      if (time >= nextPhrase) {
        targetTempo = 78 + random() * 64;
        targetEnergy = .22 + random() * .73;
        targetTone = random();
        nextPhrase = time + 8 + random() * 16;
      }
      const drift = 1 - Math.exp(-dt * .35);
      tempo += (targetTempo - tempo) * drift;
      energy += (targetEnergy - energy) * drift;
      tone += (targetTone - tone) * drift;
      beat += dt * tempo / 60;
      kick *= Math.exp(-dt * 10);
      snare *= Math.exp(-dt * 15);
      hat *= Math.exp(-dt * 24);
      const tick = Math.floor(beat * 4);
      if (tick !== step) {
        step = tick;
        if (tick % 4 === 0 && random() < .9) kick = .65 + random() * .35;
        if (tick % 8 === 4 || random() < .06) snare = .45 + random() * .55;
        if (tick % 2 === 0 || random() < .22) hat = .3 + random() * .7;
      }
    }
    const breathe = .78 + .22 * Math.sin(time * .39 + phases[0]);
    const bass = Math.min(1, energy * (.16 + .72 * kick) * breathe);
    const mid = Math.min(1, energy * (.24 + .4 * snare + .16 * Math.sin(time * 1.7 + phases[1])));
    const high = Math.min(1, energy * (.12 + .65 * hat));
    for (let i = 0; i < bins.length; i++) {
      const hz = Math.max(20, i * 48000 / 2048);
      const octave = Math.log2(hz / 55);
      const low = Math.exp(-((octave - .5) ** 2) * 1.6) * bass;
      const body = Math.exp(-((octave - 3 - tone) ** 2) * .3) * mid;
      const air = Math.exp(-((octave - 7) ** 2) * .7) * high;
      let harmonics = 0;
      for (let j = 0; j < 4; j++) harmonics += (.5 + .5 * Math.sin(octave * (5 + j * 3) + time * (1 + j * .27) + phases[j + 2])) ** 6 / 4;
      const value = Math.min(1, (low + body + air) * (.35 + .9 * harmonics));
      bins[i] = Math.round(value * 255);
      fft[i] = -96 + 90 * Math.sqrt(value);
    }
    return {bass, mid, high};
  };
}
