/**
 * Pure code-embedded 16x16 Johab (조합형) Hangul bitmap font engine.
 *
 * Composes all 11,172 modern Hangul syllables (U+AC00 - U+D7A3) and
 * standalone Hangul Compatibility Jamo (U+3131 - U+3163) on a crisp
 * 16x16 1-bit pixel grid with zero external font files.
 *
 * Active glyph area: x = 0..14 (15px), y = 0..14 (15px; row 15 used only
 * for tall 6px jongseong like ㅎ/ㅊ), leaving col 15 blank for 1px spacing.
 */

export const HANGUL_WIDTH = 16;
export const HANGUL_HEIGHT = 16;

const HANGUL_SYLLABLE_START = 0xac00;
const HANGUL_SYLLABLE_END = 0xd7a3;
const COMPAT_JAMO_START = 0x3131;
const COMPAT_JAMO_END = 0x3163;

/** Primitive 14 consonants + double consonants used in Choseong / Jongseong */
type BaseConsonant =
  | 'ㄱ'
  | 'ㄴ'
  | 'ㄷ'
  | 'ㄹ'
  | 'ㅁ'
  | 'ㅂ'
  | 'ㅅ'
  | 'ㅇ'
  | 'ㅈ'
  | 'ㅊ'
  | 'ㅋ'
  | 'ㅌ'
  | 'ㅍ'
  | 'ㅎ';

type ConsonantSpec = BaseConsonant | readonly [BaseConsonant, BaseConsonant];

const CHOSEONG_LIST: readonly ConsonantSpec[] = [
  'ㄱ',
  ['ㄱ', 'ㄱ'],
  'ㄴ',
  'ㄷ',
  ['ㄷ', 'ㄷ'],
  'ㄹ',
  'ㅁ',
  'ㅂ',
  ['ㅂ', 'ㅂ'],
  'ㅅ',
  ['ㅅ', 'ㅅ'],
  'ㅇ',
  'ㅈ',
  ['ㅈ', 'ㅈ'],
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
];

const JONGSEONG_LIST: readonly (ConsonantSpec | null)[] = [
  null,
  'ㄱ',
  ['ㄱ', 'ㄱ'],
  ['ㄱ', 'ㅅ'],
  'ㄴ',
  ['ㄴ', 'ㅈ'],
  ['ㄴ', 'ㅎ'],
  'ㄷ',
  'ㄹ',
  ['ㄹ', 'ㄱ'],
  ['ㄹ', 'ㅁ'],
  ['ㄹ', 'ㅂ'],
  ['ㄹ', 'ㅅ'],
  ['ㄹ', 'ㅌ'],
  ['ㄹ', 'ㅍ'],
  ['ㄹ', 'ㅎ'],
  'ㅁ',
  'ㅂ',
  ['ㅂ', 'ㅅ'],
  'ㅅ',
  ['ㅅ', 'ㅅ'],
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
];

// Jungseong indices:
// 0:ㅏ 1:ㅐ 2:ㅑ 3:ㅒ 4:ㅓ 5:ㅔ 6:ㅕ 7:ㅖ
// 8:ㅗ 9:ㅘ 10:ㅙ 11:ㅚ 12:ㅛ
// 13:ㅜ 14:ㅝ 15:ㅞ 16:ㅟ 17:ㅠ
// 18:ㅡ 19:ㅢ 20:ㅣ
type VowelKind = 'vert' | 'horiz' | 'combo';

function getVowelKind(jung: number): VowelKind {
  if (jung <= 7 || jung === 20) return 'vert';
  if (jung === 8 || jung === 12 || jung === 13 || jung === 17 || jung === 18) {
    return 'horiz';
  }
  return 'combo';
}

function hasLeftTick(jung: number): boolean {
  return jung === 4 || jung === 5 || jung === 6 || jung === 7 || jung === 14 || jung === 15;
}

function setPixel(rows: Uint16Array, x: number, y: number): void {
  if (x < 0 || x >= 16 || y < 0 || y >= 16) return;
  rows[y] |= 1 << (15 - x);
}

function drawHLine(rows: Uint16Array, x0: number, x1: number, y: number): void {
  const start = Math.min(x0, x1);
  const end = Math.max(x0, x1);
  for (let x = start; x <= end; x++) {
    setPixel(rows, x, y);
  }
}

function drawVLine(rows: Uint16Array, x: number, y0: number, y1: number): void {
  const start = Math.min(y0, y1);
  const end = Math.max(y0, y1);
  for (let y = start; y <= end; y++) {
    setPixel(rows, x, y);
  }
}

function drawLine(
  rows: Uint16Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  for (;;) {
    setPixel(rows, x, y);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

function drawOval(
  rows: Uint16Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  if (w <= 2 || h <= 2) {
    drawHLine(rows, x0, x1, y0);
    drawHLine(rows, x0, x1, y1);
    drawVLine(rows, x0, y0, y1);
    drawVLine(rows, x1, y0, y1);
    return;
  }

  const insetX = w >= 5 ? 1 : 0;
  const insetY = h >= 5 ? 1 : 0;

  // Top & bottom edges
  drawHLine(rows, x0 + insetX, x1 - insetX, y0);
  drawHLine(rows, x0 + insetX, x1 - insetX, y1);
  // Left & right edges
  drawVLine(rows, x0, y0 + insetY, y1 - insetY);
  drawVLine(rows, x1, y0 + insetY, y1 - insetY);

  // Diagonal corners for wider ovals
  if (insetX === 1 && insetY === 1 && w >= 7 && h >= 7) {
    setPixel(rows, x0 + 1, y0 + 1);
    setPixel(rows, x1 - 1, y0 + 1);
    setPixel(rows, x0 + 1, y1 - 1);
    setPixel(rows, x1 - 1, y1 - 1);
    // Trim outer corner pixels for rounder shape
    rows[y0] &= ~(1 << (15 - (x0 + 1)));
    rows[y0] &= ~(1 << (15 - (x1 - 1)));
    rows[y1] &= ~(1 << (15 - (x0 + 1)));
    rows[y1] &= ~(1 << (15 - (x1 - 1)));
    rows[y0 + 1] &= ~(1 << (15 - x0));
    rows[y0 + 1] &= ~(1 << (15 - x1));
    rows[y1 - 1] &= ~(1 << (15 - x0));
    rows[y1 - 1] &= ~(1 << (15 - x1));
  }
}

function drawBaseConsonant(
  rows: Uint16Array,
  c: BaseConsonant,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const mx = Math.floor((x0 + x1) / 2);
  const my = Math.floor((y0 + y1) / 2);

  switch (c) {
    case 'ㄱ':
      drawHLine(rows, x0, x1, y0);
      drawVLine(rows, x1, y0, y1);
      break;

    case 'ㄴ':
      drawVLine(rows, x0, y0, y1);
      drawHLine(rows, x0, x1, y1);
      break;

    case 'ㄷ':
      drawHLine(rows, x0, x1, y0);
      drawVLine(rows, x0, y0, y1);
      drawHLine(rows, x0, x1, y1);
      break;

    case 'ㄹ':
      drawHLine(rows, x0, x1, y0);
      drawVLine(rows, x1, y0, my);
      drawHLine(rows, x0, x1, my);
      drawVLine(rows, x0, my, y1);
      drawHLine(rows, x0, x1, y1);
      break;

    case 'ㅁ':
      drawHLine(rows, x0, x1, y0);
      drawHLine(rows, x0, x1, y1);
      drawVLine(rows, x0, y0, y1);
      drawVLine(rows, x1, y0, y1);
      break;

    case 'ㅂ':
      drawVLine(rows, x0, y0, y1);
      drawVLine(rows, x1, y0, y1);
      drawHLine(rows, x0, x1, my);
      drawHLine(rows, x0, x1, y1);
      break;

    case 'ㅅ': {
      const mxL = Math.floor((x0 + x1) / 2);
      const mxR = Math.ceil((x0 + x1) / 2);
      const forkY = y0 + (h >= 9 ? 2 : 1);
      drawVLine(rows, mxL, y0, forkY);
      if (mxR !== mxL) {
        drawVLine(rows, mxR, y0, forkY);
      }
      drawLine(rows, mxL, forkY, x0, y1);
      drawLine(rows, mxR, forkY, x1, y1);
      break;
    }

    case 'ㅇ': {
      // Keep circles visually proportional inside wide boxes
      const maxW = Math.min(w, h + 2);
      const pad = Math.floor((w - maxW) / 2);
      drawOval(rows, x0 + pad, y0, x1 - pad, y1);
      break;
    }

    case 'ㅈ': {
      drawHLine(rows, x0, x1, y0);
      const mxL = Math.floor((x0 + x1) / 2);
      const mxR = Math.ceil((x0 + x1) / 2);
      const forkY = y0 + (h >= 9 ? 2 : 1);
      drawVLine(rows, mxL, y0, forkY);
      if (mxR !== mxL) {
        drawVLine(rows, mxR, y0, forkY);
      }
      drawLine(rows, mxL, forkY, x0, y1);
      drawLine(rows, mxR, forkY, x1, y1);
      break;
    }

    case 'ㅊ': {
      const mxL = Math.floor((x0 + x1) / 2);
      const mxR = Math.ceil((x0 + x1) / 2);
      const barY = h >= 7 ? y0 + 2 : y0 + 1;
      if (w >= 5) {
        drawHLine(rows, mx - 1, mx + 1, y0);
      } else {
        setPixel(rows, mx, y0);
      }
      drawHLine(rows, x0, x1, barY);
      const forkY = barY + 1;
      drawVLine(rows, mxL, barY, forkY);
      if (mxR !== mxL) {
        drawVLine(rows, mxR, barY, forkY);
      }
      drawLine(rows, mxL, forkY, x0, y1);
      drawLine(rows, mxR, forkY, x1, y1);
      break;
    }

    case 'ㅋ':
      drawHLine(rows, x0, x1, y0);
      drawVLine(rows, x1, y0, y1);
      drawHLine(rows, x0, x1, my);
      break;

    case 'ㅌ':
      drawHLine(rows, x0, x1, y0);
      drawVLine(rows, x0, y0, y1);
      drawHLine(rows, x0, x1, my);
      drawHLine(rows, x0, x1, y1);
      break;

    case 'ㅍ': {
      drawHLine(rows, x0, x1, y0);
      drawHLine(rows, x0, x1, y1);
      const lx = x0 + Math.max(1, Math.floor(w * 0.28));
      const rx = x1 - Math.max(1, Math.floor(w * 0.28));
      drawVLine(rows, lx, y0, y1);
      drawVLine(rows, rx, y0, y1);
      break;
    }

    case 'ㅎ': {
      if (w >= 6) {
        drawHLine(rows, mx - 1, mx + 1, y0);
      } else {
        setPixel(rows, mx, y0);
      }
      const barY = h >= 8 ? y0 + 2 : y0 + 1;
      drawHLine(rows, x0, x1, barY);
      const circleTop = h >= 6 ? barY + 2 : barY + 1;
      const circleH = y1 - circleTop + 1;
      const maxCircleW = Math.min(w, Math.max(5, circleH + 2));
      const pad = Math.floor((w - maxCircleW) / 2);
      drawOval(rows, x0 + pad, circleTop, x1 - pad, y1);
      break;
    }
  }
}

function drawConsonant(
  rows: Uint16Array,
  spec: ConsonantSpec,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  if (typeof spec === 'string') {
    drawBaseConsonant(rows, spec, x0, y0, x1, y1);
    return;
  }

  const w = x1 - x0 + 1;
  const gap = w >= 9 ? 1 : 0;
  const leftEnd = x0 + Math.floor((w - gap) / 2) - 1;
  const rightStart = leftEnd + 1 + gap;
  drawBaseConsonant(rows, spec[0], x0, y0, leftEnd, y1);
  drawBaseConsonant(rows, spec[1], rightStart, y0, x1, y1);
}

function drawVerticalVowel(
  rows: Uint16Array,
  jung: number,
  y0: number,
  y1: number,
): void {
  const my = Math.floor((y0 + y1) / 2);
  const ty1 = y1 - y0 >= 10 ? my - 2 : my - 1;
  const ty2 = y1 - y0 >= 10 ? my + 2 : my + 1;

  switch (jung) {
    case 0: // ㅏ
      drawVLine(rows, 11, y0, y1);
      drawHLine(rows, 11, 14, my);
      break;
    case 1: // ㅐ
      drawVLine(rows, 11, y0, y1);
      drawHLine(rows, 11, 14, my);
      drawVLine(rows, 14, y0, y1);
      break;
    case 2: // ㅑ
      drawVLine(rows, 11, y0, y1);
      drawHLine(rows, 11, 14, ty1);
      drawHLine(rows, 11, 14, ty2);
      break;
    case 3: // ㅒ
      drawVLine(rows, 11, y0, y1);
      drawHLine(rows, 11, 14, ty1);
      drawHLine(rows, 11, 14, ty2);
      drawVLine(rows, 14, y0, y1);
      break;
    case 4: // ㅓ
      drawHLine(rows, 9, 12, my);
      drawVLine(rows, 12, y0, y1);
      break;
    case 5: // ㅔ
      drawHLine(rows, 9, 11, my);
      drawVLine(rows, 11, y0, y1);
      drawVLine(rows, 14, y0, y1);
      break;
    case 6: // ㅕ
      drawHLine(rows, 9, 12, ty1);
      drawHLine(rows, 9, 12, ty2);
      drawVLine(rows, 12, y0, y1);
      break;
    case 7: // ㅖ
      drawHLine(rows, 9, 11, ty1);
      drawHLine(rows, 9, 11, ty2);
      drawVLine(rows, 11, y0, y1);
      drawVLine(rows, 14, y0, y1);
      break;
    case 20: // ㅣ
      drawVLine(rows, 12, y0, y1);
      break;
  }
}

function drawHorizontalVowel(
  rows: Uint16Array,
  jung: number,
  hasJong: boolean,
): void {
  if (!hasJong) {
    switch (jung) {
      case 8: // ㅗ
        drawVLine(rows, 7, 10, 13);
        drawHLine(rows, 0, 14, 13);
        break;
      case 12: // ㅛ
        drawVLine(rows, 5, 10, 13);
        drawVLine(rows, 9, 10, 13);
        drawHLine(rows, 0, 14, 13);
        break;
      case 13: // ㅜ
        drawHLine(rows, 0, 14, 10);
        drawVLine(rows, 7, 10, 14);
        break;
      case 17: // ㅠ
        drawHLine(rows, 0, 14, 10);
        drawVLine(rows, 5, 10, 14);
        drawVLine(rows, 9, 10, 14);
        break;
      case 18: // ㅡ
        drawHLine(rows, 0, 14, 11);
        break;
    }
    return;
  }

  // Compact horizontal vowel when jongseong is present (y = 7..8)
  switch (jung) {
    case 8: // ㅗ
      setPixel(rows, 7, 7);
      drawHLine(rows, 0, 14, 8);
      break;
    case 12: // ㅛ
      setPixel(rows, 5, 7);
      setPixel(rows, 9, 7);
      drawHLine(rows, 0, 14, 8);
      break;
    case 13: // ㅜ
      drawHLine(rows, 0, 14, 7);
      setPixel(rows, 7, 8);
      break;
    case 17: // ㅠ
      drawHLine(rows, 0, 14, 7);
      setPixel(rows, 5, 8);
      setPixel(rows, 9, 8);
      break;
    case 18: // ㅡ
      drawHLine(rows, 0, 14, 7);
      break;
  }
}

function drawComboVowel(
  rows: Uint16Array,
  jung: number,
  hasJong: boolean,
): void {
  const vEnd = hasJong ? 8 : 14;
  const hEnd = jung === 11 || jung === 16 || jung === 19 ? 10 : 9;
  const stemX = 4;

  // Horizontal base
  if (jung === 9 || jung === 10 || jung === 11) {
    // ㅗ base
    if (hasJong) {
      setPixel(rows, stemX, 7);
      drawHLine(rows, 0, hEnd, 8);
    } else {
      drawVLine(rows, stemX, 9, 12);
      drawHLine(rows, 0, hEnd, 12);
    }
  } else if (jung === 14 || jung === 15 || jung === 16) {
    // ㅜ base
    if (hasJong) {
      drawHLine(rows, 0, hEnd, 7);
      setPixel(rows, stemX, 8);
    } else {
      drawHLine(rows, 0, hEnd, 9);
      drawVLine(rows, stemX, 9, 13);
    }
  } else {
    // ㅢ (ㅡ base)
    drawHLine(rows, 0, hEnd, hasJong ? 7 : 11);
  }

  // Vertical companion
  switch (jung) {
    case 9: // ㅘ -> ㅏ
      drawVerticalVowel(rows, 0, 0, vEnd);
      break;
    case 10: // ㅙ -> ㅐ
      drawVerticalVowel(rows, 1, 0, vEnd);
      break;
    case 14: // ㅝ -> ㅓ
      drawVerticalVowel(rows, 4, 0, vEnd);
      break;
    case 15: // ㅞ -> ㅔ
      drawVerticalVowel(rows, 5, 0, vEnd);
      break;
    case 11: // ㅚ -> ㅣ
    case 16: // ㅟ -> ㅣ
    case 19: // ㅢ -> ㅣ
      drawVerticalVowel(rows, 20, 0, vEnd);
      break;
  }
}

function needsTallJong(spec: ConsonantSpec): boolean {
  if (spec === 'ㅎ' || spec === 'ㅊ') return true;
  if (Array.isArray(spec)) {
    return spec[0] === 'ㅎ' || spec[1] === 'ㅎ' || spec[0] === 'ㅊ' || spec[1] === 'ㅊ';
  }
  return false;
}

function composeSyllable(code: number): Uint16Array {
  const rows = new Uint16Array(HANGUL_HEIGHT);
  const s = code - HANGUL_SYLLABLE_START;
  const choIdx = Math.floor(s / (21 * 28));
  const jungIdx = Math.floor((s % (21 * 28)) / 28);
  const jongIdx = s % 28;

  const cho = CHOSEONG_LIST[choIdx];
  const jong = JONGSEONG_LIST[jongIdx];
  const hasJong = jong !== null;
  const kind = getVowelKind(jungIdx);

  if (kind === 'vert') {
    const choX1 = hasLeftTick(jungIdx) ? 7 : 8;
    if (!hasJong) {
      drawConsonant(rows, cho, 0, 2, choX1, 12);
      drawVerticalVowel(rows, jungIdx, 0, 14);
    } else {
      drawConsonant(rows, cho, 0, 0, choX1, 8);
      drawVerticalVowel(rows, jungIdx, 0, 8);
    }
  } else if (kind === 'horiz') {
    if (!hasJong) {
      drawConsonant(rows, cho, 2, 1, 12, 8);
      drawHorizontalVowel(rows, jungIdx, false);
    } else {
      drawConsonant(rows, cho, 2, 0, 12, 5);
      drawHorizontalVowel(rows, jungIdx, true);
    }
  } else {
    // Combo vowel
    const choX1 = hasLeftTick(jungIdx) ? 7 : 8;
    if (!hasJong) {
      drawConsonant(rows, cho, 0, 1, choX1, 7);
      drawComboVowel(rows, jungIdx, false);
    } else {
      drawConsonant(rows, cho, 0, 0, 7, 5);
      drawComboVowel(rows, jungIdx, true);
    }
  }

  if (jong !== null) {
    const isCompound = Array.isArray(jong);
    const y1 = needsTallJong(jong) ? 15 : 14;
    if (isCompound) {
      drawConsonant(rows, jong, 0, 10, 14, y1);
    } else {
      drawConsonant(rows, jong, 2, 10, 12, y1);
    }
  }

  return rows;
}

const COMPAT_CONSONANT_MAP: Record<number, ConsonantSpec> = {
  0x3131: 'ㄱ',
  0x3132: ['ㄱ', 'ㄱ'],
  0x3133: ['ㄱ', 'ㅅ'],
  0x3134: 'ㄴ',
  0x3135: ['ㄴ', 'ㅈ'],
  0x3136: ['ㄴ', 'ㅎ'],
  0x3137: 'ㄷ',
  0x3138: ['ㄷ', 'ㄷ'],
  0x3139: 'ㄹ',
  0x313a: ['ㄹ', 'ㄱ'],
  0x313b: ['ㄹ', 'ㅁ'],
  0x313c: ['ㄹ', 'ㅂ'],
  0x313d: ['ㄹ', 'ㅅ'],
  0x313e: ['ㄹ', 'ㅌ'],
  0x313f: ['ㄹ', 'ㅍ'],
  0x3140: ['ㄹ', 'ㅎ'],
  0x3141: 'ㅁ',
  0x3142: 'ㅂ',
  0x3143: ['ㅂ', 'ㅂ'],
  0x3144: ['ㅂ', 'ㅅ'],
  0x3145: 'ㅅ',
  0x3146: ['ㅅ', 'ㅅ'],
  0x3147: 'ㅇ',
  0x3148: 'ㅈ',
  0x3149: ['ㅈ', 'ㅈ'],
  0x314a: 'ㅊ',
  0x314b: 'ㅋ',
  0x314c: 'ㅌ',
  0x314d: 'ㅍ',
  0x314e: 'ㅎ',
};

function composeCompatJamo(code: number): Uint16Array {
  const rows = new Uint16Array(HANGUL_HEIGHT);
  const consonant = COMPAT_CONSONANT_MAP[code];
  if (consonant) {
    const isCompound = Array.isArray(consonant);
    drawConsonant(rows, consonant, isCompound ? 0 : 2, 2, isCompound ? 14 : 12, 12);
    return rows;
  }

  // Standalone vowels: 0x314F (ㅏ) .. 0x3163 (ㅣ) map directly to jungseong 0..20
  const jungIdx = code - 0x314f;
  if (jungIdx >= 0 && jungIdx <= 20) {
    const kind = getVowelKind(jungIdx);
    if (kind === 'vert') {
      // Shift vertical vowel closer to center for standalone display
      const temp = new Uint16Array(HANGUL_HEIGHT);
      drawVerticalVowel(temp, jungIdx, 1, 13);
      for (let y = 0; y < HANGUL_HEIGHT; y++) {
        rows[y] = (temp[y] << 4) & 0xffff;
      }
    } else if (kind === 'horiz') {
      const temp = new Uint16Array(HANGUL_HEIGHT);
      drawHorizontalVowel(temp, jungIdx, false);
      for (let y = 5; y < HANGUL_HEIGHT; y++) {
        rows[y - 4] = temp[y];
      }
    } else {
      drawComboVowel(rows, jungIdx, false);
    }
  }
  return rows;
}

const glyphCache = new Map<number, Uint16Array>();

export function isHangulCode(code: number): boolean {
  return (
    (code >= HANGUL_SYLLABLE_START && code <= HANGUL_SYLLABLE_END) ||
    (code >= COMPAT_JAMO_START && code <= COMPAT_JAMO_END)
  );
}

export function getHangulGlyph(code: number): Uint16Array | null {
  if (!isHangulCode(code)) return null;

  let cached = glyphCache.get(code);
  if (!cached) {
    cached =
      code >= HANGUL_SYLLABLE_START
        ? composeSyllable(code)
        : composeCompatJamo(code);
    glyphCache.set(code, cached);
  }
  return cached;
}
