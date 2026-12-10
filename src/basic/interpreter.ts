/**
 * GS-BASIC V1.0 Interpreter Runtime.
 *
 * Supports:
 * - System:   RUN, LIST, NEW, CLS, STOP, CONT, END, REM (')
 * - Control:  PRINT (?), INPUT, LET (explicit/implicit), IF...THEN...[ELSE],
 *             GOTO, GOSUB, RETURN, FOR...TO...[STEP]...NEXT
 * - Graphics: SCREEN, COLOR, PSET, LINE (with B / BF box options)
 * - Sound:    BEEP, SOUND
 */

import { BasicError } from './errors.ts';
import {
  evaluateExpression,
  expectNumber,
  expectString,
  formatBasicNumber,
  isStringVarName,
  TokenStream,
  type BasicValue,
  type VariableStore,
} from './evaluator.ts';
import { tokenize, type Token } from './lexer.ts';
import { ProgramStore } from './programStore.ts';

export interface BasicIO {
  print(text: string): void;
  println(text?: string): void;
  advancePrintZone(): void;
  getCursorCol(): number;
  cls(): void;
  locate?(col: number, row: number): void;
  setScreenMode(mode: number, page?: number): void;
  setColorIndex(fg?: number, bg?: number): void;
  pset(x: number, y: number, colorIndex?: number): void;
  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    colorIndex?: number,
    boxMode?: 'B' | 'BF',
  ): void;
  beep(): Promise<void>;
  soundPsg(register: number, value: number): void;
  play(channels: readonly string[]): Promise<void>;
  stopSound(): void;
  readLine(): Promise<string | null>;
  setKeyBarVisible?(visible: boolean): void;
  setFunctionKey?(keyNumber: number, text: string): void;
  getFunctionKeys?(): readonly string[];
  saveTape?(name: string, lines: readonly string[]): void;
  loadTape?(name: string): readonly string[] | null;
  enterAutoMode?(startLine: number, step: number): void;
}

interface CompiledLine {
  readonly lineNumber: number;
  readonly statements: readonly (readonly Token[])[];
}

interface ForFrame {
  readonly varName: string;
  readonly limit: number;
  readonly step: number;
  readonly loopLineIndex: number;
  readonly loopStmtIndex: number;
}

interface GosubFrame {
  readonly returnLineIndex: number;
  readonly returnStmtIndex: number;
}

interface ContinueState {
  readonly lineIndex: number;
  readonly stmtIndex: number;
  readonly compiled: readonly CompiledLine[];
}

type FlowAction =
  | { readonly kind: 'next' }
  | { readonly kind: 'jump'; readonly lineNumber: number }
  | { readonly kind: 'gotoIndex'; readonly lineIndex: number; readonly stmtIndex: number }
  | { readonly kind: 'end' }
  | { readonly kind: 'stop' }
  | { readonly kind: 'auto' }
  | { readonly kind: 'run'; readonly startLine?: number };

const YIELD_INTERVAL_STEPS = 200;

/**
 * Splits a tokenized line into colon-separated statements, keeping IF...THEN...ELSE
 * bodies intact so multi-statement THEN/ELSE branches stay attached to the IF.
 */
function splitStatements(tokens: readonly Token[]): Token[][] {
  const statements: Token[][] = [];
  let current: Token[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'EOF') break;

    // An IF statement owns the remainder of the line (including : inside THEN/ELSE)
    if (current.length === 0 && tok.type === 'IDENT' && tok.value === 'IF') {
      const rest = tokens.slice(i, tokens.length - 1);
      rest.push({ type: 'EOF', value: '', pos: tok.pos });
      statements.push(rest);
      return statements;
    }

    if (tok.type === 'COLON') {
      if (current.length > 0) {
        current.push({ type: 'EOF', value: '', pos: tok.pos });
        statements.push(current);
        current = [];
      }
      continue;
    }

    current.push(tok);
  }

  if (current.length > 0) {
    current.push({ type: 'EOF', value: '', pos: 0 });
    statements.push(current);
  }

  return statements;
}

function splitTopLevelByColon(tokens: readonly Token[]): Token[][] {
  const result: Token[][] = [];
  let current: Token[] = [];
  for (const tok of tokens) {
    if (tok.type === 'EOF') break;
    if (tok.type === 'COLON') {
      if (current.length > 0) {
        current.push({ type: 'EOF', value: '', pos: tok.pos });
        result.push(current);
        current = [];
      }
      continue;
    }
    current.push(tok);
  }
  if (current.length > 0) {
    current.push({ type: 'EOF', value: '', pos: 0 });
    result.push(current);
  }
  return result;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export class BasicInterpreter {
  readonly store = new ProgramStore();
  private readonly io: BasicIO;
  private readonly variables = new Map<string, BasicValue>();
  private readonly memory = new Uint8Array(65536);
  private readonly varStore: VariableStore;

  private forStack: ForFrame[] = [];
  private gosubStack: GosubFrame[] = [];
  private continueState: ContinueState | null = null;
  private running = false;
  private breakRequested = false;

  private lastGfxX = 0;
  private lastGfxY = 0;

  constructor(io: BasicIO) {
    this.io = io;
    this.varStore = {
      get: (name: string) => this.getVariable(name),
      set: (name: string, value: BasicValue) => this.setVariable(name, value),
      getFreeBytes: () => this.store.getFreeBytes(),
      peek: (address: number) => this.memory[address & 0xffff],
    };
  }

  isRunning(): boolean {
    return this.running;
  }

  requestBreak(): void {
    this.breakRequested = true;
    this.io.stopSound();
  }

  getVariable(name: string): BasicValue {
    const key = name.toUpperCase();
    const existing = this.variables.get(key);
    if (existing !== undefined) return existing;
    return isStringVarName(key) ? '' : 0;
  }

  setVariable(name: string, value: BasicValue): void {
    const key = name.toUpperCase();
    const expectsStr = isStringVarName(key);
    if (expectsStr && typeof value !== 'string') {
      throw new BasicError('Type mismatch');
    }
    if (!expectsStr && typeof value !== 'number') {
      throw new BasicError('Type mismatch');
    }
    this.variables.set(key, value);
  }

  /**
   * Entry point for lines typed at the Ready prompt.
   * Returns true if a Ready prompt should be printed afterwards.
   */
  async submitLine(rawLine: string): Promise<boolean> {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) {
      return false;
    }

    // Numbered program line: store or delete without printing Ready
    const lineMatch = trimmed.match(/^(\d+)(?:\s+(.*)|$)/);
    if (lineMatch) {
      const lineNum = Number.parseInt(lineMatch[1], 10);
      const body = lineMatch[2] ?? '';
      try {
        this.store.setLine(lineNum, body);
        this.continueState = null;
      } catch (err) {
        this.reportError(err);
        return true;
      }
      return false;
    }

    // Direct-mode execution
    try {
      this.breakRequested = false;
      const tokens = tokenize(trimmed);
      const statements = splitStatements(tokens);

      for (const stmtTokens of statements) {
        const action = await this.executeStatement(stmtTokens, null);
        if (action.kind === 'run') {
          await this.runProgram(action.startLine);
          break;
        }
        if (action.kind === 'jump') {
          await this.runProgram(action.lineNumber, false);
          break;
        }
        if (action.kind === 'auto') {
          return false;
        }
        if (action.kind === 'end' || action.kind === 'stop') {
          break;
        }
      }
    } catch (err) {
      this.reportError(err);
    }
    return true;
  }

  private reportError(err: unknown, lineNumber?: number): void {
    if (err instanceof BasicError) {
      const formatted =
        err.lineNumber === undefined && lineNumber !== undefined
          ? new BasicError(err.message, lineNumber).format()
          : err.format();
      this.io.println(`?${formatted}`);
    } else if (err instanceof Error) {
      this.io.println(`?${err.message}`);
    } else {
      this.io.println('?Syntax error');
    }
  }

  private compileProgram(): CompiledLine[] {
    return this.store.getSortedLines().map(({ lineNumber, source }) => {
      try {
        const tokens = tokenize(source);
        return {
          lineNumber,
          statements: splitStatements(tokens),
        };
      } catch (err) {
        if (err instanceof BasicError) {
          throw new BasicError(err.message, lineNumber);
        }
        throw err;
      }
    });
  }

  private findLineIndex(compiled: readonly CompiledLine[], lineNumber: number): number {
    const idx = compiled.findIndex((line) => line.lineNumber === lineNumber);
    if (idx === -1) {
      throw new BasicError('Undefined line');
    }
    return idx;
  }

  async runProgram(startLine?: number, resetState = true): Promise<void> {
    if (resetState) {
      this.variables.clear();
      this.forStack = [];
      this.gosubStack = [];
      this.continueState = null;
      this.lastGfxX = 0;
      this.lastGfxY = 0;
    }

    const compiled = this.compileProgram();
    if (compiled.length === 0) return;

    const initialIndex =
      startLine !== undefined ? this.findLineIndex(compiled, startLine) : 0;

    await this.executeProgramLoop(compiled, initialIndex, 0);
  }

  private async resumeProgram(): Promise<void> {
    if (!this.continueState) {
      throw new BasicError("Can't continue");
    }
    const { compiled, lineIndex, stmtIndex } = this.continueState;
    this.continueState = null;
    await this.executeProgramLoop(compiled, lineIndex, stmtIndex);
  }

  private async executeProgramLoop(
    compiled: readonly CompiledLine[],
    startLineIndex: number,
    startStmtIndex: number,
  ): Promise<void> {
    this.running = true;
    this.breakRequested = false;

    let lineIndex = startLineIndex;
    let stmtIndex = startStmtIndex;
    let stepsSinceYield = 0;

    try {
      while (lineIndex < compiled.length) {
        const currentLine = compiled[lineIndex];

        if (stmtIndex >= currentLine.statements.length) {
          lineIndex++;
          stmtIndex = 0;
          continue;
        }

        if (this.breakRequested) {
          this.continueState = { compiled, lineIndex, stmtIndex };
          this.io.println(`Break in ${currentLine.lineNumber}`);
          return;
        }

        const stmtTokens = currentLine.statements[stmtIndex];
        let action: FlowAction;
        try {
          action = await this.executeStatement(stmtTokens, {
            compiled,
            lineIndex,
            stmtIndex,
            lineNumber: currentLine.lineNumber,
          });
        } catch (err) {
          if (err instanceof BasicError && err.lineNumber === undefined) {
            throw new BasicError(err.message, currentLine.lineNumber);
          }
          throw err;
        }

        if (this.breakRequested) {
          const nextStmt = stmtIndex + 1;
          const resumeLine =
            nextStmt < currentLine.statements.length ? lineIndex : lineIndex + 1;
          const resumeStmt =
            nextStmt < currentLine.statements.length ? nextStmt : 0;
          this.continueState = {
            compiled,
            lineIndex: resumeLine,
            stmtIndex: resumeStmt,
          };
          this.io.println(`Break in ${currentLine.lineNumber}`);
          return;
        }

        switch (action.kind) {
          case 'next':
            stmtIndex++;
            break;
          case 'jump':
            lineIndex = this.findLineIndex(compiled, action.lineNumber);
            stmtIndex = 0;
            break;
          case 'gotoIndex':
            lineIndex = action.lineIndex;
            stmtIndex = action.stmtIndex;
            break;
          case 'stop': {
            const nextStmt = stmtIndex + 1;
            const resumeLine =
              nextStmt < currentLine.statements.length ? lineIndex : lineIndex + 1;
            const resumeStmt =
              nextStmt < currentLine.statements.length ? nextStmt : 0;
            this.continueState = {
              compiled,
              lineIndex: resumeLine,
              stmtIndex: resumeStmt,
            };
            this.io.println(`Break in ${currentLine.lineNumber}`);
            return;
          }
          case 'end':
            return;
          case 'run':
            await this.runProgram(action.startLine, true);
            return;
        }

        stepsSinceYield++;
        if (stepsSinceYield >= YIELD_INTERVAL_STEPS) {
          stepsSinceYield = 0;
          await yieldToEventLoop();
        }
      }
    } finally {
      this.running = false;
    }
  }

  private async executeStatement(
    tokens: readonly Token[],
    ctx: {
      readonly compiled: readonly CompiledLine[];
      readonly lineIndex: number;
      readonly stmtIndex: number;
      readonly lineNumber: number;
    } | null,
  ): Promise<FlowAction> {
    const stream = new TokenStream(tokens);
    if (stream.isAtEnd()) return { kind: 'next' };

    const first = stream.peek();
    if (first.type === 'REM') {
      return { kind: 'next' };
    }

    if (first.type !== 'IDENT') {
      throw new BasicError('Syntax error');
    }

    const keyword = first.value;

    switch (keyword) {
      case 'REM':
        return { kind: 'next' };

      case 'CLS':
        stream.next();
        this.io.cls();
        return { kind: 'next' };

      case 'NEW':
        stream.next();
        this.store.clear();
        this.variables.clear();
        this.forStack = [];
        this.gosubStack = [];
        this.continueState = null;
        return { kind: 'end' };

      case 'CLEAR':
        stream.next();
        this.variables.clear();
        this.forStack = [];
        this.gosubStack = [];
        return { kind: 'next' };

      case 'DELETE':
        stream.next();
        this.executeDelete(stream);
        return { kind: 'end' };

      case 'AUTO':
        stream.next();
        if (ctx !== null) {
          throw new BasicError('Illegal direct');
        }
        this.executeAuto(stream);
        return { kind: 'auto' };

      case 'LIST':
        stream.next();
        this.executeList(stream);
        return { kind: 'next' };

      case 'RUN': {
        stream.next();
        let startLine: number | undefined;
        if (!stream.isAtEnd()) {
          startLine = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        }
        return { kind: 'run', startLine };
      }

      case 'END':
        stream.next();
        return { kind: 'end' };

      case 'STOP':
        stream.next();
        return { kind: 'stop' };

      case 'CONT':
        stream.next();
        if (ctx !== null) {
          throw new BasicError('Illegal direct');
        }
        await this.resumeProgram();
        return { kind: 'end' };

      case 'PRINT':
        stream.next();
        this.executePrint(stream);
        return { kind: 'next' };

      case 'LET':
        stream.next();
        this.executeAssignment(stream);
        return { kind: 'next' };

      case 'INPUT':
        stream.next();
        await this.executeInput(stream);
        return { kind: 'next' };

      case 'GOTO': {
        stream.next();
        const target = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        return { kind: 'jump', lineNumber: target };
      }

      case 'GOSUB': {
        stream.next();
        const target = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        if (!ctx) {
          throw new BasicError('Illegal direct');
        }
        const nextStmt = ctx.stmtIndex + 1;
        const returnLineIndex =
          nextStmt < ctx.compiled[ctx.lineIndex].statements.length
            ? ctx.lineIndex
            : ctx.lineIndex + 1;
        const returnStmtIndex =
          nextStmt < ctx.compiled[ctx.lineIndex].statements.length ? nextStmt : 0;
        this.gosubStack.push({ returnLineIndex, returnStmtIndex });
        return { kind: 'jump', lineNumber: target };
      }

      case 'RETURN': {
        stream.next();
        const frame = this.gosubStack.pop();
        if (!frame) {
          throw new BasicError('RETURN without GOSUB');
        }
        return {
          kind: 'gotoIndex',
          lineIndex: frame.returnLineIndex,
          stmtIndex: frame.returnStmtIndex,
        };
      }

      case 'IF':
        stream.next();
        return this.executeIf(stream, ctx);

      case 'FOR':
        stream.next();
        return this.executeFor(stream, ctx);

      case 'NEXT':
        stream.next();
        return this.executeNext(stream);

      case 'SCREEN': {
        stream.next();
        const mode = expectNumber(evaluateExpression(stream, this.varStore));
        let page: number | undefined;
        if (stream.match('COMMA') && !stream.isAtEnd()) {
          page = expectNumber(evaluateExpression(stream, this.varStore));
        }
        this.io.setScreenMode(mode, page);
        return { kind: 'next' };
      }

      case 'LOCATE': {
        stream.next();
        const col = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        stream.expect('COMMA');
        const row = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        if (!stream.isAtEnd()) {
          throw new BasicError('Syntax error');
        }
        this.io.locate?.(col, row);
        return { kind: 'next' };
      }

      case 'POKE': {
        stream.next();
        const addr = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        stream.expect('COMMA');
        const value = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        if (!stream.isAtEnd()) {
          throw new BasicError('Syntax error');
        }
        if (addr < 0 || addr > 65535 || value < 0 || value > 255) {
          throw new BasicError('Illegal function call');
        }
        this.memory[addr] = value;
        return { kind: 'next' };
      }

      case 'COLOR':
        stream.next();
        this.executeColor(stream);
        return { kind: 'next' };

      case 'PSET':
        stream.next();
        this.executePset(stream);
        return { kind: 'next' };

      case 'LINE':
        stream.next();
        this.executeLine(stream);
        return { kind: 'next' };

      case 'BEEP':
        stream.next();
        await this.io.beep();
        return { kind: 'next' };

      case 'SOUND': {
        stream.next();
        const reg = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        stream.expect('COMMA');
        const val = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        if (!stream.isAtEnd()) {
          throw new BasicError('Syntax error');
        }
        if (reg < 0 || reg > 15 || val < 0 || val > 255) {
          throw new BasicError('Illegal function call');
        }
        this.io.soundPsg(reg, val);
        return { kind: 'next' };
      }

      case 'PLAY': {
        stream.next();
        const channels: string[] = [];
        channels.push(expectString(evaluateExpression(stream, this.varStore)));
        while (stream.match('COMMA')) {
          channels.push(expectString(evaluateExpression(stream, this.varStore)));
        }
        if (!stream.isAtEnd() || channels.length > 3) {
          throw new BasicError('Syntax error');
        }
        await this.io.play(channels);
        return { kind: 'next' };
      }

      case 'KEY':
        stream.next();
        this.executeKey(stream);
        return { kind: 'next' };

      case 'CSAVE':
        stream.next();
        this.executeCsave(stream);
        return { kind: 'next' };

      case 'CLOAD':
        stream.next();
        this.executeCload(stream);
        return { kind: 'next' };

      default:
        // Implicit LET assignment: X = 10
        this.executeAssignment(stream);
        return { kind: 'next' };
    }
  }

  private executeAuto(stream: TokenStream): void {
    let start = 10;
    let step = 10;

    if (!stream.isAtEnd()) {
      if (stream.peek().type !== 'COMMA') {
        start = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
      }
      if (stream.match('COMMA') && !stream.isAtEnd()) {
        step = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
      }
      if (!stream.isAtEnd()) {
        throw new BasicError('Syntax error');
      }
    }

    if (start < 0 || start > 65529 || step <= 0 || step > 65529) {
      throw new BasicError('Illegal function call');
    }

    this.io.enterAutoMode?.(start, step);
  }

  private executeDelete(stream: TokenStream): void {
    if (stream.isAtEnd()) {
      throw new BasicError('Syntax error');
    }

    let start: number | undefined;
    let end: number | undefined;

    if (stream.match('OPERATOR', '-')) {
      end = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
    } else {
      start = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
      if (stream.match('OPERATOR', '-')) {
        if (!stream.isAtEnd()) {
          end = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        }
      } else {
        end = start;
      }
    }

    if (!stream.isAtEnd()) {
      throw new BasicError('Syntax error');
    }

    const removed = this.store.deleteRange(start, end);
    if (removed === 0) {
      throw new BasicError('Illegal function call');
    }
    this.continueState = null;
  }

  private executeList(stream: TokenStream): void {
    let start: number | undefined;
    let end: number | undefined;

    if (!stream.isAtEnd()) {
      if (stream.match('OPERATOR', '-')) {
        end = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
      } else {
        start = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
        if (stream.match('OPERATOR', '-')) {
          if (!stream.isAtEnd()) {
            end = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
          }
        } else {
          end = start;
        }
      }
    }

    for (const line of this.store.getSortedLines(start, end)) {
      this.io.println(`${line.lineNumber} ${line.source}`);
    }
  }

  private executePrint(stream: TokenStream): void {
    if (stream.isAtEnd()) {
      this.io.println();
      return;
    }

    let trailingSeparator = false;

    while (!stream.isAtEnd()) {
      if (stream.match('SEMICOLON')) {
        trailingSeparator = true;
        continue;
      }
      if (stream.match('COMMA')) {
        this.io.advancePrintZone();
        trailingSeparator = true;
        continue;
      }

      trailingSeparator = false;

      // TAB(n) special PRINT formatter
      if (
        stream.peek().type === 'IDENT' &&
        stream.peek().value === 'TAB' &&
        stream.peek(1).type === 'LPAREN'
      ) {
        stream.next();
        stream.expect('LPAREN');
        const targetCol = Math.max(
          0,
          Math.trunc(expectNumber(evaluateExpression(stream, this.varStore))),
        );
        stream.expect('RPAREN');
        const currentCol = this.io.getCursorCol();
        if (targetCol > currentCol) {
          this.io.print(' '.repeat(targetCol - currentCol));
        } else if (targetCol < currentCol) {
          this.io.println();
          if (targetCol > 0) {
            this.io.print(' '.repeat(targetCol));
          }
        }
      } else {
        const val = evaluateExpression(stream, this.varStore);
        if (typeof val === 'number') {
          this.io.print(formatBasicNumber(val));
        } else {
          this.io.print(val);
        }
      }

      if (stream.match('SEMICOLON')) {
        trailingSeparator = true;
      } else if (stream.match('COMMA')) {
        this.io.advancePrintZone();
        trailingSeparator = true;
      } else if (!stream.isAtEnd()) {
        // Adjacent expressions without explicit separator act like ';' in MS BASIC
        continue;
      }
    }

    if (!trailingSeparator) {
      this.io.println();
    }
  }

  private executeAssignment(stream: TokenStream): void {
    const nameTok = stream.expect('IDENT');
    stream.expect('OPERATOR', '=');
    const val = evaluateExpression(stream, this.varStore);
    if (!stream.isAtEnd()) {
      throw new BasicError('Syntax error');
    }
    this.setVariable(nameTok.value, val);
  }

  private async executeInput(stream: TokenStream): Promise<void> {
    let prompt = '? ';

    if (stream.peek().type === 'STRING') {
      const promptText = stream.next().value;
      if (stream.match('SEMICOLON')) {
        prompt = `${promptText}? `;
      } else if (stream.match('COMMA')) {
        prompt = promptText;
      } else {
        throw new BasicError('Syntax error');
      }
    }

    const varNames: string[] = [];
    varNames.push(stream.expect('IDENT').value);
    while (stream.match('COMMA')) {
      varNames.push(stream.expect('IDENT').value);
    }
    if (!stream.isAtEnd()) {
      throw new BasicError('Syntax error');
    }

    for (;;) {
      this.io.print(prompt);
      const raw = await this.io.readLine();
      if (raw === null || this.breakRequested) {
        this.breakRequested = true;
        return;
      }

      const parts = varNames.length === 1 ? [raw] : raw.split(',');
      if (parts.length !== varNames.length) {
        this.io.println('?Redo from start');
        continue;
      }

      let valid = true;
      const parsedValues: BasicValue[] = [];
      for (let i = 0; i < varNames.length; i++) {
        const name = varNames[i];
        const piece = parts[i].trim();
        if (isStringVarName(name)) {
          parsedValues.push(varNames.length === 1 ? raw : piece);
        } else {
          if (piece.length === 0) {
            parsedValues.push(0);
          } else {
            const num = Number(piece);
            if (Number.isNaN(num)) {
              valid = false;
              break;
            }
            parsedValues.push(num);
          }
        }
      }

      if (!valid) {
        this.io.println('?Redo from start');
        continue;
      }

      for (let i = 0; i < varNames.length; i++) {
        this.setVariable(varNames[i], parsedValues[i]);
      }
      return;
    }
  }

  private async executeIf(
    stream: TokenStream,
    ctx: {
      readonly compiled: readonly CompiledLine[];
      readonly lineIndex: number;
      readonly stmtIndex: number;
      readonly lineNumber: number;
    } | null,
  ): Promise<FlowAction> {
    const cond = expectNumber(evaluateExpression(stream, this.varStore));

    // Classic BASIC allows IF cond THEN ... or IF cond GOTO line
    const hasThen = stream.match('IDENT', 'THEN');
    if (!hasThen && !(stream.peek().type === 'IDENT' && stream.peek().value === 'GOTO')) {
      throw new BasicError('Syntax error');
    }

    // Collect remaining tokens and split at top-level ELSE (respecting nested IFs)
    const remaining: Token[] = [];
    while (!stream.isAtEnd()) {
      remaining.push(stream.next());
    }

    let elseIdx = -1;
    let depth = 0;
    for (let i = 0; i < remaining.length; i++) {
      const tok = remaining[i];
      if (tok.type === 'IDENT' && tok.value === 'IF') {
        depth++;
      } else if (tok.type === 'IDENT' && tok.value === 'ELSE') {
        if (depth === 0) {
          elseIdx = i;
          break;
        }
        depth--;
      }
    }

    const thenTokens = elseIdx >= 0 ? remaining.slice(0, elseIdx) : remaining;
    const elseTokens = elseIdx >= 0 ? remaining.slice(elseIdx + 1) : [];
    const branch = cond !== 0 ? thenTokens : elseTokens;

    if (branch.length === 0) {
      return { kind: 'next' };
    }

    // Shorthand line number jump: IF X = 1 THEN 100
    if (branch.length === 1 && branch[0].type === 'NUMBER') {
      return { kind: 'jump', lineNumber: Math.trunc(Number(branch[0].value)) };
    }

    const branchStatements = splitTopLevelByColon(branch);
    for (const stmt of branchStatements) {
      const action = await this.executeStatement(stmt, ctx);
      if (action.kind !== 'next') {
        return action;
      }
    }
    return { kind: 'next' };
  }

  private executeFor(
    stream: TokenStream,
    ctx: {
      readonly compiled: readonly CompiledLine[];
      readonly lineIndex: number;
      readonly stmtIndex: number;
      readonly lineNumber: number;
    } | null,
  ): FlowAction {
    if (!ctx) {
      throw new BasicError('Illegal direct');
    }
    const varName = stream.expect('IDENT').value;
    if (isStringVarName(varName)) {
      throw new BasicError('Type mismatch');
    }
    stream.expect('OPERATOR', '=');
    const startVal = expectNumber(evaluateExpression(stream, this.varStore));
    stream.expect('IDENT', 'TO');
    const limit = expectNumber(evaluateExpression(stream, this.varStore));

    let step = 1;
    if (stream.match('IDENT', 'STEP')) {
      step = expectNumber(evaluateExpression(stream, this.varStore));
    }
    if (!stream.isAtEnd()) {
      throw new BasicError('Syntax error');
    }

    this.setVariable(varName, startVal);

    // Replace existing FOR frame with same loop variable if re-entered
    const existingIdx = this.forStack.findIndex((f) => f.varName === varName);
    if (existingIdx !== -1) {
      this.forStack = this.forStack.slice(0, existingIdx);
    }

    const nextStmt = ctx.stmtIndex + 1;
    const loopLineIndex =
      nextStmt < ctx.compiled[ctx.lineIndex].statements.length
        ? ctx.lineIndex
        : ctx.lineIndex + 1;
    const loopStmtIndex =
      nextStmt < ctx.compiled[ctx.lineIndex].statements.length ? nextStmt : 0;

    this.forStack.push({
      varName,
      limit,
      step,
      loopLineIndex,
      loopStmtIndex,
    });

    return { kind: 'next' };
  }

  private executeNext(stream: TokenStream): FlowAction {
    const varNames: (string | undefined)[] = [];
    if (stream.isAtEnd()) {
      varNames.push(undefined);
    } else {
      varNames.push(stream.expect('IDENT').value);
      while (stream.match('COMMA')) {
        varNames.push(stream.expect('IDENT').value);
      }
      if (!stream.isAtEnd()) {
        throw new BasicError('Syntax error');
      }
    }

    for (const requestedVar of varNames) {
      if (this.forStack.length === 0) {
        throw new BasicError('NEXT without FOR');
      }

      let frameIndex = this.forStack.length - 1;
      if (requestedVar !== undefined) {
        while (frameIndex >= 0 && this.forStack[frameIndex].varName !== requestedVar) {
          frameIndex--;
        }
        if (frameIndex < 0) {
          throw new BasicError('NEXT without FOR');
        }
        // Discard any inner unclosed loops
        this.forStack = this.forStack.slice(0, frameIndex + 1);
      }

      const frame = this.forStack[frameIndex];
      const current = expectNumber(this.getVariable(frame.varName));
      const nextVal = current + frame.step;
      this.setVariable(frame.varName, nextVal);

      const keepLooping =
        frame.step >= 0 ? nextVal <= frame.limit : nextVal >= frame.limit;

      if (keepLooping) {
        return {
          kind: 'gotoIndex',
          lineIndex: frame.loopLineIndex,
          stmtIndex: frame.loopStmtIndex,
        };
      }

      this.forStack.pop();
    }

    return { kind: 'next' };
  }

  private executeColor(stream: TokenStream): void {
    let fg: number | undefined;
    let bg: number | undefined;

    if (!stream.isAtEnd() && stream.peek().type !== 'COMMA') {
      fg = expectNumber(evaluateExpression(stream, this.varStore));
    }
    if (stream.match('COMMA')) {
      if (!stream.isAtEnd() && stream.peek().type !== 'COMMA') {
        bg = expectNumber(evaluateExpression(stream, this.varStore));
      }
      // Optional 3rd border color argument ignored gracefully
      if (stream.match('COMMA') && !stream.isAtEnd()) {
        evaluateExpression(stream, this.varStore);
      }
    }

    this.io.setColorIndex(fg, bg);
  }

  private parsePoint(stream: TokenStream): [number, number] {
    if (stream.match('LPAREN')) {
      const x = expectNumber(evaluateExpression(stream, this.varStore));
      stream.expect('COMMA');
      const y = expectNumber(evaluateExpression(stream, this.varStore));
      stream.expect('RPAREN');
      return [x, y];
    }
    const x = expectNumber(evaluateExpression(stream, this.varStore));
    stream.expect('COMMA');
    const y = expectNumber(evaluateExpression(stream, this.varStore));
    return [x, y];
  }

  private executePset(stream: TokenStream): void {
    const [x, y] = this.parsePoint(stream);
    let color: number | undefined;
    if (stream.match('COMMA')) {
      color = expectNumber(evaluateExpression(stream, this.varStore));
    }
    this.lastGfxX = x;
    this.lastGfxY = y;
    this.io.pset(x, y, color);
  }

  private executeLine(stream: TokenStream): void {
    let x1 = this.lastGfxX;
    let y1 = this.lastGfxY;

    if (!stream.match('OPERATOR', '-')) {
      [x1, y1] = this.parsePoint(stream);
      if (!stream.match('OPERATOR', '-') && !stream.match('COMMA')) {
        throw new BasicError('Syntax error');
      }
    }

    const [x2, y2] = this.parsePoint(stream);

    let color: number | undefined;
    let boxMode: 'B' | 'BF' | undefined;

    if (stream.match('COMMA')) {
      if (!stream.isAtEnd() && stream.peek().type !== 'COMMA') {
        color = expectNumber(evaluateExpression(stream, this.varStore));
      }
      if (stream.match('COMMA')) {
        const modeTok = stream.expect('IDENT').value;
        if (modeTok === 'B' || modeTok === 'BF') {
          boxMode = modeTok;
        } else {
          throw new BasicError('Syntax error');
        }
      }
    }

    this.lastGfxX = x2;
    this.lastGfxY = y2;
    this.io.line(x1, y1, x2, y2, color, boxMode);
  }

  private executeKey(stream: TokenStream): void {
    if (stream.match('IDENT', 'ON')) {
      this.io.setKeyBarVisible?.(true);
      return;
    }
    if (stream.match('IDENT', 'OFF')) {
      this.io.setKeyBarVisible?.(false);
      return;
    }
    if (stream.match('IDENT', 'LIST')) {
      const keys = this.io.getFunctionKeys?.() ?? [];
      for (let i = 0; i < keys.length; i++) {
        const display = keys[i].replace(/\r/g, '<CR>');
        this.io.println(`F${i + 1} ${display}`);
      }
      return;
    }

    const keyNum = Math.trunc(expectNumber(evaluateExpression(stream, this.varStore)));
    if (keyNum < 1 || keyNum > 10) {
      throw new BasicError('Illegal function call');
    }
    stream.expect('COMMA');
    const text = expectString(evaluateExpression(stream, this.varStore));
    if (!stream.isAtEnd()) {
      throw new BasicError('Syntax error');
    }
    this.io.setFunctionKey?.(keyNum, text);
  }

  private executeCsave(stream: TokenStream): void {
    let name = 'DEFAULT';
    if (!stream.isAtEnd()) {
      name = expectString(evaluateExpression(stream, this.varStore)).trim() || 'DEFAULT';
    }
    const lines = this.store
      .getSortedLines()
      .map((l) => `${l.lineNumber} ${l.source}`);
    this.io.saveTape?.(name, lines);
    this.io.println(`Saved "${name}"`);
  }

  private executeCload(stream: TokenStream): void {
    let name = 'DEFAULT';
    if (!stream.isAtEnd()) {
      name = expectString(evaluateExpression(stream, this.varStore)).trim() || 'DEFAULT';
    }
    const loaded = this.io.loadTape?.(name) ?? null;
    if (!loaded) {
      throw new BasicError('File not found');
    }
    this.store.clear();
    this.continueState = null;
    for (const raw of loaded) {
      const match = raw.match(/^(\d+)\s+(.*)$/);
      if (match) {
        this.store.setLine(Number.parseInt(match[1], 10), match[2]);
      }
    }
    this.io.println(`Loaded "${name}"`);
  }

  // Exported helper used for unit testing string expression formatting
  evalStringExpr(expr: string): string {
    const stream = new TokenStream(tokenize(expr));
    return expectString(evaluateExpression(stream, this.varStore));
  }
}
