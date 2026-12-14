/** Full WebAudio system: wind, eerie music loop, footsteps, Santa Ho-Ho-Ho, heartbeat, and stings. */

let ctx = null;
let masterGain = null;
let windGain = null;
let noiseBuf = null;
let musicStarted = false;
let stepAccum = 0;
let heartAccum = 0;
let musicNextAt = 0;
let musicStep = 0;

let userVolume = 0.75;
let userMuted = false;

function ensureNoiseBuffer() {
  if (!ctx || noiseBuf) return;
  const len = ctx.sampleRate * 2;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    // Slightly brown/pinkish noise for natural wind & snow crunch
    last = (last + 0.08 * white) / 1.08;
    data[i] = last * 2.4;
  }
}

function applyMasterGain() {
  if (!masterGain || !ctx) return;
  const target = userMuted ? 0 : userVolume;
  masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
}

export function setAudioSettings(volume, muted) {
  userVolume = Math.min(1, Math.max(0, Number(volume) || 0));
  userMuted = Boolean(muted);
  applyMasterGain();
}

function startWind() {
  if (!ctx || !masterGain || windGain) return;
  ensureNoiseBuffer();
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 340;
  filter.Q.value = 1.4;

  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.18;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 160;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  windGain = ctx.createGain();
  windGain.gain.value = 0.10;

  src.connect(filter);
  filter.connect(windGain);
  windGain.connect(masterGain);
  src.start();
  lfo.start();
}

export function initAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.connect(ctx.destination);
    applyMasterGain();
    startWind();
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

function scheduleHoSyllable(startTime, baseFreq, dur) {
  if (!ctx || !masterGain) return;
  ensureNoiseBuffer();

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
  voiceGain.connect(masterGain);
  subGain.connect(masterGain);

  osc.start(startTime);
  sub.start(startTime);
  osc.stop(startTime + dur + 0.03);
  sub.stop(startTime + dur + 0.03);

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
    bGain.connect(masterGain);
    breath.start(startTime);
    breath.stop(startTime + 0.09);
  }
}

function playIntroAudioNow() {
  if (!ctx || !masterGain) return;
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
    gain.connect(masterGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.25);
    osc2.stop(t + dur + 0.25);
  }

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

export function playPickup() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
    const t = now + idx * 0.06;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.30);
  });
}

export function playSteal() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [880, 660, 990].forEach((f, idx) => {
    const t = now + idx * 0.05;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.10, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.20);
  });
}

export function playBoost() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(1240, now + 0.22);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.15, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.30);
}

export function playDash() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  ensureNoiseBuffer();
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = "bandpass";
  filt.frequency.setValueAtTime(900, now);
  filt.frequency.exponentialRampToValueAtTime(320, now + 0.22);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
  src.connect(filt);
  filt.connect(g);
  g.connect(masterGain);
  src.start(now, 0, 0.25);
}

export function playSnowballThrow() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.10, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.16);
}

export function playSnowballHit() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  ensureNoiseBuffer();
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 1100;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.16, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  src.connect(filt);
  filt.connect(g);
  g.connect(masterGain);
  src.start(now, 0, 0.17);
}

export function playNightEvent() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [196, 233.08, 146.83].forEach((f, idx) => {
    const t = now + idx * 0.18;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.68);
  });
}

export function playBoing() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.20, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.32);
}

export function playExplosion() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  ensureNoiseBuffer();
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(600, now);
  lp.frequency.exponentialRampToValueAtTime(90, now + 0.55);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.32, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.60);
  src.connect(lp);
  lp.connect(g);
  g.connect(masterGain);
  src.start(now, 0, 0.62);
}

export function playKrampusRoar() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filt = ctx.createBiquadFilter();
  const g = ctx.createGain();

  osc.type = "sawtooth";
  osc2.type = "square";
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.65);
  osc2.frequency.setValueAtTime(78, now);
  osc2.frequency.exponentialRampToValueAtTime(38, now + 0.65);

  filt.type = "lowpass";
  filt.frequency.setValueAtTime(650, now);
  filt.frequency.exponentialRampToValueAtTime(190, now + 0.65);

  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.28, now + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.70);

  osc.connect(filt);
  osc2.connect(filt);
  filt.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc2.start(now);
  osc.stop(now + 0.72);
  osc2.stop(now + 0.72);
}

function playFootstep(onIce) {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  ensureNoiseBuffer();
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;

  const filt = ctx.createBiquadFilter();
  filt.type = "bandpass";
  filt.frequency.value = onIce ? 2200 + Math.random() * 500 : 750 + Math.random() * 250;
  filt.Q.value = onIce ? 3.5 : 1.8;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(onIce ? 0.05 : 0.065, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

  src.connect(filt);
  filt.connect(g);
  g.connect(masterGain);
  src.start(now, Math.random() * 0.8, 0.1);
}

function playHeartbeat(strength) {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [0, 0.16].forEach((off, idx) => {
    const t = now + off;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(idx === 0 ? 64 : 54, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * strength, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.17);
  });
}

export function playBlasterShot() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.11, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.13);
}

export function playBoltHit() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.14, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.10);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.11);
}

export function playKartRam() {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(290, now);
  osc.frequency.setValueAtTime(360, now + 0.07);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.13, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.20);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.22);
}

// Quiet eerie Christmas music-box loop during play
const MUSIC_NOTES = [440, 523.25, 659.25, 587.33, 523.25, 493.88, 440, 392];

export function updateAudio(dt, { phase, speed, onIce, krampusDist }) {
  if (!ctx || !masterGain || ctx.state !== "running") return;
  const now = ctx.currentTime;

  // Footsteps synced to local movement speed
  if (phase === "playing" && speed > 1.2) {
    stepAccum += dt * (1.2 + speed * 0.14);
    if (stepAccum >= 1) {
      stepAccum = 0;
      playFootstep(onIce);
    }
  } else {
    stepAccum = 0.5;
  }

  // Proximity heartbeat when Krampus closes in (< 75 3D units = 750 server units)
  if (phase === "playing" && krampusDist < 75) {
    const danger = Math.max(0, Math.min(1, 1 - krampusDist / 75));
    const bpmInterval = 0.95 - danger * 0.52;
    heartAccum += dt;
    if (heartAccum >= bpmInterval) {
      heartAccum = 0;
      playHeartbeat(0.35 + danger * 0.65);
    }
  } else {
    heartAccum = 0;
  }

  // Subtle music-box chime loop
  if (phase === "playing") {
    if (!musicStarted) {
      musicStarted = true;
      musicNextAt = now + 0.4;
    }
    if (now >= musicNextAt) {
      const f = MUSIC_NOTES[musicStep % MUSIC_NOTES.length];
      musicStep++;
      musicNextAt = now + 0.62;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.018, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.58);
    }
  } else {
    musicStarted = false;
  }
}
