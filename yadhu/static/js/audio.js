/** WebAudio module: jingle-bell intro chimes + Santa "Ho! Ho! Ho!" voice. */

let ctx = null;
let noiseBuf = null;

function ensureNoiseBuffer() {
  if (!ctx || noiseBuf) return;
  const len = Math.floor(ctx.sampleRate * 0.2);
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
}

export function initAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

function scheduleHoSyllable(startTime, baseFreq, dur) {
  if (!ctx) return;
  ensureNoiseBuffer();

  // Deep glottal voice + chest sub-harmonic shaped through "O" vowel formants
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  osc.type = "sawtooth";
  sub.type = "sine";
  osc.frequency.setValueAtTime(baseFreq * 1.06, startTime);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.86, startTime + dur);
  sub.frequency.setValueAtTime(baseFreq * 0.52, startTime);
  sub.frequency.exponentialRampToValueAtTime(baseFreq * 0.44, startTime + dur);

  const f1 = ctx.createBiquadFilter();
  f1.type = "bandpass";
  f1.frequency.setValueAtTime(440, startTime);
  f1.Q.setValueAtTime(4.2, startTime);

  const f2 = ctx.createBiquadFilter();
  f2.type = "bandpass";
  f2.frequency.setValueAtTime(810, startTime);
  f2.Q.setValueAtTime(5.0, startTime);

  const voiceGain = ctx.createGain();
  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.exponentialRampToValueAtTime(0.24, startTime + 0.045);
  voiceGain.gain.setValueAtTime(0.20, startTime + dur * 0.55);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.0001, startTime);
  subGain.gain.exponentialRampToValueAtTime(0.14, startTime + 0.04);
  subGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

  osc.connect(f1);
  osc.connect(f2);
  f1.connect(voiceGain);
  f2.connect(voiceGain);
  sub.connect(subGain);
  voiceGain.connect(ctx.destination);
  subGain.connect(ctx.destination);

  osc.start(startTime);
  sub.start(startTime);
  osc.stop(startTime + dur + 0.03);
  sub.stop(startTime + dur + 0.03);

  // Breathy "H" onset consonant
  if (noiseBuf) {
    const breath = ctx.createBufferSource();
    breath.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(1100, startTime);
    hp.Q.setValueAtTime(1.5, startTime);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.0001, startTime);
    bGain.gain.exponentialRampToValueAtTime(0.08, startTime + 0.015);
    bGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.08);
    breath.connect(hp);
    hp.connect(bGain);
    bGain.connect(ctx.destination);
    breath.start(startTime);
    breath.stop(startTime + 0.09);
  }
}

function playIntroAudioNow() {
  const now = ctx.currentTime;
  const notes = [
    [659.25, 0.0, 0.14], [659.25, 0.22, 0.14], [659.25, 0.44, 0.28],
    [659.25, 0.85, 0.14], [659.25, 1.07, 0.14], [659.25, 1.29, 0.28],
    [659.25, 1.72, 0.14], [783.99, 1.94, 0.14], [523.25, 2.16, 0.18],
    [587.33, 2.38, 0.12], [659.25, 2.58, 0.42],
  ];
  for (const [freq, offset, dur] of notes) {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc2.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 2, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.22);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.25);
    osc2.stop(t + dur + 0.25);
  }

  // Jolly "HO! HO! HO!" as Santa flies overhead
  scheduleHoSyllable(now + 0.90, 128, 0.38);
  scheduleHoSyllable(now + 1.48, 118, 0.38);
  scheduleHoSyllable(now + 2.08, 106, 0.52);
}

export function playJingleBells() {
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().then(playIntroAudioNow).catch(() => {});
    return;
  }
  if (ctx.state === "running") {
    playIntroAudioNow();
  }
}

export function playPickup() {}
export function playSteal() {}
export function updateAudio() {}
