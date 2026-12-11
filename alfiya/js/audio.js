/* All music and sound effects are made in code, so there are no audio files to load. */
window.FS = window.FS || {};
FS.audio = (() => {
  let ctx, musicBus, fxBus, next = 0, tune = 0, note = 0;
  const on = Object.assign({ music: true, fx: true }, FS.load('audio'));
  const N = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const hz = t => t === '-' ? 0 : 440 * 2 ** ((N[t[0]] + (t.includes('#') ? 1 : 0) + (+t.slice(-1) + 1) * 12 - 69) / 12);
  // Traditional carols (public domain): Jingle Bells, Deck the Halls, Silent Night
  const TUNES = [
    { bpm: 176, s: 'e5 1 e5 1 e5 2 e5 1 e5 1 e5 2 e5 1 g5 1 c5 1.5 d5 .5 e5 4 f5 1 f5 1 f5 1.5 f5 .5 f5 1 e5 1 e5 1 e5 .5 e5 .5 e5 1 d5 1 d5 1 e5 1 d5 2 g5 2 e5 1 e5 1 e5 2 e5 1 e5 1 e5 2 e5 1 g5 1 c5 1.5 d5 .5 e5 4 f5 1 f5 1 f5 1.5 f5 .5 f5 1 e5 1 e5 1 e5 .5 e5 .5 g5 1 g5 1 f5 1 d5 1 c5 4' },
    { bpm: 150, s: 'g5 1.5 f5 .5 e5 1 d5 1 c5 1 d5 1 e5 1 c5 1 d5 .5 e5 .5 f5 .5 d5 .5 e5 1.5 d5 .5 c5 1 b4 1 c5 2 g5 1.5 f5 .5 e5 1 d5 1 c5 1 d5 1 e5 1 c5 1 d5 .5 e5 .5 f5 .5 d5 .5 e5 1.5 d5 .5 c5 1 b4 1 c5 2 d5 1.5 e5 .5 f5 1 d5 1 e5 1.5 f5 .5 g5 1 d5 1 e5 .5 f#5 .5 g5 1 a5 .5 b5 .5 c6 1 b5 1 a5 1 g5 2 g5 1.5 f5 .5 e5 1 d5 1 c5 1 d5 1 e5 1 c5 1 a5 .5 a5 .5 a5 .5 a5 .5 g5 1.5 f5 .5 e5 1 d5 1 c5 2' },
    { bpm: 100, s: 'g4 1.5 a4 .5 g4 1 e4 3 g4 1.5 a4 .5 g4 1 e4 3 d5 2 d5 1 b4 3 c5 2 c5 1 g4 3 a4 2 a4 1 c5 1.5 b4 .5 a4 1 g4 1.5 a4 .5 g4 1 e4 3 a4 2 a4 1 c5 1.5 b4 .5 a4 1 g4 1.5 a4 .5 g4 1 e4 3 d5 2 d5 1 f5 1.5 d5 .5 b4 1 c5 3 e5 3 c5 1.5 g4 .5 e4 1 g4 1.5 f4 .5 d4 1 c4 5 - 1' }
  ].map(t => {
    const p = t.s.split(' '), n = [];
    for (let i = 0; i < p.length; i += 2) n.push([p[i], +p[i + 1]]);
    return { beat: 60 / t.bpm, n };
  });

  function tone(f, at, len, vol, type, bus, slide) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(bus);
    o.start(at); o.stop(at + len + 0.02);
  }
  function noise(at, len, vol, freq) {
    const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(fxBus);
    s.start(at);
  }
  function pump() {
    if (document.hidden) return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
    while (next < ctx.currentTime + 0.6) {
      const t = TUNES[tune], [k, beats] = t.n[note], len = beats * t.beat, f = hz(k);
      if (f) {
        tone(f, next, Math.max(len * 1.4, 0.5), 0.16, 'sine', musicBus);
        tone(f * 3, next, 0.25, 0.025, 'sine', musicBus);
        if (beats >= 1 || note % 4 === 0) tone(f / 2, next, len * 1.2, 0.07, 'triangle', musicBus);
      }
      next += len;
      if (++note >= t.n.length) { note = 0; tune = (tune + 1) % TUNES.length; next += 1.5; }
    }
  }
  function apply() {
    if (!ctx) return;
    musicBus.gain.value = on.music ? 0.45 : 0;
    fxBus.gain.value = on.fx ? 0.7 : 0;
  }
  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    musicBus = ctx.createGain(); fxBus = ctx.createGain();
    const echo = ctx.createDelay(), fb = ctx.createGain();
    echo.delayTime.value = 0.28; fb.gain.value = 0.25;
    musicBus.connect(ctx.destination); musicBus.connect(echo);
    echo.connect(fb); fb.connect(echo); fb.connect(ctx.destination);
    fxBus.connect(ctx.destination);
    apply();
    setInterval(pump, 200);
  }
  const seq = (arr, gap, len, vol) => arr.forEach((n, i) => tone(hz(n), ctx.currentTime + i * gap, len, vol, 'triangle', fxBus));
  const SCALE = ['c6', 'd6', 'e6', 'g6', 'a6', 'c7', 'd7', 'e7'];
  const FX = {
    pick: () => seq(['e6'], 0, .08, .1),
    swap: () => tone(420, ctx.currentTime, .12, .12, 'sine', fxBus, 640),
    bad: () => tone(220, ctx.currentTime, .18, .12, 'triangle', fxBus, 150),
    match: n => seq([0, 2, 3].map(x => SCALE[Math.min(7, x + (n || 1) - 1)]), .06, .22, .14),
    big: () => seq(['c6', 'e6', 'g6', 'c7', 'e7'], .07, .35, .14),
    place: () => tone(1500 + Math.random() * 400, ctx.currentTime, .25, .05, 'sine', fxBus),
    snow: () => noise(ctx.currentTime, .35, .6, 1800),
    right: () => seq(['g5', 'c6', 'e6'], .1, .35, .16),
    wrong: () => seq(['e4', 'c4'], .18, .3, .16),
    over: () => seq(['g4', 'f4', 'e4', 'c4'], .25, .5, .16),
    santa: () => seq(['g5', 'a5', 'g5', 'e6', 'c6', 'e6', 'g6'], .12, .4, .15),
    door: () => { tone(90, ctx.currentTime, .9, .2, 'sawtooth', fxBus, 140); noise(ctx.currentTime, .5, .3, 500); },
    gift: () => { seq(['c5', 'e5', 'g5', 'c6', 'e6', 'g6', 'c7'], .08, .7, .16); noise(ctx.currentTime + .1, .6, .25, 5000); }
  };
  return {
    start,
    play: (n, a) => { if (ctx && on.fx && FX[n]) FX[n](a); },
    isOn: k => on[k],
    toggle: k => { on[k] = !on[k]; FS.store('audio', on); start(); apply(); }
  };
})();
