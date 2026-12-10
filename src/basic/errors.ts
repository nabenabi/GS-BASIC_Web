/**
 * Classic GS-BASIC / Microsoft BASIC runtime and syntax error representation.
 */

export class BasicError extends Error {
  readonly lineNumber?: number;

  constructor(message: string, lineNumber?: number) {
    super(message);
    this.name = 'BasicError';
    this.lineNumber = lineNumber;
  }

  format(): string {
    if (this.lineNumber !== undefined) {
      return `${this.message} in ${this.lineNumber}`;
    }
    return this.message;
  }
}
