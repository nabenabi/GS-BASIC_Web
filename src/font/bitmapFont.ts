/**
 * Unified bitmap font facade combining embedded 8x16 ASCII
 * and 16x16 Johab Hangul pixel glyphs.
 */

import {
  ASCII_HEIGHT,
  ASCII_WIDTH,
  getAsciiGlyph,
  getFallbackGlyph,
} from './ascii8x16.ts';
import {
  getHangulGlyph,
  HANGUL_HEIGHT,
  HANGUL_WIDTH,
} from './hangul16x16.ts';

export const CELL_WIDTH = ASCII_WIDTH;
export const CELL_HEIGHT = ASCII_HEIGHT;

export interface BitmapGlyph {
  readonly width: number;
  readonly height: number;
  /** Number of 8px character columns occupied (1 for ASCII, 2 for Hangul) */
  readonly columns: 1 | 2;
  /** Bitmask per row; MSB is leftmost pixel (bit 7 for width=8, bit 15 for width=16) */
  readonly rows: Uint8Array | Uint16Array;
}

export function getBitmapGlyph(char: string): BitmapGlyph {
  const code = char.charCodeAt(0);

  const ascii = getAsciiGlyph(code);
  if (ascii) {
    return {
      width: ASCII_WIDTH,
      height: ASCII_HEIGHT,
      columns: 1,
      rows: ascii,
    };
  }

  const hangul = getHangulGlyph(code);
  if (hangul) {
    return {
      width: HANGUL_WIDTH,
      height: HANGUL_HEIGHT,
      columns: 2,
      rows: hangul,
    };
  }

  return {
    width: ASCII_WIDTH,
    height: ASCII_HEIGHT,
    columns: 1,
    rows: getFallbackGlyph(),
  };
}

export function getCharColumns(char: string): 1 | 2 {
  return getBitmapGlyph(char).columns;
}
