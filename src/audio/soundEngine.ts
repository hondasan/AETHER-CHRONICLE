import type { Rarity } from '../types/card';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientStarted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private masterVolume = 0.65;
  private sfxEnabled = true;
  private ambientEnabled = true;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ambientEnabled && !this.ambientStarted) {
      this.startAmbient();
    }
  }

  public configure(opts: { masterVolume?: number; sfxEnabled?: boolean; ambientEnabled?: boolean }) {
    if (typeof opts.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(1, opts.masterVolume));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
      }
    }
    if (typeof opts.sfxEnabled === 'boolean') {
      this.sfxEnabled = opts.sfxEnabled;
    }
    if (typeof opts.ambientEnabled === 'boolean') {
      this.ambientEnabled = opts.ambientEnabled;
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(
          this.ambientEnabled ? 0.045 : 0,
          this.ctx.currentTime,
          0.18
        );
      } else if (this.ambientEnabled && this.ctx && !this.ambientStarted) {
        this.startAmbient();
      }
    }
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private startAmbient() {
    if (!this.ctx || !this.masterGain || this.ambientStarted) return;
    this.ambientStarted = true;

    const amb = this.ctx.createGain();
    amb.gain.value = this.ambientEnabled ? 0.045 : 0;
    amb.connect(this.masterGain);
    this.ambientGain = amb;

    // 蛍光灯の極微弱ハム音（60Hz + 120Hz）
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 60;
    const g1 = this.ctx.createGain();
    g1.gain.value = 0.25;
    osc1.connect(g1).connect(amb);
    osc1.start();

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 120;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.05;
    osc2.connect(g2).connect(amb);
    osc2.start();

    // クリーンな空調ノイズ（ローパス）
    if (this.noiseBuffer) {
      const air = this.ctx.createBufferSource();
      air.buffer = this.noiseBuffer;
      air.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 280;
      const ga = this.ctx.createGain();
      ga.gain.value = 0.4;
      air.connect(lp).connect(ga).connect(amb);
      air.start();
    }
  }

  private ready(): boolean {
    if (!this.sfxEnabled || !this.ctx || !this.masterGain) return false;
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  public playPackGrab() {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(3200, now + 0.09);
    bp.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(bp).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.12);
  }

  public playPackRip(intensity = 1) {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = 0.16 + 0.12 * intensity;

    // アルミ蒸着のビリッ！裂開ノイズ
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(6400, now + dur * 0.6);
    bp.frequency.exponentialRampToValueAtTime(1800, now + dur);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32 * intensity, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);

    // 爽快なアタック・クラック音
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.07);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.14 * intensity, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(og).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playCardFlick() {
    if (!this.ready() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2600, now);
    hp.frequency.exponentialRampToValueAtTime(750, now + 0.14);
    hp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(hp).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.17);
  }

  public playSellBoxAccept(value: number) {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // 査定バーコード「ピッ！」
    const beep = this.ctx.createOscillator();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(value >= 1000 ? 1568 : 1318.5, now);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.11, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    beep.connect(bg).connect(this.masterGain);
    beep.start(now);
    beep.stop(now + 0.08);

    // 換金チャイム和音
    const notes = value >= 5000 ? [1046.5, 1318.5, 1568, 2093] : [1046.5, 1568];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + 0.045 + i * 0.035;
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g).connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.26);
    });
  }

  public playPurchase() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.045;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.25);
    });
  }

  public playRarityChime(rarity: Rarity) {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const seqMap: Partial<Record<Rarity, number[]>> = {
      R: [659.25, 987.77],
      SR: [523.25, 659.25, 987.77, 1318.5],
      SSR: [523.25, 659.25, 783.99, 1046.5, 1318.5],
      UR: [440, 554.37, 659.25, 880, 1108.73, 1318.5, 1760],
      LR: [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66, 1568, 1975.53],
      SEC: [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1568],
    };

    const freqs = seqMap[rarity];
    if (!freqs) return;

    const isBig = rarity === 'UR' || rarity === 'LR' || rarity === 'SEC';
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * (isBig ? 0.075 : 0.055);
      const o = this.ctx.createOscillator();
      o.type = isBig ? 'sawtooth' : 'triangle';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = isBig ? 2600 : 4200;
      o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(isBig ? 0.09 : 0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isBig ? 0.65 : 0.35));
      o.connect(lp).connect(g).connect(this.masterGain);
      o.start(t);
      o.stop(t + (isBig ? 0.7 : 0.38));
    });
  }

  public playOmegaAlert() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // 緊急停止のクリーンな施設チャイム
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.42;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(880, t);
      o.frequency.setValueAtTime(1174.66, t + 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      o.connect(g).connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.4);
    }
  }

  public playOmegaReveal() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // 神話的コードパッド＋上昇クリスタルベル
    const chord = [130.81, 196.0, 261.63, 329.63, 392.0, 493.88, 587.33];
    chord.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, now);
      lp.frequency.exponentialRampToValueAtTime(2400, now + 1.8);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.9);
      g.gain.exponentialRampToValueAtTime(0.001, now + 4.8);
      o.connect(lp).connect(g).connect(this.masterGain);
      o.start(now);
      o.stop(now + 5.0);
    });

    const bells = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093, 2637];
    bells.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + 0.25 + i * 0.14;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      o.connect(g).connect(this.masterGain);
      o.start(t);
      o.stop(t + 1.9);
    });
  }

  public playClick() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 980;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    o.connect(g).connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.05);
  }
}

export const soundEngine = new SoundEngine();
