/** WebAudio module: jingle-bell intro chimes (expanded in Phase 5). */

let ctx = null;

export function initAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

export function playJingleBells() {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  // Classic jingle cadence notes (E5-E5-E5, E5-E5-E5, E5-G5-C5-D5-E5)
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
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.22);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.25);
    osc2.stop(t + dur + 0.25);
  }
}

export function playPickup() {}
export function playSteal() {}
export function updateAudio() {}
