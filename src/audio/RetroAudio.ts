/**
 * Retro 8-bit square-wave sound synthesizer using Web Audio API.
 * Supports GS-BASIC BEEP and SOUND frequency, duration statements.
 */

export interface SoundDevice {
  beep(): Promise<void>;
  sound(frequencyHz: number, durationTicks: number): Promise<void>;
  stop(): void;
}

const DEFAULT_BEEP_FREQ = 880;
const DEFAULT_BEEP_MS = 160;
const TICKS_PER_SECOND = 18.2;
const MAX_SOUND_MS = 10_000;

export class RetroAudio implements SoundDevice {
  private ctx: AudioContext | null = null;
  private activeOscillator: OscillatorNode | null = null;
  private activeTimer: number | null = null;
  private activeResolve: (() => void) | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async beep(): Promise<void> {
    await this.playTone(DEFAULT_BEEP_FREQ, DEFAULT_BEEP_MS);
  }

  async sound(frequencyHz: number, durationTicks: number): Promise<void> {
    if (durationTicks <= 0) {
      this.stop();
      return;
    }
    const durationMs = Math.min(
      MAX_SOUND_MS,
      Math.max(10, (durationTicks / TICKS_PER_SECOND) * 1000),
    );
    await this.playTone(frequencyHz, durationMs);
  }

  private playTone(frequencyHz: number, durationMs: number): Promise<void> {
    this.stop();

    const ctx = this.ensureContext();
    if (!ctx) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      this.activeResolve = resolve;

      if (frequencyHz > 0) {
        const clampedFreq = Math.max(37, Math.min(12000, frequencyHz));
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(clampedFreq, ctx.currentTime);

        // Soft 4ms envelope avoids harsh digital clicks
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.004);
        const endTime = ctx.currentTime + durationMs / 1000;
        gain.gain.setValueAtTime(0.12, Math.max(ctx.currentTime + 0.004, endTime - 0.008));
        gain.gain.linearRampToValueAtTime(0.0001, endTime);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(endTime + 0.01);
        this.activeOscillator = osc;
      }

      this.activeTimer = window.setTimeout(() => {
        this.activeOscillator = null;
        this.activeTimer = null;
        const done = this.activeResolve;
        this.activeResolve = null;
        done?.();
      }, durationMs);
    });
  }

  stop(): void {
    if (this.activeTimer !== null) {
      window.clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
    if (this.activeOscillator) {
      try {
        this.activeOscillator.stop();
        this.activeOscillator.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
      this.activeOscillator = null;
    }
    if (this.activeResolve) {
      const done = this.activeResolve;
      this.activeResolve = null;
      done();
    }
  }
}
