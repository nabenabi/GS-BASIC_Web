/**
 * Interactive retro terminal controller bridging keyboard/IME input,
 * RetroScreen (Canvas + bottom FC-100 reverse-video function key bar),
 * RetroAudio (Web Audio), virtual cassette storage, and BasicInterpreter.
 *
 * Uses a hidden text input element so both ASCII and Korean IME composition
 * render live onto the pixel Canvas without any visible HTML input box.
 */

import type { SoundDevice } from '../audio/RetroAudio.ts';
import { BasicInterpreter, type BasicIO } from '../basic/interpreter.ts';
import type { RetroScreen, ScreenSnapshot } from '../display/RetroScreen.ts';

type InputMode = 'prompt' | 'basic-input' | 'running';

const TAPE_STORAGE_PREFIX = 'gs-basic-tape:';

/**
 * Default GoldStar FC-100 function keys (Bank 1: F1-F5, Bank 2: Shift+F1-F5 / F6-F10).
 * Trailing '\r' indicates immediate submission upon keypress (classic MS/GS-BASIC behavior).
 */
const DEFAULT_FUNCTION_KEYS: readonly string[] = [
  // Bank 1 -> [1] [CLOAD] [SCREE] [GOTO ] [GOSUB] [LIST ]
  'CLOAD "',
  'SCREEN ',
  'GOTO ',
  'GOSUB ',
  'LIST\r',
  // Bank 2 -> [2] [CSAVE] [COLOR] [RUN  ] [CONT ] [CLS  ]
  'CSAVE "',
  'COLOR ',
  'RUN\r',
  'CONT\r',
  'CLS\r',
];

function formatKeyBarLabel(value: string): string {
  return value.replace(/[\r\n]/g, '').slice(0, 5).padEnd(5, ' ');
}

export class RetroTerminal {
  readonly screen: RetroScreen;
  readonly interpreter: BasicInterpreter;

  private readonly canvas: HTMLCanvasElement;
  private readonly inputEl: HTMLInputElement;
  private readonly audio: SoundDevice;

  private mode: InputMode = 'prompt';
  private lineSnapshot: ScreenSnapshot | null = null;
  private pendingInputResolve: ((value: string | null) => void) | null = null;
  private isComposing = false;

  private readonly history: string[] = [];
  private historyIndex = -1;
  private historyDraft = '';

  private readonly functionKeys: string[] = [...DEFAULT_FUNCTION_KEYS];
  private baseBank: 1 | 2 = 1;
  private shiftHeld = false;

  private autoNextLine: number | null = null;
  private autoStep = 10;

  constructor(
    screen: RetroScreen,
    audio: SoundDevice,
    focusContainer: HTMLElement,
    canvas: HTMLCanvasElement,
    inputEl: HTMLInputElement,
  ) {
    this.screen = screen;
    this.audio = audio;
    this.canvas = canvas;
    this.inputEl = inputEl;

    const io: BasicIO = {
      print: (text) => this.screen.print(text),
      println: (text = '') => this.screen.println(text),
      advancePrintZone: () => this.screen.advancePrintZone(),
      getCursorCol: () => this.screen.getCursorCol(),
      cls: () => this.screen.cls(),
      locate: (col, row) => this.screen.setCursor(col, row),
      setScreenMode: (mode) => this.screen.setScreenMode(mode),
      setColorIndex: (fg, bg) => this.screen.setColorIndex(fg, bg),
      pset: (x, y, color) => this.screen.pset(x, y, color),
      line: (x1, y1, x2, y2, color, boxMode) =>
        this.screen.line(x1, y1, x2, y2, color, boxMode),
      beep: () => this.audio.beep(),
      soundPsg: (reg, val) => this.audio.soundPsg(reg, val),
      play: (channels) => this.audio.play(channels),
      stopSound: () => this.audio.stop(),
      readLine: () => this.requestBasicInput(),
      setKeyBarVisible: (visible) => {
        this.screen.setFunctionKeyBar({ visible });
      },
      setFunctionKey: (keyNumber, text) => {
        if (keyNumber >= 1 && keyNumber <= 10) {
          this.functionKeys[keyNumber - 1] = text;
          this.syncFunctionBar();
        }
      },
      getFunctionKeys: () => [...this.functionKeys],
      saveTape: (name, lines) => {
        try {
          window.localStorage.setItem(
            `${TAPE_STORAGE_PREFIX}${name.toUpperCase()}`,
            JSON.stringify(lines),
          );
        } catch {
          // Ignore storage quota errors cleanly
        }
      },
      loadTape: (name) => {
        try {
          const raw = window.localStorage.getItem(
            `${TAPE_STORAGE_PREFIX}${name.toUpperCase()}`,
          );
          if (!raw) return null;
          const parsed: unknown = JSON.parse(raw);
          return Array.isArray(parsed)
            ? parsed.filter((v): v is string => typeof v === 'string')
            : null;
        } catch {
          return null;
        }
      },
      enterAutoMode: (startLine, step) => {
        this.autoNextLine = startLine;
        this.autoStep = step;
      },
    };

    this.interpreter = new BasicInterpreter(io);
    this.syncFunctionBar();
    this.bindEvents(focusContainer);
  }

  private getActiveBank(): 1 | 2 {
    if (!this.shiftHeld) return this.baseBank;
    return this.baseBank === 1 ? 2 : 1;
  }

  private syncFunctionBar(): void {
    const bank = this.getActiveBank();
    const offset = bank === 1 ? 0 : 5;
    const labels: [string, string, string, string, string] = [
      formatKeyBarLabel(this.functionKeys[offset]),
      formatKeyBarLabel(this.functionKeys[offset + 1]),
      formatKeyBarLabel(this.functionKeys[offset + 2]),
      formatKeyBarLabel(this.functionKeys[offset + 3]),
      formatKeyBarLabel(this.functionKeys[offset + 4]),
    ];
    this.screen.setFunctionKeyBar({ bank, labels });
  }

  toggleFunctionBank(): void {
    this.baseBank = this.baseBank === 1 ? 2 : 1;
    this.syncFunctionBar();
  }

  async triggerFunctionKey(slotIndex: number, bankOverride?: 1 | 2): Promise<void> {
    if (this.mode === 'running') {
      this.focus();
      return;
    }
    const bank = bankOverride ?? this.getActiveBank();
    const keyIndex = (bank === 1 ? 0 : 5) + slotIndex;
    const raw = this.functionKeys[keyIndex];
    if (!raw) return;

    const autoSubmit = raw.endsWith('\r') || raw.endsWith('\n');
    const text = raw.replace(/[\r\n]+$/, '');

    if (autoSubmit && this.inputEl.value.length === 0 && this.mode === 'prompt') {
      await this.runCommand(text);
      return;
    }

    this.insertText(text);
    if (autoSubmit) {
      await this.commitCurrentLine();
    }
  }

  boot(): void {
    this.screen.cls();
    this.screen.println('GS-BASIC V1.0 By Microsoft(c)');
    this.screen.println('15237 Bytes user memory');
    this.screen.println('Ready');
    this.syncFunctionBar();
    this.screen.startCursorBlink();
    this.beginPromptLine();
    this.focus();
  }

  focus(): void {
    this.inputEl.focus({ preventScroll: true });
  }

  /**
   * Programmatically feeds lines (e.g., from multi-line paste or example loader).
   */
  async executeLines(lines: readonly string[]): Promise<void> {
    for (const raw of lines) {
      const line = raw.replace(/\r$/, '');
      if (this.mode !== 'prompt') break;
      this.inputEl.value = line;
      this.redrawCurrentInput();
      await this.commitCurrentLine();
    }
  }

  /**
   * Inserts a one-key BASIC keyword snippet at the current prompt or INPUT line.
   */
  insertText(snippet: string): void {
    if (this.mode === 'running') {
      this.focus();
      return;
    }
    const start = this.inputEl.selectionStart ?? this.inputEl.value.length;
    const end = this.inputEl.selectionEnd ?? this.inputEl.value.length;
    const before = this.inputEl.value.slice(0, start);
    const after = this.inputEl.value.slice(end);
    this.inputEl.value = before + snippet + after;
    const nextPos = start + snippet.length;
    this.inputEl.setSelectionRange(nextPos, nextPos);
    this.redrawCurrentInput();
    this.focus();
  }

  /**
   * Immediately submits a direct-mode system command (e.g. RUN, LIST, CLS, NEW, CONT).
   */
  async runCommand(command: string): Promise<void> {
    if (this.mode !== 'prompt') {
      this.focus();
      return;
    }
    this.inputEl.value = command;
    this.redrawCurrentInput();
    await this.commitCurrentLine();
  }

  /**
   * Loads a BASIC program into memory cleanly and optionally runs it immediately.
   */
  async loadProgram(lines: readonly string[], autoRun = true): Promise<void> {
    if (this.mode !== 'prompt') {
      this.triggerBreak();
      await new Promise((resolve) => window.setTimeout(resolve, 20));
    }

    if (this.mode !== 'prompt') return;

    this.interpreter.store.clear();
    this.screen.cls();
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (trimmed.length === 0) continue;
      await this.interpreter.submitLine(trimmed);
    }

    if (autoRun) {
      this.screen.println('RUN');
      this.mode = 'running';
      this.screen.setCursorVisible(false);
      await this.interpreter.submitLine('RUN');
      if (this.screen.getCursorCol() !== 0) {
        this.screen.println('');
      }
      this.screen.println('Ready');
      this.beginPromptLine();
    } else {
      await this.interpreter.submitLine('LIST');
      this.screen.println('Ready');
      this.beginPromptLine();
    }
    this.focus();
  }

  /**
   * Simulates pressing the hardware RESET button on the FC-100.
   */
  reset(): void {
    if (this.mode !== 'prompt') {
      this.triggerBreak();
    }
    this.audio.stop();
    this.interpreter.store.clear();
    for (let i = 0; i < DEFAULT_FUNCTION_KEYS.length; i++) {
      this.functionKeys[i] = DEFAULT_FUNCTION_KEYS[i];
    }
    this.baseBank = 1;
    this.shiftHeld = false;
    this.autoNextLine = null;
    this.autoStep = 10;
    this.screen.setFunctionKeyBar({ visible: true });
    this.screen.setScreenMode(1);
    this.boot();
  }

  /**
   * Triggers a user Break (equivalent to Ctrl+C / ESC).
   */
  breakExecution(): void {
    this.triggerBreak();
    this.focus();
  }

  private getCanvasPoint(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * this.screen.width;
    const y = ((e.clientY - rect.top) / rect.height) * this.screen.height;
    return { x, y };
  }

  private handleFunctionKeyEvent(e: KeyboardEvent): boolean {
    const match = e.key.match(/^F(\d+)$/);
    if (!match) return false;
    const num = Number.parseInt(match[1], 10);
    if (num < 1 || num > 10) return false;

    e.preventDefault();
    if (num <= 5) {
      void this.triggerFunctionKey(num - 1);
    } else {
      void this.triggerFunctionKey(num - 6, 2);
    }
    return true;
  }

  private bindEvents(focusContainer: HTMLElement): void {
    focusContainer.addEventListener('click', () => {
      this.focus();
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const pt = this.getCanvasPoint(e);
      const hit = this.screen.hitTestFunctionBar(pt.x, pt.y);
      this.canvas.style.cursor = hit ? 'pointer' : 'text';
    });

    this.canvas.addEventListener('mousedown', (e) => {
      const pt = this.getCanvasPoint(e);
      const hit = this.screen.hitTestFunctionBar(pt.x, pt.y);
      if (!hit) return;
      e.preventDefault();
      if (hit.kind === 'bank') {
        this.toggleFunctionBank();
      } else {
        void this.triggerFunctionKey(hit.index);
      }
      this.focus();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Shift' && !this.shiftHeld) {
        this.shiftHeld = true;
        this.syncFunctionBar();
      }

      if (this.handleFunctionKeyEvent(e)) {
        return;
      }

      // Allow Ctrl+C or Escape to break a running program even if input lost focus
      if (
        (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'c')) &&
        (this.mode === 'running' || this.mode === 'basic-input')
      ) {
        e.preventDefault();
        this.triggerBreak();
        return;
      }

      if (
        document.activeElement !== this.inputEl &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key.length === 1
      ) {
        this.focus();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift' && this.shiftHeld) {
        this.shiftHeld = false;
        this.syncFunctionBar();
      }
    });

    window.addEventListener('blur', () => {
      if (this.shiftHeld) {
        this.shiftHeld = false;
        this.syncFunctionBar();
      }
    });

    this.inputEl.addEventListener('compositionstart', () => {
      this.isComposing = true;
    });

    this.inputEl.addEventListener('compositionupdate', () => {
      this.redrawCurrentInput();
    });

    this.inputEl.addEventListener('compositionend', () => {
      this.isComposing = false;
      this.redrawCurrentInput();
    });

    this.inputEl.addEventListener('input', () => {
      this.redrawCurrentInput();
    });

    this.inputEl.addEventListener('paste', (e) => {
      if (this.mode !== 'prompt') return;
      const pasted = e.clipboardData?.getData('text');
      if (!pasted || !pasted.includes('\n')) return;

      e.preventDefault();
      const lines = pasted.split(/\r?\n/).filter((l) => l.trim().length > 0);
      void this.executeLines(lines);
    });

    this.inputEl.addEventListener('keydown', (e) => {
      if (e.isComposing || this.isComposing) return;

      if (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'c')) {
        e.preventDefault();
        this.triggerBreak();
        return;
      }

      if (this.mode === 'running') {
        e.preventDefault();
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        void this.commitCurrentLine();
        return;
      }

      if (this.mode === 'prompt' && e.key === 'ArrowUp') {
        e.preventDefault();
        this.navigateHistory(-1);
        return;
      }

      if (this.mode === 'prompt' && e.key === 'ArrowDown') {
        e.preventDefault();
        this.navigateHistory(1);
        return;
      }
    });
  }

  private beginPromptLine(): void {
    this.mode = 'prompt';
    this.inputEl.value = '';
    this.historyIndex = -1;
    this.historyDraft = '';
    if (this.autoNextLine !== null) {
      const marker = this.interpreter.store.hasLine(this.autoNextLine) ? '*' : ' ';
      this.screen.print(`${this.autoNextLine}${marker}`);
    }
    this.lineSnapshot = this.screen.snapshot();
    this.screen.setCursorVisible(true);
    this.screen.resetCursorBlink();
  }

  private requestBasicInput(): Promise<string | null> {
    this.mode = 'basic-input';
    this.inputEl.value = '';
    this.lineSnapshot = this.screen.snapshot();
    this.screen.setCursorVisible(true);
    this.screen.resetCursorBlink();
    this.focus();

    return new Promise<string | null>((resolve) => {
      this.pendingInputResolve = resolve;
    });
  }

  private redrawCurrentInput(): void {
    if (this.mode === 'running' || !this.lineSnapshot) return;
    this.screen.restore(this.lineSnapshot);
    if (this.inputEl.value.length > 0) {
      this.screen.print(this.inputEl.value);
    }
    this.screen.resetCursorBlink();
  }

  private navigateHistory(delta: -1 | 1): void {
    if (this.history.length === 0) return;

    if (this.historyIndex === -1) {
      if (delta === 1) return;
      this.historyDraft = this.inputEl.value;
      this.historyIndex = this.history.length - 1;
    } else {
      const nextIdx = this.historyIndex + delta;
      if (nextIdx < 0) {
        this.historyIndex = 0;
      } else if (nextIdx >= this.history.length) {
        this.historyIndex = -1;
        this.inputEl.value = this.historyDraft;
        this.redrawCurrentInput();
        return;
      } else {
        this.historyIndex = nextIdx;
      }
    }

    this.inputEl.value = this.history[this.historyIndex];
    this.redrawCurrentInput();
  }

  private triggerBreak(): void {
    if (this.mode === 'basic-input' && this.pendingInputResolve) {
      const resolve = this.pendingInputResolve;
      this.pendingInputResolve = null;
      this.lineSnapshot = null;
      this.inputEl.value = '';
      this.screen.println('');
      this.mode = 'running';
      this.interpreter.requestBreak();
      resolve(null);
      return;
    }

    if (this.mode === 'running') {
      this.interpreter.requestBreak();
      return;
    }

    // At Ready or AUTO prompt: exit AUTO mode or cancel typed input cleanly
    this.autoNextLine = null;
    this.lineSnapshot = null;
    this.inputEl.value = '';
    this.screen.println('');
    this.screen.println('Ready');
    this.beginPromptLine();
  }

  private async commitCurrentLine(): Promise<void> {
    const text = this.inputEl.value;
    this.redrawCurrentInput();
    this.screen.println('');
    this.inputEl.value = '';
    this.lineSnapshot = null;

    if (this.mode === 'basic-input' && this.pendingInputResolve) {
      const resolve = this.pendingInputResolve;
      this.pendingInputResolve = null;
      this.mode = 'running';
      resolve(text);
      return;
    }

    if (this.autoNextLine !== null) {
      const currentLineNum = this.autoNextLine;
      if (text.trim().length > 0) {
        this.interpreter.store.setLine(currentLineNum, text);
      }
      const nextNum = currentLineNum + this.autoStep;
      if (nextNum > 65529) {
        this.autoNextLine = null;
        this.screen.println('Ready');
      } else {
        this.autoNextLine = nextNum;
      }
      this.beginPromptLine();
      this.focus();
      return;
    }

    if (text.trim().length > 0) {
      if (this.history[this.history.length - 1] !== text) {
        this.history.push(text);
      }
    }

    this.mode = 'running';
    this.screen.setCursorVisible(false);

    const shouldPrintReady = await this.interpreter.submitLine(text);

    if (shouldPrintReady) {
      if (this.screen.getCursorCol() !== 0) {
        this.screen.println('');
      }
      this.screen.println('Ready');
    }

    this.beginPromptLine();
    this.focus();
  }
}
