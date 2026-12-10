/**
 * Interactive retro terminal controller bridging keyboard/IME input,
 * RetroScreen (Canvas), RetroAudio (Web Audio), and BasicInterpreter.
 *
 * Uses a hidden text input element so both ASCII and Korean IME composition
 * render live onto the pixel Canvas without any visible HTML input box.
 */

import type { SoundDevice } from '../audio/RetroAudio.ts';
import { BasicInterpreter, type BasicIO } from '../basic/interpreter.ts';
import type { RetroScreen, ScreenSnapshot } from '../display/RetroScreen.ts';

type InputMode = 'prompt' | 'basic-input' | 'running';

export class RetroTerminal {
  readonly screen: RetroScreen;
  readonly interpreter: BasicInterpreter;

  private readonly inputEl: HTMLInputElement;
  private readonly audio: SoundDevice;

  private mode: InputMode = 'prompt';
  private lineSnapshot: ScreenSnapshot | null = null;
  private pendingInputResolve: ((value: string | null) => void) | null = null;
  private isComposing = false;

  private readonly history: string[] = [];
  private historyIndex = -1;
  private historyDraft = '';

  constructor(
    screen: RetroScreen,
    audio: SoundDevice,
    focusContainer: HTMLElement,
    inputEl: HTMLInputElement,
  ) {
    this.screen = screen;
    this.audio = audio;
    this.inputEl = inputEl;

    const io: BasicIO = {
      print: (text) => this.screen.print(text),
      println: (text = '') => this.screen.println(text),
      advancePrintZone: () => this.screen.advancePrintZone(),
      getCursorCol: () => this.screen.getCursorCol(),
      cls: () => this.screen.cls(),
      setScreenMode: (mode) => this.screen.setScreenMode(mode),
      setColorIndex: (fg, bg) => this.screen.setColorIndex(fg, bg),
      pset: (x, y, color) => this.screen.pset(x, y, color),
      line: (x1, y1, x2, y2, color, boxMode) =>
        this.screen.line(x1, y1, x2, y2, color, boxMode),
      beep: () => this.audio.beep(),
      sound: (freq, dur) => this.audio.sound(freq, dur),
      stopSound: () => this.audio.stop(),
      readLine: () => this.requestBasicInput(),
    };

    this.interpreter = new BasicInterpreter(io);

    this.bindEvents(focusContainer);
  }

  boot(): void {
    this.screen.cls();
    this.screen.println('GS-BASIC V1.0 By Microsoft(c)');
    this.screen.println('15237 Bytes user memory');
    this.screen.println('Ready');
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
      // Wait briefly for running loop to unwind cleanly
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

  private bindEvents(focusContainer: HTMLElement): void {
    focusContainer.addEventListener('click', () => {
      this.focus();
    });

    window.addEventListener('keydown', (e) => {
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

    // At Ready prompt: cancel current typed input cleanly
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
