(function (global) {
  "use strict";
  const NS = (global.XmasChef = global.XmasChef || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastTick = {};
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(flag) {
      this.muted = !!flag;
    }

    isMuted() {
      return this.muted;
    }

    _canPlay(key, minGapMs) {
      if (this.muted) return false;
      this.init();
      if (!this.ctx) return false;
      const now = performance.now();
      if (minGapMs && this.lastTick[key] && now - this.lastTick[key] < minGapMs) {
        return false;
      }
      this.lastTick[key] = now;
      return true;
    }

    _noiseBuffer(durationSec) {
      const len = Math.floor(this.ctx.sampleRate * durationSec);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    playPour() {
      if (!this._canPlay("pour", 80)) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.32);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(520, t);
      filter.frequency.exponentialRampToValueAtTime(1150, t + 0.3);
      filter.Q.value = 3;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    }

    playDrop() {
      if (!this._canPlay("drop", 60)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.12);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    }

    playCrack() {
      if (!this._canPlay("crack", 120)) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.11);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 1300;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);

      // Soft plop after shell crack
      const osc = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.18);
      g2.gain.setValueAtTime(0.14, t + 0.08);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g2).connect(this.ctx.destination);
      osc.start(t + 0.08);
      osc.stop(t + 0.21);
    }

    playChop() {
      if (!this._canPlay("chop", 95)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(68, t + 0.07);
      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    }

    playMix() {
      if (!this._canPlay("mix", 140)) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.14);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(420, t);
      filter.frequency.linearRampToValueAtTime(680, t + 0.12);
      filter.Q.value = 2.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    }

    playRoll() {
      if (!this._canPlay("roll", 160)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(115, t);
      osc.frequency.linearRampToValueAtTime(90, t + 0.12);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    }

    playSizzle() {
      if (!this._canPlay("sizzle", 170)) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.18);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 2600;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    }

    playBoil() {
      if (!this._canPlay("boil", 180)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      const base = 360 + Math.random() * 240;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.08);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    }

    playOvenDoor() {
      if (!this._canPlay("ovenDoor", 150)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(135, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.11);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    }

    playOvenBell() {
      if (!this._canPlay("bell", 250)) return;
      const t = this.ctx.currentTime;
      [1046.5, 1567.98].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t + idx * 0.06);
        gain.gain.setValueAtTime(0.18, t + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75 + idx * 0.1);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t + idx * 0.06);
        osc.stop(t + 0.9);
      });
    }

    playSparkle() {
      if (!this._canPlay("sparkle", 80)) return;
      const t = this.ctx.currentTime;
      const notes = [880, 1174.66, 1396.91];
      notes.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t + i * 0.045);
        gain.gain.setValueAtTime(0.09, t + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.18);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t + i * 0.045);
        osc.stop(t + i * 0.045 + 0.19);
      });
    }

    playServe() {
      if (!this._canPlay("serve", 250)) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t + i * 0.09);
        gain.gain.setValueAtTime(0.15, t + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.45);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t + i * 0.09);
        osc.stop(t + i * 0.09 + 0.46);
      });
    }

    playOops() {
      if (!this._canPlay("oops", 200)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.linearRampToValueAtTime(145, t + 0.18);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.21);
    }
  }

  NS.Audio = new SoundEngine();
})(window);
