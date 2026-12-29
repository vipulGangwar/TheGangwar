import { WeaponId } from './types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = this.ctx.sampleRate * 0.6;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, delay = 0): void {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, freq: number, q: number, peak: number, delay = 0): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(q, t0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  public shoot(weapon: WeaponId): void {
    if (weapon === 'shotgun') {
      this.noise(0.16, 650, 0.7, 0.22);
      this.tone('triangle', 220, 58, 0.14, 0.12);
    } else if (weapon === 'sniper') {
      this.noise(0.2, 1100, 0.9, 0.24);
      this.tone('sawtooth', 480, 62, 0.18, 0.11);
    } else if (weapon === 'rocket') {
      this.noise(0.32, 420, 0.6, 0.2);
      this.tone('sawtooth', 180, 55, 0.26, 0.1);
    } else if (weapon === 'laser') {
      this.tone('sawtooth', 1120, 290, 0.12, 0.08);
      this.tone('square', 780, 200, 0.09, 0.05);
    } else {
      this.noise(0.075, 1380, 1.3, 0.12);
      this.tone('square', 340, 105, 0.06, 0.05);
    }
  }

  public explosion(big = false): void {
    const dur = big ? 0.58 : 0.34;
    this.noise(dur, big ? 210 : 340, 0.5, big ? 0.28 : 0.2);
    this.tone('sawtooth', big ? 115 : 155, 28, dur, big ? 0.18 : 0.12);
  }

  public reload(): void {
    this.tone('square', 520, 640, 0.05, 0.04, 0);
    this.tone('square', 720, 920, 0.06, 0.045, 0.14);
  }

  public hit(): void {
    this.noise(0.04, 2400, 1.8, 0.07);
    this.tone('triangle', 220, 90, 0.045, 0.04);
  }

  public hurt(): void {
    this.tone('sawtooth', 220, 64, 0.2, 0.12);
    this.noise(0.1, 600, 1.0, 0.1);
  }

  public jump(): void {
    this.tone('triangle', 190, 380, 0.09, 0.06);
  }

  public checkpoint(): void {
    this.tone('square', 440, 660, 0.1, 0.06, 0);
    this.tone('square', 660, 880, 0.14, 0.06, 0.1);
  }

  public victory(): void {
    [523, 659, 784, 1046].forEach((f, i) => {
      this.tone('square', f, f * 1.01, i === 3 ? 0.42 : 0.13, 0.08, i * 0.12);
    });
  }
}
