/**
 * Retro pixel-framebuffer display built on HTML5 Canvas (320x240, 40x15 text grid).
 *
 * Renders embedded 8x16 ASCII and 16x16 Hangul bitmaps directly into an ImageData
 * pixel buffer with zero browser font smoothing, reserves an authentic FC-100
 * reverse-video function-key status bar on the bottom row (when enabled), and
 * exposes pixel & terminal primitives for GS-BASIC commands.
 */

import { CELL_HEIGHT, CELL_WIDTH, getBitmapGlyph } from '../font/bitmapFont.ts';

export interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export const DEFAULT_PALETTE = {
  background: { r: 10, g: 30, b: 19 } as RgbColor,
  foreground: { r: 192, g: 255, b: 140 } as RgbColor,
} as const;

/**
 * Retro 8-bit color table (MC6847 / MSX inspired) indexed 0..15 for COLOR / PSET / LINE.
 */
export const BASIC_COLORS: readonly RgbColor[] = [
  { r: 10, g: 30, b: 19 }, // 0: Default dark green CRT background
  { r: 0, g: 0, b: 0 }, // 1: Black
  { r: 62, g: 184, b: 73 }, // 2: Medium Green
  { r: 192, g: 255, b: 140 }, // 3: Bright Phosphor Green
  { r: 89, g: 85, b: 224 }, // 4: Dark Blue
  { r: 128, g: 118, b: 241 }, // 5: Light Blue
  { r: 185, g: 94, b: 81 }, // 6: Dark Red
  { r: 101, g: 219, b: 239 }, // 7: Cyan
  { r: 219, g: 101, b: 89 }, // 8: Red
  { r: 255, g: 137, b: 125 }, // 9: Light Red
  { r: 204, g: 195, b: 94 }, // 10: Dark Yellow
  { r: 222, g: 208, b: 135 }, // 11: Yellow
  { r: 58, g: 162, b: 65 }, // 12: Green
  { r: 183, g: 102, b: 181 }, // 13: Magenta
  { r: 204, g: 204, b: 204 }, // 14: Gray
  { r: 255, g: 255, b: 255 }, // 15: White
];

export const SCREEN_COLS = 40;
export const SCREEN_ROWS = 15;
export const SCREEN_WIDTH = SCREEN_COLS * CELL_WIDTH; // 320
export const SCREEN_HEIGHT = SCREEN_ROWS * CELL_HEIGHT; // 240
export const PRINT_ZONE_WIDTH = 10;

export interface FunctionKeyBarState {
  readonly visible: boolean;
  readonly bank: 1 | 2;
  /** 5 labels displayed for the active bank (each truncated/padded to 5 chars) */
  readonly labels: readonly [string, string, string, string, string];
}

export type FunctionBarHit =
  | { readonly kind: 'bank' }
  | { readonly kind: 'slot'; readonly index: number };

interface KeyBoxRect {
  readonly hit: FunctionBarHit;
  readonly col: number;
  readonly chars: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

const FUNCTION_BAR_ROW = SCREEN_ROWS - 1;
const FUNCTION_BAR_SPECS: readonly {
  readonly hit: FunctionBarHit;
  readonly col: number;
  readonly chars: number;
}[] = [
  { hit: { kind: 'bank' }, col: 2, chars: 1 },
  { hit: { kind: 'slot', index: 0 }, col: 5, chars: 5 },
  { hit: { kind: 'slot', index: 1 }, col: 12, chars: 5 },
  { hit: { kind: 'slot', index: 2 }, col: 19, chars: 5 },
  { hit: { kind: 'slot', index: 3 }, col: 26, chars: 5 },
  { hit: { kind: 'slot', index: 4 }, col: 33, chars: 5 },
];

const FUNCTION_BAR_BOXES: readonly KeyBoxRect[] = FUNCTION_BAR_SPECS.map((b) => ({
  ...b,
  x0: b.col * CELL_WIDTH - 2,
  y0: FUNCTION_BAR_ROW * CELL_HEIGHT + 1,
  x1: (b.col + b.chars) * CELL_WIDTH + 1,
  y1: (FUNCTION_BAR_ROW + 1) * CELL_HEIGHT - 2,
}));

export interface ScreenSnapshot {
  readonly pixels: Uint8ClampedArray;
  readonly cursorCol: number;
  readonly cursorRow: number;
}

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
  private screenMode = 1;

  private functionBar: FunctionKeyBarState = {
    visible: true,
    bank: 1,
    labels: ['CLOAD', 'SCREE', 'GOTO ', 'GOSUB', 'LIST '],
  };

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

  getActiveTextRows(): number {
    return this.functionBar.visible ? this.rows - 1 : this.rows;
  }

  setFunctionKeyBar(state: Partial<FunctionKeyBarState>): void {
    this.functionBar = {
      ...this.functionBar,
      ...state,
    };
    const maxRow = this.getActiveTextRows() - 1;
    if (this.cursorRow > maxRow) {
      this.cursorRow = maxRow;
    }
    this.render();
  }

  getFunctionKeyBar(): FunctionKeyBarState {
    return this.functionBar;
  }

  hitTestFunctionBar(canvasX: number, canvasY: number): FunctionBarHit | null {
    if (!this.functionBar.visible) return null;
    for (const box of FUNCTION_BAR_BOXES) {
      if (
        canvasX >= box.x0 &&
        canvasX <= box.x1 &&
        canvasY >= box.y0 &&
        canvasY <= box.y1
      ) {
        return box.hit;
      }
    }
    return null;
  }

  getCursorCol(): number {
    return this.cursorCol;
  }

  getCursorRow(): number {
    return this.cursorRow;
  }

  getScreenMode(): number {
    return this.screenMode;
  }

  resolveColor(index?: number): RgbColor {
    if (index === undefined) return this.fgColor;
    const clamped = Math.max(0, Math.min(BASIC_COLORS.length - 1, Math.trunc(index)));
    return BASIC_COLORS[clamped];
  }

  setColors(fg: RgbColor, bg: RgbColor = this.bgColor): void {
    this.fgColor = fg;
    this.bgColor = bg;
    this.render();
  }

  setColorIndex(fgIndex?: number, bgIndex?: number): void {
    if (fgIndex !== undefined) {
      this.fgColor = this.resolveColor(fgIndex);
    }
    if (bgIndex !== undefined) {
      this.bgColor = this.resolveColor(bgIndex);
    }
    this.render();
  }

  setScreenMode(mode: number): void {
    this.screenMode = Math.trunc(mode);
    if (this.screenMode === 0 || this.screenMode === 1) {
      this.fgColor = DEFAULT_PALETTE.foreground;
      this.bgColor = DEFAULT_PALETTE.background;
    } else if (this.screenMode === 2 || this.screenMode === 3) {
      this.fgColor = BASIC_COLORS[15];
      this.bgColor = BASIC_COLORS[1];
    }
    this.cls();
  }

  setCursor(col: number, row: number): void {
    this.cursorCol = Math.max(0, Math.min(this.cols - 1, col));
    this.cursorRow = Math.max(0, Math.min(this.getActiveTextRows() - 1, row));
    this.render();
  }

  setCursorVisible(visible: boolean): void {
    this.cursorVisible = visible;
    this.render();
  }

  resetCursorBlink(): void {
    this.cursorBlinkOn = true;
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

  snapshot(): ScreenSnapshot {
    return {
      pixels: new Uint8ClampedArray(this.pixels),
      cursorCol: this.cursorCol,
      cursorRow: this.cursorRow,
    };
  }

  restore(snapshot: ScreenSnapshot): void {
    this.pixels.set(snapshot.pixels);
    this.cursorCol = snapshot.cursorCol;
    this.cursorRow = snapshot.cursorRow;
    this.render();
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
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || px >= this.width || py < 0 || py >= this.height) return;
    const offset = (py * this.width + px) * 4;
    this.pixels[offset] = color.r;
    this.pixels[offset + 1] = color.g;
    this.pixels[offset + 2] = color.b;
    this.pixels[offset + 3] = 255;
  }

  pset(x: number, y: number, colorIndex?: number): void {
    this.putPixel(x, y, this.resolveColor(colorIndex));
    this.render();
  }

  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    colorIndex?: number,
    boxMode?: 'B' | 'BF',
  ): void {
    const color = this.resolveColor(colorIndex);
    const sx = Math.round(x1);
    const sy = Math.round(y1);
    const ex = Math.round(x2);
    const ey = Math.round(y2);

    if (boxMode === 'BF') {
      const minX = Math.min(sx, ex);
      const minY = Math.min(sy, ey);
      const maxX = Math.max(sx, ex);
      const maxY = Math.max(sy, ey);
      this.fillRectRaw(
        this.pixels,
        minX,
        minY,
        maxX - minX + 1,
        maxY - minY + 1,
        color,
      );
      this.render();
      return;
    }

    if (boxMode === 'B') {
      const minX = Math.min(sx, ex);
      const minY = Math.min(sy, ey);
      const maxX = Math.max(sx, ex);
      const maxY = Math.max(sy, ey);
      this.drawLineRaw(minX, minY, maxX, minY, color);
      this.drawLineRaw(minX, maxY, maxX, maxY, color);
      this.drawLineRaw(minX, minY, minX, maxY, color);
      this.drawLineRaw(maxX, minY, maxX, maxY, color);
      this.render();
      return;
    }

    this.drawLineRaw(sx, sy, ex, ey, color);
    this.render();
  }

  private drawLineRaw(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: RgbColor,
  ): void {
    let x = x0;
    let y = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const stepX = x0 < x1 ? 1 : -1;
    const stepY = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    for (;;) {
      this.putPixel(x, y, color);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += stepX;
      }
      if (e2 < dx) {
        err += dx;
        y += stepY;
      }
    }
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

  private drawGlyphRaw(
    buffer: Uint8ClampedArray,
    originX: number,
    originY: number,
    char: string,
    fg: RgbColor,
    bg: RgbColor | null,
  ): 1 | 2 {
    const glyph = getBitmapGlyph(char);
    for (let y = 0; y < glyph.height; y++) {
      const py = originY + y;
      if (py < 0 || py >= this.height) continue;
      const bits = glyph.rows[y];
      for (let x = 0; x < glyph.width; x++) {
        const px = originX + x;
        if (px < 0 || px >= this.width) continue;
        const isSet = (bits & (1 << (glyph.width - 1 - x))) !== 0;
        if (!isSet && bg === null) continue;
        const color = isSet ? fg : bg!;
        const offset = (py * this.width + px) * 4;
        buffer[offset] = color.r;
        buffer[offset + 1] = color.g;
        buffer[offset + 2] = color.b;
        buffer[offset + 3] = 255;
      }
    }
    return glyph.columns;
  }

  private scrollUpOneRow(): void {
    const activeRows = this.getActiveTextRows();
    const rowBytes = this.width * CELL_HEIGHT * 4;
    const activeBytes = activeRows * rowBytes;
    this.pixels.copyWithin(0, rowBytes, activeBytes);
    this.fillRectRaw(
      this.pixels,
      0,
      (activeRows - 1) * CELL_HEIGHT,
      this.width,
      CELL_HEIGHT,
      this.bgColor,
    );
  }

  newline(): void {
    this.cursorCol = 0;
    const activeRows = this.getActiveTextRows();
    if (this.cursorRow + 1 >= activeRows) {
      this.scrollUpOneRow();
    } else {
      this.cursorRow++;
    }
  }

  advancePrintZone(): void {
    const nextZone =
      (Math.floor(this.cursorCol / PRINT_ZONE_WIDTH) + 1) * PRINT_ZONE_WIDTH;
    if (nextZone >= this.cols) {
      this.newline();
    } else {
      const spaces = nextZone - this.cursorCol;
      this.print(' '.repeat(spaces));
    }
  }

  drawCharAt(
    col: number,
    row: number,
    char: string,
    fg: RgbColor = this.fgColor,
    bg: RgbColor = this.bgColor,
  ): 1 | 2 {
    return this.drawGlyphRaw(
      this.pixels,
      col * CELL_WIDTH,
      row * CELL_HEIGHT,
      char,
      fg,
      bg,
    );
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

  private renderFunctionKeyBar(buffer: Uint8ClampedArray): void {
    if (!this.functionBar.visible) return;

    const barTop = FUNCTION_BAR_ROW * CELL_HEIGHT;
    // Clear the reserved bottom strip cleanly with background color
    this.fillRectRaw(buffer, 0, barTop, this.width, CELL_HEIGHT, this.bgColor);

    const revBg = this.fgColor;
    const revFg = this.bgColor;

    for (const box of FUNCTION_BAR_BOXES) {
      // Draw reverse-video glowing phosphor pill box
      this.fillRectRaw(
        buffer,
        box.x0,
        box.y0,
        box.x1 - box.x0 + 1,
        box.y1 - box.y0 + 1,
        revBg,
      );

      const text =
        box.hit.kind === 'bank'
          ? String(this.functionBar.bank)
          : (this.functionBar.labels[box.hit.index] ?? '').slice(0, 5).padEnd(5, ' ');

      let drawCol = box.col;
      for (const ch of text) {
        this.drawGlyphRaw(buffer, drawCol * CELL_WIDTH, barTop, ch, revFg, null);
        drawCol++;
      }
    }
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

    this.renderFunctionKeyBar(this.displayBuffer.data);
    this.ctx.putImageData(this.displayBuffer, 0, 0);
  }
}
