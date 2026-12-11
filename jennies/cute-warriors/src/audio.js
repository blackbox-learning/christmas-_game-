(function (global) {
  "use strict";
  const NS = (global.CuteWarriors = global.CuteWarriors || {});

  class BattleAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.volume = 0.65;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.bgmPlaying = false;
    }

    init() {
      if (!this.ctx) {
        const Ctx = global.AudioContext || global.webkitAudioContext;
        if (Ctx) {
          this.ctx = new Ctx();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : this.volume;
          this.master.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
      }
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.master && this.ctx && !this.muted) {
        this.master.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      }
    }

    _ok() {
      if (this.muted) return false;
      this.init();
      return !!this.ctx;
    }

    _noise(sec) {
      const len = Math.floor(this.ctx.sampleRate * sec);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      return buf;
    }

    playSwing(heavy) {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      const dur = heavy ? 0.22 : 0.13;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noise(dur);
      const f = this.ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.setValueAtTime(heavy ? 650 : 1200, t);
      f.frequency.exponentialRampToValueAtTime(heavy ? 240 : 420, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(heavy ? 0.24 : 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(this.master);
      src.start(t);
    }

    playHit(heavy) {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = heavy ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(heavy ? 180 : 260, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
      g.gain.setValueAtTime(heavy ? 0.34 : 0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    playClash() {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      [1180, 1760].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.85, t + 0.22);
        g.gain.setValueAtTime(0.16 - i * 0.04, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g).connect(this.master);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    }

    playJump(isDouble) {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(isDouble ? 360 : 250, t);
      osc.frequency.exponentialRampToValueAtTime(isDouble ? 690 : 520, t + 0.14);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    playDodge() {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noise(0.15);
      const f = this.ctx.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 1400;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      src.connect(f).connect(g).connect(this.master);
      src.start(t);
    }

    playSpecial() {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t + i * 0.04);
        osc.frequency.exponentialRampToValueAtTime(f * 1.4, t + i * 0.04 + 0.22);
        g.gain.setValueAtTime(0.16, t + i * 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.04 + 0.25);
        osc.connect(g).connect(this.master);
        osc.start(t + i * 0.04);
        osc.stop(t + i * 0.04 + 0.26);
      });
    }

    playSelect() {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, t);
      osc.frequency.setValueAtTime(880, t + 0.06);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.19);
    }

    playVictory() {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t + i * 0.11);
        g.gain.setValueAtTime(0.18, t + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.45);
        osc.connect(g).connect(this.master);
        osc.start(t + i * 0.11);
        osc.stop(t + i * 0.11 + 0.46);
      });
    }

    playDefeat() {
      if (!this._ok()) return;
      const t = this.ctx.currentTime;
      [392, 349.23, 311.13, 261.63].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f, t + i * 0.14);
        g.gain.setValueAtTime(0.1, t + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.35);
        osc.connect(g).connect(this.master);
        osc.start(t + i * 0.14);
        osc.stop(t + i * 0.14 + 0.36);
      });
    }

    startBattleMusic() {
      this.stopBattleMusic();
      this.init();
      this.bgmPlaying = true;
      // Energetic fantasy battle arpeggio pattern (D minor / F major heroic)
      const melody = [293.66, 349.23, 440, 523.25, 440, 349.23, 392, 440, 293.66, 349.23, 440, 587.33, 523.25, 440, 392, 329.63];
      const bass = [146.83, 146.83, 174.61, 174.61, 196, 196, 164.81, 164.81];
      this.bgmStep = 0;
      this.bgmTimer = setInterval(() => {
        if (!this.bgmPlaying || this.muted || !this.ctx || !this.master) return;
        const t = this.ctx.currentTime;
        const mFreq = melody[this.bgmStep % melody.length];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(mFreq, t);
        g.gain.setValueAtTime(0.045, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
        osc.connect(g).connect(this.master);
        osc.start(t);
        osc.stop(t + 0.18);

        if (this.bgmStep % 2 === 0) {
          const bFreq = bass[Math.floor(this.bgmStep / 2) % bass.length];
          const bOsc = this.ctx.createOscillator();
          const bG = this.ctx.createGain();
          bOsc.type = "sine";
          bOsc.frequency.setValueAtTime(bFreq, t);
          bG.gain.setValueAtTime(0.06, t);
          bG.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          bOsc.connect(bG).connect(this.master);
          bOsc.start(t);
          bOsc.stop(t + 0.29);
        }
        this.bgmStep++;
      }, 190);
    }

    stopBattleMusic() {
      this.bgmPlaying = false;
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
  }

  NS.Audio = new BattleAudio();
})(window);
