// A silent, evolving musical spectrum: shared by meters and every spatial scene.
export function createAmbient(random = Math.random) {
  let started=false;
  let time = 0, beat = 0, nextPhrase = 0;
  let tempo = 128, targetTempo = 128, energy = .85, targetEnergy = .85;
  let tone = .45, targetTone = .45;
  let kick = 0, snare = 0, hat = 0, step = -1;
  const phases = Array.from({length: 8}, () => random() * Math.PI * 2);
  return (dt: number, bins: Uint8Array, fft: Float32Array, sync?: import('./rhythm.ts').RhythmSample, drums?:import('./music.ts').Percussion) => {
    if(sync && !sync.running){
      // Release the last musical accent without following a reset player clock.
      energy=started ? energy*Math.exp(-dt*5) : 0;
      kick*=Math.exp(-dt*8);
      snare*=Math.exp(-dt*15);
      hat*=Math.exp(-dt*24);
      time+=dt;
    }else if(sync){
      time=sync.time;
      beat=((sync.beat%128)+128)%128;
      const phrase=(beat%32)/32;
      energy=.82+.18*phrase;
      tone=.5+.4*Math.sin(beat*Math.PI/32);
      kick=Math.exp(-4.8*(beat%1));
      snare=Math.exp(-7*((beat+1)%2));
      const subdivision=phrase>.875 ? 4 : 2;
      hat=Math.exp(-5*((beat*subdivision)%1))*(Math.floor(beat*subdivision)%2 ? 1 : .65);
    } else {
      time += dt;
      if (time >= nextPhrase) {
        targetTempo = 116 + random() * 32;
        targetEnergy = .77 + random() * .23;
        targetTone = random();
        nextPhrase = time + 4 + random() * 6;
      }
      const drift = 1 - Math.exp(-dt * .7);
      tempo += (targetTempo - tempo) * drift;
      energy += (targetEnergy - energy) * drift;
      tone += (targetTone - tone) * drift;
      beat += dt * tempo / 60;
      kick *= Math.exp(-dt * 8);
      snare *= Math.exp(-dt * 15);
      hat *= Math.exp(-dt * 24);
      const tick = Math.floor(beat * 4);
      if (tick !== step) {
        step = tick;
        if (tick % 4 === 0) kick = .86 + random() * .14;
        if (tick % 8 === 4 || random() < .06) snare = .45 + random() * .55;
        if (tick % 2 === 0 || random() < .22) hat = .3 + random() * .7;
      }
    }
    started=true;
    if(drums){
      drums.beat=sync?.running ? sync.beat : beat;
      drums.bpm=sync?.bpm??tempo;
      drums.kick=kick*energy;
      drums.snare=snare*energy;
      drums.hat=hat*energy;
    }
    const breathe = .93 + .07 * Math.sin(time * .95 + phases[0]);
    const bass = Math.min(1, energy * (.23 + .77 * kick) * breathe);
    const mid = Math.min(1, energy * (.36 + .46 * snare + .18 * Math.sin(time * 3.2 + phases[1])));
    const high = Math.min(1, energy * (.19 + .76 * hat));
    for (let i = 0; i < bins.length; i++) {
      const hz = Math.max(20, i * 48000 / 2048);
      const octave = Math.log2(hz / 55);
      const low = Math.exp(-((octave - .5) ** 2) * 1.6) * bass;
      const body = Math.exp(-((octave - 3 - tone) ** 2) * .3) * mid;
      const air = Math.exp(-((octave - 7) ** 2) * .7) * high;
      let harmonics = 0;
      for (let j = 0; j < 4; j++) harmonics += (.5 + .5 * Math.sin(octave * (5 + j * 3) + time * (1.7 + j * .45) + phases[j + 2])) ** 6 / 4;
      const value = Math.min(1, (low + body + air) * (.35 + .9 * harmonics));
      bins[i] = Math.round(value * 255);
      fft[i] = -96 + 90 * Math.sqrt(value);
    }
    return {bass, mid, high};
  };
}
