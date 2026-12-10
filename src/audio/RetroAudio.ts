/**
 * Retro 8-bit AY-3-8910 compatible PSG sound engine using Web Audio API.
 *
 * Supports:
 * - BEEP: classic short square-wave alert tone
 * - SOUND reg, val: direct AY-3-8910 register control (3 tone channels + mixer + volume)
 * - PLAY "mml1"[, "mml2"[, "mml3"]]: 3-voice MML music macro playback
 */

export interface SoundDevice {
  beep(): Promise<void>;
  soundPsg(register: number, value: number): void;
  play(channels: readonly string[]): Promise<void>;
  stop(): void;
}

const DEFAULT_BEEP_FREQ = 880;
const DEFAULT_BEEP_MS = 160;
// AY-3-8910 PSG clock / 16 (1.7897725 MHz / 16)
const PSG_BASE_CLOCK = 111_860.8;

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

interface MmlEvent {
  readonly freqHz: number; // 0 = rest
  readonly durationSec: number;
  readonly volume: number; // 0..15
}

export function parseMml(source: string): MmlEvent[] {
  const events: MmlEvent[] = [];
  const s = source.toUpperCase();
  let i = 0;
  let octave = 4;
  let defaultLength = 4;
  let tempo = 120;
  let volume = 10;

  const readNumber = (): number | null => {
    const start = i;
    while (i < s.length && s[i] >= '0' && s[i] <= '9') {
      i++;
    }
    if (i === start) return null;
    return Number.parseInt(s.slice(start, i), 10);
  };

  const applyDots = (baseSec: number): number => {
    let total = baseSec;
    let add = baseSec / 2;
    while (i < s.length && s[i] === '.') {
      total += add;
      add /= 2;
      i++;
    }
    return total;
  };

  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i++;
      continue;
    }

    if (ch === 'O') {
      i++;
      const n = readNumber();
      if (n !== null) {
        octave = Math.max(1, Math.min(8, n));
      }
      continue;
    }

    if (ch === '>') {
      octave = Math.min(8, octave + 1);
      i++;
      continue;
    }

    if (ch === '<') {
      octave = Math.max(1, octave - 1);
      i++;
      continue;
    }

    if (ch === 'L') {
      i++;
      const n = readNumber();
      if (n !== null && n >= 1 && n <= 64) {
        defaultLength = n;
      }
      continue;
    }

    if (ch === 'T') {
      i++;
      const n = readNumber();
      if (n !== null) {
        tempo = Math.max(32, Math.min(255, n));
      }
      continue;
    }

    if (ch === 'V') {
      i++;
      const n = readNumber();
      if (n !== null) {
        volume = Math.max(0, Math.min(15, n));
      }
      continue;
    }

    if (ch === 'R' || ch === 'P') {
      i++;
      const len = readNumber() ?? defaultLength;
      const clampedLen = Math.max(1, Math.min(64, len));
      const baseSec = (240 / tempo) / clampedLen;
      events.push({
        freqHz: 0,
        durationSec: applyDots(baseSec),
        volume: 0,
      });
      continue;
    }

    if (ch === 'N') {
      i++;
      const noteNum = readNumber() ?? 0;
      const baseSec = (240 / tempo) / defaultLength;
      const durationSec = applyDots(baseSec);
      if (noteNum <= 0) {
        events.push({ freqHz: 0, durationSec, volume: 0 });
      } else {
        // N1 = C1 (MIDI 24), N45 = A4 (440Hz)
        const midi = noteNum + 23;
        const freqHz = 440 * Math.pow(2, (midi - 69) / 12);
        events.push({ freqHz, durationSec, volume });
      }
      continue;
    }

    if (ch in NOTE_SEMITONES) {
      i++;
      let semitone = NOTE_SEMITONES[ch];
      if (i < s.length && (s[i] === '#' || s[i] === '+')) {
        semitone++;
        i++;
      } else if (i < s.length && s[i] === '-') {
        semitone--;
        i++;
      }
      const len = readNumber() ?? defaultLength;
      const clampedLen = Math.max(1, Math.min(64, len));
      const baseSec = (240 / tempo) / clampedLen;
      const durationSec = applyDots(baseSec);
      const midi = (octave + 1) * 12 + semitone;
      const freqHz = 440 * Math.pow(2, (midi - 69) / 12);
      events.push({ freqHz, durationSec, volume });
      continue;
    }

    // Skip unrecognized MML characters gracefully
    i++;
  }

  return events;
}

interface PsgChannelNode {
  osc: OscillatorNode;
  gain: GainNode;
}

export class RetroAudio implements SoundDevice {
  private ctx: AudioContext | null = null;
  private readonly psgRegs = new Uint8Array(16);
  private readonly psgNodes: (PsgChannelNode | null)[] = [null, null, null];

  private scheduledNodes: OscillatorNode[] = [];
  private activeTimer: number | null = null;
  private activeResolve: (() => void) | null = null;

  constructor() {
    // AY-3-8910 default mixer: all tone/noise channels disabled (bits = 1)
    this.psgRegs[7] = 0x3f;
  }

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
    this.stopScheduled();
    const ctx = this.ensureContext();
    if (!ctx) return;

    return new Promise<void>((resolve) => {
      this.activeResolve = resolve;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(DEFAULT_BEEP_FREQ, ctx.currentTime);

      const durSec = DEFAULT_BEEP_MS / 1000;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 0.004);
      gain.gain.setValueAtTime(0.11, ctx.currentTime + durSec - 0.008);
      gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + durSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durSec + 0.01);
      this.scheduledNodes.push(osc);

      this.activeTimer = window.setTimeout(() => {
        this.finishScheduled();
      }, DEFAULT_BEEP_MS);
    });
  }

  /**
   * AY-3-8910 PSG register write (SOUND register, value).
   * - R0/R1: Channel A 12-bit tone period
   * - R2/R3: Channel B 12-bit tone period
   * - R4/R5: Channel C 12-bit tone period
   * - R7:    Mixer control (bit 0/1/2 = 0 enables tone A/B/C)
   * - R8-R10: Channel A/B/C volume (0..15)
   */
  soundPsg(register: number, value: number): void {
    const reg = register & 0x0f;
    this.psgRegs[reg] = value & 0xff;
    this.updatePsgChannels();
  }

  private updatePsgChannels(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const mixer = this.psgRegs[7];
    for (let ch = 0; ch < 3; ch++) {
      const fine = this.psgRegs[ch * 2];
      const coarse = this.psgRegs[ch * 2 + 1] & 0x0f;
      const period = fine | (coarse << 8);
      const toneEnabled = (mixer & (1 << ch)) === 0;
      const volLevel = this.psgRegs[8 + ch] & 0x0f;

      if (!toneEnabled || period === 0 || volLevel === 0) {
        this.stopPsgChannel(ch);
        continue;
      }

      const freq = Math.max(27, Math.min(14000, PSG_BASE_CLOCK / period));
      const amp = 0.015 * Math.pow(1.18, volLevel);

      let node = this.psgNodes[ch];
      if (!node) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(amp, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        node = { osc, gain };
        this.psgNodes[ch] = node;
      } else {
        node.osc.frequency.setValueAtTime(freq, ctx.currentTime);
        node.gain.gain.setValueAtTime(amp, ctx.currentTime);
      }
    }
  }

  private stopPsgChannel(ch: number): void {
    const node = this.psgNodes[ch];
    if (!node) return;
    try {
      node.osc.stop();
      node.osc.disconnect();
      node.gain.disconnect();
    } catch {
      // Ignore already stopped oscillator
    }
    this.psgNodes[ch] = null;
  }

  async play(channels: readonly string[]): Promise<void> {
    this.stopScheduled();
    const parsed = channels.slice(0, 3).map((ch) => parseMml(ch));
    const totalSec = parsed.reduce((maxSec, events) => {
      const chSec = events.reduce((sum, ev) => sum + ev.durationSec, 0);
      return Math.max(maxSec, chSec);
    }, 0);

    if (totalSec <= 0) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + 0.015;

    for (const events of parsed) {
      let t = startTime;
      for (const ev of events) {
        if (ev.freqHz > 0 && ev.volume > 0) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(
            Math.max(27, Math.min(14000, ev.freqHz)),
            t,
          );

          const amp = (ev.volume / 15) * 0.09;
          const gateEnd = t + Math.max(0.015, ev.durationSec * 0.9);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(amp, t + 0.005);
          gain.gain.setValueAtTime(amp, Math.max(t + 0.005, gateEnd - 0.008));
          gain.gain.linearRampToValueAtTime(0.0001, gateEnd);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(gateEnd + 0.01);
          this.scheduledNodes.push(osc);
        }
        t += ev.durationSec;
      }
    }

    return new Promise<void>((resolve) => {
      this.activeResolve = resolve;
      this.activeTimer = window.setTimeout(
        () => this.finishScheduled(),
        Math.ceil(totalSec * 1000) + 30,
      );
    });
  }

  private finishScheduled(): void {
    this.activeTimer = null;
    this.scheduledNodes = [];
    const done = this.activeResolve;
    this.activeResolve = null;
    done?.();
  }

  private stopScheduled(): void {
    if (this.activeTimer !== null) {
      window.clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
    for (const osc of this.scheduledNodes) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillator
      }
    }
    this.scheduledNodes = [];
    if (this.activeResolve) {
      const done = this.activeResolve;
      this.activeResolve = null;
      done();
    }
  }

  stop(): void {
    this.stopScheduled();
    for (let ch = 0; ch < 3; ch++) {
      this.stopPsgChannel(ch);
    }
    this.psgRegs[7] = 0x3f;
    this.psgRegs[8] = 0;
    this.psgRegs[9] = 0;
    this.psgRegs[10] = 0;
  }
}
