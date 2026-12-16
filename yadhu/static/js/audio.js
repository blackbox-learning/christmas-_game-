/** Full WebAudio system: continuous adaptive Christmas soundtrack, kart engine, wind, footsteps, Santa, and SFX. */

let ctx = null;
let mainBus = null;
let masterGain = null;
let windGain = null;
let kartOsc = null;
let kartFilter = null;
let kartGain = null;
let noiseBuf = null;

let stepAccum = 0;
let heartAccum = 0;
let musicNextAt = 0;
let musicStep = 0;
let prevMusicPhase = "";
let prevCountdownSec = -1;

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
  if (!ctx || !mainBus || windGain) return;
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
  windGain.gain.value = 0.12;

  src.connect(filter);
  filter.connect(windGain);
  windGain.connect(mainBus);
  src.start();
  lfo.start();
}

function startKartHum() {
  if (!ctx || !mainBus || kartGain) return;
  kartOsc = ctx.createOscillator();
  kartOsc.type = "sawtooth";
  kartOsc.frequency.value = 62;

  kartFilter = ctx.createBiquadFilter();
  kartFilter.type = "lowpass";
  kartFilter.frequency.value = 210;

  kartGain = ctx.createGain();
  kartGain.gain.value = 0.0;

  kartOsc.connect(kartFilter);
  kartFilter.connect(kartGain);
  kartGain.connect(mainBus);
  kartOsc.start();
}

export function initAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.005;
    comp.release.value = 0.15;

    mainBus = comp;
    mainBus.connect(masterGain);
    masterGain.connect(ctx.destination);
    applyMasterGain();
    startWind();
    startKartHum();
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

function scheduleHoSyllable(startTime, baseFreq, dur) {
  if (!ctx || !mainBus) return;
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
  voiceGain.gain.exponentialRampToValueAtTime(0.30, startTime + 0.045);
  voiceGain.gain.setValueAtTime(0.24, startTime + dur * 0.55);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.0001, startTime);
  subGain.gain.exponentialRampToValueAtTime(0.18, startTime + 0.04);
  subGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

  osc.connect(f1);
  osc.connect(f2);
  f1.connect(voiceGain);
  f2.connect(voiceGain);
  sub.connect(subGain);
  voiceGain.connect(mainBus);
  subGain.connect(mainBus);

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
    bGain.gain.exponentialRampToValueAtTime(0.10, startTime + 0.015);
    bGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.08);
    breath.connect(hp);
    hp.connect(bGain);
    bGain.connect(mainBus);
    breath.start(startTime);
    breath.stop(startTime + 0.09);
  }
}

function playIntroAudioNow() {
  if (!ctx || !mainBus) return;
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
    gain.gain.exponentialRampToValueAtTime(0.10, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.22);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(mainBus);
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

function playTone(freq, dur, gainPeak, type = "triangle", tOffset = 0, slideTo = 0) {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  const t = ctx.currentTime + tOffset;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gainPeak, t + Math.min(0.018, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(mainBus);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function playSleighTick(gainPeak = 0.035) {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  ensureNoiseBuffer();
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 5200;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
  src.connect(hp);
  hp.connect(g);
  g.connect(mainBus);
  src.start(now, Math.random() * 0.4, 0.06);
}

export function playPickup() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => playTone(f, 0.28, 0.18, "triangle", idx * 0.055));
}

export function playSteal() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  [880, 660, 990].forEach((f, idx) => playTone(f, 0.18, 0.14, "sawtooth", idx * 0.05));
}

export function playBoost() {
  playTone(520, 0.28, 0.18, "sine", 0, 1240);
}

export function playDash() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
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
  g.gain.exponentialRampToValueAtTime(0.20, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
  src.connect(filt);
  filt.connect(g);
  g.connect(mainBus);
  src.start(now, 0, 0.25);
}

export function playSnowballThrow() {
  playTone(440, 0.15, 0.14, "triangle", 0, 170);
}

export function playSnowballHit() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  ensureNoiseBuffer();
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 1150;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  src.connect(filt);
  filt.connect(g);
  g.connect(mainBus);
  src.start(now, 0, 0.17);
}

export function playNightEvent() {
  [196, 233.08, 146.83].forEach((f, idx) => playTone(f, 0.65, 0.18, "triangle", idx * 0.18));
}

export function playBoing() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
  osc.connect(g);
  g.connect(mainBus);
  osc.start(now);
  osc.stop(now + 0.32);
}

export function playExplosion() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  ensureNoiseBuffer();
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(620, now);
  lp.frequency.exponentialRampToValueAtTime(85, now + 0.55);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.36, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.60);
  src.connect(lp);
  lp.connect(g);
  g.connect(mainBus);
  src.start(now, 0, 0.62);
}

export function playKrampusRoar() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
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
  g.gain.exponentialRampToValueAtTime(0.32, now + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.70);

  osc.connect(filt);
  osc2.connect(filt);
  filt.connect(g);
  g.connect(mainBus);
  osc.start(now);
  osc2.start(now);
  osc.stop(now + 0.72);
  osc2.stop(now + 0.72);
}

export function playBlasterShot() {
  playTone(960, 0.12, 0.16, "sawtooth", 0, 230);
}

export function playBoltHit() {
  playTone(540, 0.10, 0.18, "triangle", 0, 170);
}

export function playKartRam() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  playTone(290, 0.10, 0.18, "square", 0);
  playTone(365, 0.16, 0.18, "square", 0.07);
}

export function playBumperCrash() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  playTone(170, 0.11, 0.20, "triangle", 0, 85);
  playTone(430, 0.09, 0.12, "square", 0.02, 260);
}

export function playBombLaunch() {
  playTone(260, 0.16, 0.16, "sawtooth", 0, 110);
}

export function playRocketLaunch() {
  playTone(340, 0.20, 0.18, "sawtooth", 0, 860);
}

export function playCratePickup() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  [587.33, 739.99, 880, 1174.66].forEach((f, idx) => playTone(f, 0.22, 0.16, "triangle", idx * 0.045));
}

export function playMinigunShot() {
  playTone(1180, 0.07, 0.13, "sawtooth", 0, 320);
}

export function playFreezeRay() {
  playTone(1480, 0.22, 0.16, "sine", 0, 520);
}

export function playShockwave() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  playTone(620, 0.28, 0.24, "sawtooth", 0, 75);
  playTone(980, 0.22, 0.18, "triangle", 0.02, 240);
}

export function playShieldOn() {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  [440, 659.25, 880].forEach((f, idx) => playTone(f, 0.26, 0.16, "sine", idx * 0.05));
}

function playFootstep(onIce) {
  if (!ctx || !mainBus || ctx.state !== "running") return;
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
  g.gain.exponentialRampToValueAtTime(onIce ? 0.08 : 0.10, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

  src.connect(filt);
  filt.connect(g);
  g.connect(mainBus);
  src.start(now, Math.random() * 0.8, 0.1);
}

function playHeartbeat(strength) {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [0, 0.16].forEach((off, idx) => {
    const t = now + off;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(idx === 0 ? 64 : 54, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28 * strength, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    g.connect(mainBus);
    osc.start(t);
    osc.stop(t + 0.17);
  });
}

// Continuous adaptive music motifs (16-step loops: melody Hz, bass Hz)
const LOBBY_MELODY = [523.25, 0, 659.25, 587.33, 523.25, 0, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 440.0, 523.25, 587.33, 0];
const LOBBY_BASS   = [130.81, 0, 196.0,  0,      146.83, 0, 196.0,  0,      174.61, 0, 130.81, 0, 196.0, 0,      146.83, 0];

const ARCADE_MELODY = [659.25, 659.25, 659.25, 0, 659.25, 659.25, 659.25, 0, 659.25, 783.99, 523.25, 587.33, 659.25, 0, 698.46, 659.25];
const ARCADE_BASS   = [130.81, 0,      196.0,  0, 146.83, 0,      196.0,  0, 174.61, 0,      130.81, 0,      196.0,  0, 146.83, 196.0];

const KRAMPUS_MELODY = [440.0, 523.25, 659.25, 587.33, 523.25, 493.88, 440.0, 392.0, 440.0, 523.25, 587.33, 659.25, 622.25, 523.25, 493.88, 392.0];
const KRAMPUS_BASS   = [110.0, 0,      164.81, 0,      110.0,  0,      146.83, 0,    98.0,  0,      146.83, 0,      103.83, 0,      123.47, 0];

export function updateAudio(dt, {
  phase = "home",
  mode = "krampus",
  leftSecs = 0,
  speed = 0,
  onIce = false,
  krampusDist = 999,
  nightEvent = "",
  inKart = false,
}) {
  if (!ctx || !mainBus || ctx.state !== "running") return;
  const now = ctx.currentTime;

  // Dynamic wind intensity (louder in blizzard)
  if (windGain) {
    const targetWind = nightEvent === "blizzard" ? 0.24 : phase === "playing" ? 0.13 : 0.09;
    windGain.gain.setTargetAtTime(targetWind, now, 0.25);
  }

  // Battle Kart engine hum in Team mode
  if (kartGain && kartOsc && kartFilter) {
    if (inKart && phase === "playing") {
      const spdNorm = Math.min(1, speed / 42);
      kartGain.gain.setTargetAtTime(0.025 + spdNorm * 0.045, now, 0.08);
      kartOsc.frequency.setTargetAtTime(58 + spdNorm * 68, now, 0.08);
      kartFilter.frequency.setTargetAtTime(180 + spdNorm * 320, now, 0.08);
    } else {
      kartGain.gain.setTargetAtTime(0.0, now, 0.08);
    }
  }

  // Countdown 3-2-1 beeps & GO! / Round-End stings
  if (phase === "countdown") {
    const sec = Math.max(1, Math.min(3, Math.round(leftSecs || 0)));
    if (sec !== prevCountdownSec) {
      prevCountdownSec = sec;
      playTone(587.33, 0.18, 0.16, "triangle");
    }
  } else {
    if (prevMusicPhase === "countdown" && phase === "playing") {
      playTone(1046.5, 0.35, 0.20, "triangle", 0);
      playTone(783.99, 0.35, 0.14, "sine", 0);
    }
    prevCountdownSec = -1;
  }
  if ((phase === "round_end" || phase === "game_over") && prevMusicPhase === "playing") {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.32, 0.16, "triangle", i * 0.09));
  }
  prevMusicPhase = phase;

  // Footsteps synced to movement speed when on foot
  if (phase === "playing" && !inKart && speed > 1.2) {
    stepAccum += dt * (1.2 + speed * 0.14);
    if (stepAccum >= 1) {
      stepAccum = 0;
      playFootstep(onIce);
    }
  } else {
    stepAccum = 0.5;
  }

  // Proximity heartbeat when Krampus closes in (< 75 3D units = 750 server units)
  if (phase === "playing" && mode === "krampus" && krampusDist < 75) {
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

  // Continuous background music in ALL phases (quieter during intro so Santa Ho-Ho-Ho shines)
  if (musicNextAt < now - 0.5) musicNextAt = now + 0.05;
  if (now >= musicNextAt) {
    const isPlaying = phase === "playing";
    const isArcade = isPlaying && (mode === "team" || mode === "chaos");
    const isKrampus = isPlaying && mode === "krampus";
    const dangerTempo = isKrampus && krampusDist < 75 ? (1 - krampusDist / 75) * 0.07 : 0;
    const stepDur = isArcade ? 0.22 : isKrampus ? 0.27 - dangerTempo : 0.31;
    musicNextAt = now + stepDur;

    const melList = isArcade ? ARCADE_MELODY : isKrampus ? KRAMPUS_MELODY : LOBBY_MELODY;
    const bassList = isArcade ? ARCADE_BASS : isKrampus ? KRAMPUS_BASS : LOBBY_BASS;
    const idx = musicStep % 16;
    const mf = melList[idx];
    const bf = bassList[idx];

    const levelScale = phase === "intro" ? 0.45 : isPlaying ? 1.0 : 0.78;
    if (mf > 0) {
      playTone(mf, stepDur * 1.45, 0.058 * levelScale, isArcade ? "triangle" : "sine");
      if (idx % 4 === 0) {
        playTone(mf * 2, stepDur * 0.9, 0.020 * levelScale, "sine");
      }
    }
    if (bf > 0) {
      playTone(bf, stepDur * 1.8, 0.052 * levelScale, "triangle");
    }
    if (isPlaying && idx % 2 === 1) {
      playSleighTick((isArcade ? 0.036 : 0.024) * levelScale);
    } else if (!isPlaying && idx % 4 === 2) {
      playSleighTick(0.018);
    }
    musicStep++;
  }
}
