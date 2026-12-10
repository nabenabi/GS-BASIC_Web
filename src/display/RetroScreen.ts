/**
 * Retro pixel-framebuffer display built on HTML5 Canvas (320x240, 40x15 text grid).
 *
 * Renders embedded 8x16 ASCII and 16x16 Hangul bitmaps directly into an ImageData
 * pixel buffer with zero browser font smoothing, and exposes pixel primitives
 * ready for GS-BASIC text and graphics commands (CLS, PRINT, COLOR, PSET, LINE).
 */

import { CELL_HEIGHT, CELL_WIDTH, getBitmapGlyph } from '../font/bitmapFont.ts';

export interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export const DEFAULT_PALETTE = {
  background: { r: 10, g: 30, b: 19 } as RgbColor,
  foreground: { r: 108, g: 255, b: 156 } as RgbColor,
  dim: { r: 58, g: 168, b: 98 } as RgbColor,
  accent: { r: 192, g: 255, b: 140 } as RgbColor,
} as const;

export const SCREEN_COLS = 40;
export const SCREEN_ROWS = 15;
export const SCREEN_WIDTH = SCREEN_COLS * CELL_WIDTH; // 320
export const SCREEN_HEIGHT = SCREEN_ROWS * CELL_HEIGHT; // 240

export class RetroScreen {
  readonly width = SCREEN_WIDTH;
  readonly height = SCREEN_HEIGHT;
  readonly cols = SCREEN_COLS;
  readonly rows = SCREEN_ROWS;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly imageData: ImageData;
  private readonly pixels: Uint8ClampedArray;
  private readonly displayBuffer: ImageData;

  private cursorCol = 0;
  private cursorRow = 0;
  private cursorVisible = true;
  private cursorBlinkOn = true;
  private blinkTimerId: number | null = null;

  private fgColor: RgbColor = DEFAULT_PALETTE.foreground;
  private bgColor: RgbColor = DEFAULT_PALETTE.background;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = this.width;
    canvas.height = this.height;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Failed to initialize 2D canvas context');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    this.imageData = ctx.createImageData(this.width, this.height);
    this.pixels = this.imageData.data;
    this.displayBuffer = ctx.createImageData(this.width, this.height);

    this.cls();
  }

  setColors(fg: RgbColor, bg: RgbColor = this.bgColor): void {
    this.fgColor = fg;
    this.bgColor = bg;
  }

  setForeground(fg: RgbColor): void {
    this.fgColor = fg;
  }

  setCursor(col: number, row: number): void {
    this.cursorCol = Math.max(0, Math.min(this.cols - 1, col));
    this.cursorRow = Math.max(0, Math.min(this.rows - 1, row));
    this.render();
  }

  setCursorVisible(visible: boolean): void {
    this.cursorVisible = visible;
    this.render();
  }

  startCursorBlink(intervalMs = 530): void {
    this.stopCursorBlink();
    this.cursorBlinkOn = true;
    this.render();
    this.blinkTimerId = window.setInterval(() => {
      this.cursorBlinkOn = !this.cursorBlinkOn;
      this.render();
    }, intervalMs);
  }

  stopCursorBlink(): void {
    if (this.blinkTimerId !== null) {
      window.clearInterval(this.blinkTimerId);
      this.blinkTimerId = null;
    }
  }

  cls(): void {
    const { r, g, b } = this.bgColor;
    for (let i = 0; i < this.pixels.length; i += 4) {
      this.pixels[i] = r;
      this.pixels[i + 1] = g;
      this.pixels[i + 2] = b;
      this.pixels[i + 3] = 255;
    }
    this.cursorCol = 0;
    this.cursorRow = 0;
    this.render();
  }

  putPixel(x: number, y: number, color: RgbColor = this.fgColor): void {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const offset = (y * this.width + x) * 4;
    this.pixels[offset] = color.r;
    this.pixels[offset + 1] = color.g;
    this.pixels[offset + 2] = color.b;
    this.pixels[offset + 3] = 255;
  }

  private fillRectRaw(
    buffer: Uint8ClampedArray,
    x0: number,
    y0: number,
    w: number,
    h: number,
    color: RgbColor,
  ): void {
    for (let dy = 0; dy < h; dy++) {
      const y = y0 + dy;
      if (y < 0 || y >= this.height) continue;
      for (let dx = 0; dx < w; dx++) {
        const x = x0 + dx;
        if (x < 0 || x >= this.width) continue;
        const offset = (y * this.width + x) * 4;
        buffer[offset] = color.r;
        buffer[offset + 1] = color.g;
        buffer[offset + 2] = color.b;
        buffer[offset + 3] = 255;
      }
    }
  }

  private scrollUpOneRow(): void {
    const rowBytes = this.width * CELL_HEIGHT * 4;
    this.pixels.copyWithin(0, rowBytes);
    this.fillRectRaw(
      this.pixels,
      0,
      this.height - CELL_HEIGHT,
      this.width,
      CELL_HEIGHT,
      this.bgColor,
    );
  }

  newline(): void {
    this.cursorCol = 0;
    if (this.cursorRow + 1 >= this.rows) {
      this.scrollUpOneRow();
    } else {
      this.cursorRow++;
    }
  }

  drawCharAt(
    col: number,
    row: number,
    char: string,
    fg: RgbColor = this.fgColor,
    bg: RgbColor = this.bgColor,
  ): 1 | 2 {
    const glyph = getBitmapGlyph(char);
    const originX = col * CELL_WIDTH;
    const originY = row * CELL_HEIGHT;

    for (let y = 0; y < glyph.height; y++) {
      const bits = glyph.rows[y];
      for (let x = 0; x < glyph.width; x++) {
        const isSet = (bits & (1 << (glyph.width - 1 - x))) !== 0;
        this.putPixel(originX + x, originY + y, isSet ? fg : bg);
      }
    }

    return glyph.columns;
  }

  print(text: string, fg: RgbColor = this.fgColor): void {
    for (const char of text) {
      if (char === '\n') {
        this.newline();
        continue;
      }
      if (char === '\r') {
        this.cursorCol = 0;
        continue;
      }

      const glyph = getBitmapGlyph(char);
      if (this.cursorCol + glyph.columns > this.cols) {
        this.newline();
      }

      this.drawCharAt(this.cursorCol, this.cursorRow, char, fg, this.bgColor);
      this.cursorCol += glyph.columns;

      if (this.cursorCol >= this.cols) {
        this.newline();
      }
    }
    this.render();
  }

  println(text = '', fg: RgbColor = this.fgColor): void {
    this.print(text + '\n', fg);
  }

  render(): void {
    this.displayBuffer.data.set(this.pixels);

    if (this.cursorVisible && this.cursorBlinkOn) {
      const cx = this.cursorCol * CELL_WIDTH;
      const cy = this.cursorRow * CELL_HEIGHT;
      // Classic retro solid block cursor (cols 0..6, rows 2..13)
      this.fillRectRaw(
        this.displayBuffer.data,
        cx,
        cy + 2,
        CELL_WIDTH - 1,
        CELL_HEIGHT - 4,
        this.fgColor,
      );
    }

    this.ctx.putImageData(this.displayBuffer, 0, 0);
  }
}
