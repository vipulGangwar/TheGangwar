// Procedural Web Audio API sound effects (no external audio files needed)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this._buildNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(val) {
    this.muted = !!val;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _buildNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _tone(type, startFreq, endFreq, dur, gainPeak, when = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, freq, q, gainPeak, when = 0) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(q, t0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  shoot(weaponId = 'RIFLE') {
    if (this.muted || !this.ctx) return;
    if (weaponId === 'LASER') {
      this._tone('sawtooth', 980, 260, 0.11, 0.075);
      this._tone('square', 660, 180, 0.09, 0.045);
    } else if (weaponId === 'SPREAD') {
      this._noise(0.11, 900, 0.8, 0.14);
      this._tone('triangle', 320, 90, 0.09, 0.08);
    } else if (weaponId === 'FLAME') {
      this._noise(0.12, 420, 0.6, 0.085);
    } else if (weaponId === 'RAPID') {
      this._noise(0.055, 1600, 1.4, 0.09);
      this._tone('square', 460, 140, 0.05, 0.045);
    } else {
      this._noise(0.075, 1300, 1.2, 0.1);
      this._tone('square', 380, 120, 0.06, 0.05);
    }
  }

  jump() {
    this._tone('triangle', 220, 520, 0.12, 0.09);
  }

  dash() {
    this._noise(0.14, 1800, 1.1, 0.11);
    this._tone('sine', 420, 140, 0.12, 0.06);
  }

  hit() {
    this._tone('square', 190, 85, 0.055, 0.06);
    this._noise(0.05, 2200, 1.6, 0.06);
  }

  explosion(big = false) {
    const dur = big ? 0.45 : 0.24;
    this._noise(dur, big ? 280 : 480, 0.55, big ? 0.22 : 0.15);
    this._tone('sawtooth', big ? 130 : 180, 34, dur, big ? 0.16 : 0.1);
  }

  pickup() {
    this._tone('square', 440, 554, 0.09, 0.075, 0);
    this._tone('square', 554, 659, 0.09, 0.075, 0.08);
    this._tone('square', 659, 880, 0.15, 0.085, 0.16);
  }

  hurt() {
    this._tone('sawtooth', 260, 75, 0.19, 0.13);
    this._noise(0.12, 700, 0.9, 0.1);
  }

  bossAlert() {
    this._tone('sawtooth', 140, 110, 0.28, 0.12, 0);
    this._tone('sawtooth', 140, 110, 0.28, 0.12, 0.34);
    this._tone('square', 90, 62, 0.45, 0.11, 0.68);
  }

  victory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      this._tone('square', f, f * 1.01, i === 3 ? 0.42 : 0.13, 0.09, i * 0.12);
    });
  }
}

export const sfx = new SoundFX();
