/**
 * Unified bitmap font facade combining embedded 8x16 ASCII,
 * 8x16 JIS X 0201 half-width Katakana, 16x16 full-width Hiragana/Katakana,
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
import {
  FULL_KANA_HEIGHT,
  FULL_KANA_WIDTH,
  getFullKanaGlyph,
} from './kana16x16.ts';
import {
  getHalfKanaGlyph,
  HALF_KANA_HEIGHT,
  HALF_KANA_WIDTH,
} from './kana8x16.ts';

export const CELL_WIDTH = ASCII_WIDTH;
export const CELL_HEIGHT = ASCII_HEIGHT;

export interface BitmapGlyph {
  readonly width: number;
  readonly height: number;
  /** Number of 8px character columns occupied (1 for ASCII/half-kana, 2 for Hangul/full-kana) */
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

  const halfKana = getHalfKanaGlyph(code);
  if (halfKana) {
    return {
      width: HALF_KANA_WIDTH,
      height: HALF_KANA_HEIGHT,
      columns: 1,
      rows: halfKana,
    };
  }

  const fullKana = getFullKanaGlyph(code);
  if (fullKana) {
    return {
      width: FULL_KANA_WIDTH,
      height: FULL_KANA_HEIGHT,
      columns: 2,
      rows: fullKana,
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
