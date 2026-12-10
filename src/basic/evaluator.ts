/**
 * Recursive-descent expression evaluator for GS-BASIC V1.0.
 *
 * Implements standard Microsoft BASIC operator precedence:
 * OR -> AND -> NOT -> (=, <>, <, <=, >, >=) -> (+, -) -> (*, /, MOD) -> unary (+/-) -> ^ -> primary
 */

import { BasicError } from './errors.ts';
import type { Token, TokenType } from './lexer.ts';

export type BasicValue = number | string;

export interface VariableStore {
  get(name: string): BasicValue;
  set(name: string, value: BasicValue): void;
  getFreeBytes?(): number;
  peek?(address: number): number;
}

export class TokenStream {
  private readonly tokens: readonly Token[];
  private index = 0;

  constructor(tokens: readonly Token[]) {
    this.tokens = tokens;
  }

  peek(offset = 0): Token {
    const idx = Math.min(this.tokens.length - 1, this.index + offset);
    return this.tokens[idx];
  }

  next(): Token {
    const tok = this.peek();
    if (this.index < this.tokens.length - 1) {
      this.index++;
    }
    return tok;
  }

  isAtEnd(): boolean {
    return this.peek().type === 'EOF';
  }

  match(type: TokenType, value?: string): boolean {
    const tok = this.peek();
    if (tok.type !== type) return false;
    if (value !== undefined && tok.value !== value) return false;
    this.next();
    return true;
  }

  expect(type: TokenType, value?: string): Token {
    const tok = this.peek();
    if (tok.type !== type || (value !== undefined && tok.value !== value)) {
      throw new BasicError('Syntax error');
    }
    return this.next();
  }

  getPosition(): number {
    return this.index;
  }

  setPosition(pos: number): void {
    this.index = Math.max(0, Math.min(this.tokens.length - 1, pos));
  }
}

export function isStringVarName(name: string): boolean {
  return name.endsWith('$');
}

export function expectNumber(val: BasicValue): number {
  if (typeof val !== 'number') {
    throw new BasicError('Type mismatch');
  }
  return val;
}

export function expectString(val: BasicValue): string {
  if (typeof val !== 'string') {
    throw new BasicError('Type mismatch');
  }
  return val;
}

export function formatBasicNumber(n: number): string {
  if (Object.is(n, -0)) n = 0;
  const str = Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(10)));
  // Classic Microsoft BASIC prints a leading space for non-negative numbers and trailing space
  return n >= 0 ? ` ${str} ` : `${str} `;
}

export function evaluateExpression(
  stream: TokenStream,
  vars: VariableStore,
): BasicValue {
  return parseOr(stream, vars);
}

function parseOr(stream: TokenStream, vars: VariableStore): BasicValue {
  let left = parseAnd(stream, vars);
  while (stream.match('IDENT', 'OR')) {
    const right = parseAnd(stream, vars);
    left = expectNumber(left) | expectNumber(right);
  }
  return left;
}

function parseAnd(stream: TokenStream, vars: VariableStore): BasicValue {
  let left = parseNot(stream, vars);
  while (stream.match('IDENT', 'AND')) {
    const right = parseNot(stream, vars);
    left = expectNumber(left) & expectNumber(right);
  }
  return left;
}

function parseNot(stream: TokenStream, vars: VariableStore): BasicValue {
  if (stream.match('IDENT', 'NOT')) {
    const val = expectNumber(parseNot(stream, vars));
    return ~val;
  }
  return parseComparison(stream, vars);
}

const RELATIONAL_OPS = new Set(['=', '<>', '<', '<=', '>', '>=']);

function parseComparison(stream: TokenStream, vars: VariableStore): BasicValue {
  let left = parseAdditive(stream, vars);
  while (
    stream.peek().type === 'OPERATOR' &&
    RELATIONAL_OPS.has(stream.peek().value)
  ) {
    const op = stream.next().value;
    const right = parseAdditive(stream, vars);
    if (typeof left !== typeof right) {
      throw new BasicError('Type mismatch');
    }
    let result = false;
    switch (op) {
      case '=':
        result = left === right;
        break;
      case '<>':
        result = left !== right;
        break;
      case '<':
        result = left < right;
        break;
      case '<=':
        result = left <= right;
        break;
      case '>':
        result = left > right;
        break;
      case '>=':
        result = left >= right;
        break;
    }
    left = result ? -1 : 0;
  }
  return left;
}

function parseAdditive(stream: TokenStream, vars: VariableStore): BasicValue {
  let left = parseMultiplicative(stream, vars);
  while (
    stream.peek().type === 'OPERATOR' &&
    (stream.peek().value === '+' || stream.peek().value === '-')
  ) {
    const op = stream.next().value;
    const right = parseMultiplicative(stream, vars);
    if (op === '+') {
      if (typeof left === 'string' && typeof right === 'string') {
        left = left + right;
      } else if (typeof left === 'number' && typeof right === 'number') {
        left = left + right;
      } else {
        throw new BasicError('Type mismatch');
      }
    } else {
      left = expectNumber(left) - expectNumber(right);
    }
  }
  return left;
}

function parseMultiplicative(
  stream: TokenStream,
  vars: VariableStore,
): BasicValue {
  let left = parseUnary(stream, vars);
  for (;;) {
    const tok = stream.peek();
    if (tok.type === 'OPERATOR' && (tok.value === '*' || tok.value === '/')) {
      stream.next();
      const right = expectNumber(parseUnary(stream, vars));
      const lnum = expectNumber(left);
      if (tok.value === '*') {
        left = lnum * right;
      } else {
        if (right === 0) {
          throw new BasicError('Division by zero');
        }
        left = lnum / right;
      }
    } else if (tok.type === 'IDENT' && tok.value === 'MOD') {
      stream.next();
      const right = Math.trunc(expectNumber(parseUnary(stream, vars)));
      const lnum = Math.trunc(expectNumber(left));
      if (right === 0) {
        throw new BasicError('Division by zero');
      }
      left = lnum % right;
    } else {
      break;
    }
  }
  return left;
}

function parseUnary(stream: TokenStream, vars: VariableStore): BasicValue {
  if (stream.match('OPERATOR', '+')) {
    return expectNumber(parseUnary(stream, vars));
  }
  if (stream.match('OPERATOR', '-')) {
    return -expectNumber(parseUnary(stream, vars));
  }
  return parsePower(stream, vars);
}

function parsePower(stream: TokenStream, vars: VariableStore): BasicValue {
  const base = parsePrimary(stream, vars);
  if (stream.match('OPERATOR', '^')) {
    const exp = expectNumber(parseUnary(stream, vars));
    return Math.pow(expectNumber(base), exp);
  }
  return base;
}

function parseArgList(
  stream: TokenStream,
  vars: VariableStore,
): BasicValue[] {
  stream.expect('LPAREN');
  const args: BasicValue[] = [];
  if (!stream.match('RPAREN')) {
    args.push(evaluateExpression(stream, vars));
    while (stream.match('COMMA')) {
      args.push(evaluateExpression(stream, vars));
    }
    stream.expect('RPAREN');
  }
  return args;
}

function callBuiltinFunction(
  name: string,
  args: BasicValue[],
  vars: VariableStore,
): BasicValue | null {
  switch (name) {
    case 'INT':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.floor(expectNumber(args[0]));
    case 'FIX':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.trunc(expectNumber(args[0]));
    case 'ABS':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.abs(expectNumber(args[0]));
    case 'SGN':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.sign(expectNumber(args[0]));
    case 'SQR': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const v = expectNumber(args[0]);
      if (v < 0) throw new BasicError('Illegal function call');
      return Math.sqrt(v);
    }
    case 'SIN':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.sin(expectNumber(args[0]));
    case 'COS':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.cos(expectNumber(args[0]));
    case 'TAN':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.tan(expectNumber(args[0]));
    case 'ATN':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.atan(expectNumber(args[0]));
    case 'EXP':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return Math.exp(expectNumber(args[0]));
    case 'LOG': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const v = expectNumber(args[0]);
      if (v <= 0) throw new BasicError('Illegal function call');
      return Math.log(v);
    }
    case 'RND':
      if (args.length > 1) throw new BasicError('Syntax error');
      return Math.random();
    case 'LEN':
      if (args.length !== 1) throw new BasicError('Syntax error');
      return expectString(args[0]).length;
    case 'LEFT$': {
      if (args.length !== 2) throw new BasicError('Syntax error');
      const s = expectString(args[0]);
      const n = Math.trunc(expectNumber(args[1]));
      if (n < 0) throw new BasicError('Illegal function call');
      return s.slice(0, n);
    }
    case 'RIGHT$': {
      if (args.length !== 2) throw new BasicError('Syntax error');
      const s = expectString(args[0]);
      const n = Math.trunc(expectNumber(args[1]));
      if (n < 0) throw new BasicError('Illegal function call');
      return n === 0 ? '' : s.slice(-n);
    }
    case 'MID$': {
      if (args.length < 2 || args.length > 3) throw new BasicError('Syntax error');
      const s = expectString(args[0]);
      const start = Math.trunc(expectNumber(args[1]));
      if (start < 1) throw new BasicError('Illegal function call');
      if (args.length === 2) {
        return s.slice(start - 1);
      }
      const len = Math.trunc(expectNumber(args[2]));
      if (len < 0) throw new BasicError('Illegal function call');
      return s.slice(start - 1, start - 1 + len);
    }
    case 'CHR$': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const code = Math.trunc(expectNumber(args[0]));
      if (code < 0 || code > 0xffff) throw new BasicError('Illegal function call');
      return String.fromCharCode(code);
    }
    case 'ASC': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const s = expectString(args[0]);
      if (s.length === 0) throw new BasicError('Illegal function call');
      return s.charCodeAt(0);
    }
    case 'STR$': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const n = expectNumber(args[0]);
      return n >= 0 ? ` ${n}` : String(n);
    }
    case 'VAL': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const parsed = Number.parseFloat(expectString(args[0]).trim());
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    case 'SPC': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const n = Math.max(0, Math.min(255, Math.trunc(expectNumber(args[0]))));
      return ' '.repeat(n);
    }
    case 'STRING$': {
      if (args.length !== 2) throw new BasicError('Syntax error');
      const n = Math.max(0, Math.min(255, Math.trunc(expectNumber(args[0]))));
      const ch =
        typeof args[1] === 'string'
          ? (args[1][0] ?? '')
          : String.fromCharCode(Math.trunc(args[1]));
      return ch.repeat(n);
    }
    case 'FRE': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      return vars.getFreeBytes ? vars.getFreeBytes() : 15237;
    }
    case 'PEEK': {
      if (args.length !== 1) throw new BasicError('Syntax error');
      const addr = Math.trunc(expectNumber(args[0]));
      if (addr < 0 || addr > 65535) {
        throw new BasicError('Illegal function call');
      }
      return vars.peek ? vars.peek(addr) : 0;
    }
    default:
      return null;
  }
}

function parsePrimary(stream: TokenStream, vars: VariableStore): BasicValue {
  const tok = stream.peek();

  if (tok.type === 'NUMBER') {
    stream.next();
    return Number.parseFloat(tok.value);
  }

  if (tok.type === 'STRING') {
    stream.next();
    return tok.value;
  }

  if (tok.type === 'LPAREN') {
    stream.next();
    const val = evaluateExpression(stream, vars);
    stream.expect('RPAREN');
    return val;
  }

  if (tok.type === 'IDENT') {
    stream.next();
    // Built-in function call
    if (stream.peek().type === 'LPAREN') {
      const args = parseArgList(stream, vars);
      const result = callBuiltinFunction(tok.value, args, vars);
      if (result === null) {
        throw new BasicError('Syntax error');
      }
      return result;
    }
    if (tok.value === 'RND') {
      return Math.random();
    }
    return vars.get(tok.value);
  }

  throw new BasicError('Syntax error');
}
