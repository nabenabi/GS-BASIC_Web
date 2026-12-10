/**
 * Line-numbered BASIC program memory store (e.g. 10 CLS, 20 PRINT "HI").
 */

export interface ProgramLine {
  readonly lineNumber: number;
  readonly source: string;
}

export const BASE_USER_MEMORY = 15237;
const MAX_LINE_NUMBER = 65529;

export class ProgramStore {
  private readonly lines = new Map<number, string>();

  setLine(lineNumber: number, source: string): void {
    if (
      !Number.isInteger(lineNumber) ||
      lineNumber < 0 ||
      lineNumber > MAX_LINE_NUMBER
    ) {
      throw new Error('Syntax error');
    }

    const trimmed = source.trim();
    if (trimmed.length === 0) {
      this.lines.delete(lineNumber);
    } else {
      this.lines.set(lineNumber, trimmed);
    }
  }

  deleteLine(lineNumber: number): void {
    this.lines.delete(lineNumber);
  }

  deleteRange(start?: number, end?: number): number {
    let removed = 0;
    for (const num of this.getLineNumbers()) {
      if (start !== undefined && num < start) continue;
      if (end !== undefined && num > end) continue;
      this.lines.delete(num);
      removed++;
    }
    return removed;
  }

  clear(): void {
    this.lines.clear();
  }

  hasLine(lineNumber: number): boolean {
    return this.lines.has(lineNumber);
  }

  getLine(lineNumber: number): string | undefined {
    return this.lines.get(lineNumber);
  }

  getLineNumbers(): number[] {
    return [...this.lines.keys()].sort((a, b) => a - b);
  }

  getSortedLines(start?: number, end?: number): ProgramLine[] {
    return this.getLineNumbers()
      .filter((num) => {
        if (start !== undefined && num < start) return false;
        if (end !== undefined && num > end) return false;
        return true;
      })
      .map((lineNumber) => ({
        lineNumber,
        source: this.lines.get(lineNumber)!,
      }));
  }

  getUsedBytes(): number {
    let bytes = 0;
    for (const source of this.lines.values()) {
      // Approximate 5-byte line header (next ptr + line num + NUL) + source length
      bytes += 5 + source.length;
    }
    return bytes;
  }

  getFreeBytes(): number {
    return Math.max(0, BASE_USER_MEMORY - this.getUsedBytes());
  }

  isEmpty(): boolean {
    return this.lines.size === 0;
  }
}
