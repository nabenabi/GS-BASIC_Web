/**
 * Lexer / tokenizer for GS-BASIC V1.0 source lines.
 *
 * Handles case-insensitive keywords/identifiers, string variables ($),
 * numbers (including floats & scientific notation), string literals,
 * ? shorthand for PRINT, REM / ' comments, and multi-character operators.
 */

import { BasicError } from './errors.ts';

export type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'IDENT'
  | 'OPERATOR'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'SEMICOLON'
  | 'COLON'
  | 'REM'
  | 'EOF';

export interface Token {
  readonly type: TokenType;
  readonly value: string;
  readonly pos: number;
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isAlpha(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z');
}

function isIdentPart(ch: string): boolean {
  return isAlpha(ch) || isDigit(ch) || ch === '_';
}

export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    // Skip whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }

    // Apostrophe comment (rest of line)
    if (ch === "'") {
      tokens.push({ type: 'REM', value: input.slice(i + 1), pos: i });
      break;
    }

    // ? shorthand for PRINT
    if (ch === '?') {
      tokens.push({ type: 'IDENT', value: 'PRINT', pos: i });
      i++;
      continue;
    }

    // String literal
    if (ch === '"') {
      const start = i;
      i++;
      let str = '';
      while (i < len && input[i] !== '"') {
        str += input[i];
        i++;
      }
      if (i < len && input[i] === '"') {
        i++;
      }
      tokens.push({ type: 'STRING', value: str, pos: start });
      continue;
    }

    // Numeric literal (123, 3.14, .5, 1E-5)
    if (isDigit(ch) || (ch === '.' && i + 1 < len && isDigit(input[i + 1]))) {
      const start = i;
      let hasDot = false;
      while (i < len) {
        if (isDigit(input[i])) {
          i++;
        } else if (input[i] === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }
      // Optional exponent part (e.g. 1E5, 2.5E-3)
      if (i < len && (input[i] === 'e' || input[i] === 'E')) {
        let expIdx = i + 1;
        if (expIdx < len && (input[expIdx] === '+' || input[expIdx] === '-')) {
          expIdx++;
        }
        if (expIdx < len && isDigit(input[expIdx])) {
          i = expIdx;
          while (i < len && isDigit(input[i])) {
            i++;
          }
        }
      }
      tokens.push({ type: 'NUMBER', value: input.slice(start, i), pos: start });
      continue;
    }

    // Identifier or Keyword
    if (isAlpha(ch)) {
      const start = i;
      while (i < len && isIdentPart(input[i])) {
        i++;
      }
      // Optional BASIC type suffix ($ for string, % for integer)
      if (i < len && (input[i] === '$' || input[i] === '%')) {
        i++;
      }
      const word = input.slice(start, i).toUpperCase();
      if (word === 'REM') {
        tokens.push({ type: 'REM', value: input.slice(i), pos: start });
        break;
      }
      tokens.push({ type: 'IDENT', value: word, pos: start });
      continue;
    }

    // Multi-character relational operators
    if (i + 1 < len) {
      const pair = input.slice(i, i + 2);
      if (
        pair === '<=' ||
        pair === '>=' ||
        pair === '<>' ||
        pair === '><' ||
        pair === '=<' ||
        pair === '=>'
      ) {
        const normalized =
          pair === '><'
            ? '<>'
            : pair === '=<'
              ? '<='
              : pair === '=>'
                ? '>='
                : pair;
        tokens.push({ type: 'OPERATOR', value: normalized, pos: i });
        i += 2;
        continue;
      }
    }

    // Single-character tokens
    switch (ch) {
      case '(':
        tokens.push({ type: 'LPAREN', value: ch, pos: i++ });
        break;
      case ')':
        tokens.push({ type: 'RPAREN', value: ch, pos: i++ });
        break;
      case ',':
        tokens.push({ type: 'COMMA', value: ch, pos: i++ });
        break;
      case ';':
        tokens.push({ type: 'SEMICOLON', value: ch, pos: i++ });
        break;
      case ':':
        tokens.push({ type: 'COLON', value: ch, pos: i++ });
        break;
      case '+':
      case '-':
      case '*':
      case '/':
      case '^':
      case '=':
      case '<':
      case '>':
        tokens.push({ type: 'OPERATOR', value: ch, pos: i++ });
        break;
      default:
        throw new BasicError('Syntax error');
    }
  }

  tokens.push({ type: 'EOF', value: '', pos: len });
  return tokens;
}
