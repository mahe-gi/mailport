import type { SmtpResponse } from './types.js';

export interface SmtpResponseParserOptions {
  readonly maxLineLengthBytes?: number; // Default 998 bytes
  readonly maxTotalResponseBytes?: number; // Default 65,536 bytes (64 KB)
  readonly maxResponseLines?: number; // Default 100 lines
}

/**
 * Incremental, byte-oriented SMTP response parser.
 * Handles multiline replies (250-...), TCP chunk fragmentation, and bounds enforcement.
 */
export class SmtpResponseParser {
  readonly #maxLineLengthBytes: number;
  readonly #maxTotalResponseBytes: number;
  readonly #maxResponseLines: number;

  #buffer: Uint8Array = new Uint8Array(0);
  #lines: string[] = [];
  #currentCode: number | null = null;
  #currentEnhancedCode: string | undefined = undefined;

  constructor(options?: SmtpResponseParserOptions) {
    this.#maxLineLengthBytes = options?.maxLineLengthBytes ?? 998;
    this.#maxTotalResponseBytes = options?.maxTotalResponseBytes ?? 65536;
    this.#maxResponseLines = options?.maxResponseLines ?? 100;
  }

  /**
   * Pushes incoming socket chunk bytes into the parser buffer.
   * Returns a complete `SmtpResponse` if one is fully parsed, or `null` if more chunks are needed.
   */
  push(chunk: Uint8Array): SmtpResponse | null {
    if (chunk.length === 0) {
      return null;
    }

    // Append chunk to buffer
    const nextBuffer = new Uint8Array(this.#buffer.length + chunk.length);
    nextBuffer.set(this.#buffer, 0);
    nextBuffer.set(chunk, this.#buffer.length);
    this.#buffer = nextBuffer;

    if (this.#buffer.length > this.#maxTotalResponseBytes) {
      throw new Error(
        `SMTP response exceeded maximum total size limit of ${this.#maxTotalResponseBytes} bytes`,
      );
    }

    // Process complete CRLF-terminated lines in buffer
    while (true) {
      const crlfIndex = findCrlf(this.#buffer);
      if (crlfIndex === -1) {
        // Line incomplete; check if partial line exceeds maximum length limit
        if (this.#buffer.length > this.#maxLineLengthBytes + 2) {
          throw new Error(
            `SMTP response line exceeded maximum length limit of ${this.#maxLineLengthBytes} bytes`,
          );
        }
        return null;
      }

      const lineBytes = this.#buffer.subarray(0, crlfIndex);
      this.#buffer = this.#buffer.subarray(crlfIndex + 2);

      if (lineBytes.length > this.#maxLineLengthBytes) {
        throw new Error(
          `SMTP response line exceeded maximum length limit of ${this.#maxLineLengthBytes} bytes`,
        );
      }

      const line = new TextDecoder('utf-8').decode(lineBytes);
      const parsedLine = parseSmtpLine(line);

      if (!parsedLine) {
        throw new Error(`Malformed SMTP response line: "${line}"`);
      }

      if (this.#currentCode !== null && parsedLine.code !== this.#currentCode) {
        throw new Error(
          `Mismatched status code in multiline SMTP response: expected ${this.#currentCode}, got ${parsedLine.code}`,
        );
      }

      this.#currentCode = parsedLine.code;
      if (!this.#currentEnhancedCode && parsedLine.enhancedCode) {
        this.#currentEnhancedCode = parsedLine.enhancedCode;
      }

      this.#lines.push(parsedLine.message);

      if (this.#lines.length > this.#maxResponseLines) {
        throw new Error(
          `SMTP response exceeded maximum line count limit of ${this.#maxResponseLines} lines`,
        );
      }

      if (!parsedLine.isMultiline) {
        // Complete response finished!
        const response: SmtpResponse = {
          code: this.#currentCode,
          enhancedCode: this.#currentEnhancedCode,
          lines: [...this.#lines],
          message: this.#lines.join('\n'),
        };

        // Reset state for next response
        this.#lines = [];
        this.#currentCode = null;
        this.#currentEnhancedCode = undefined;

        return response;
      }
    }
  }

  /**
   * Resets internal buffer state.
   */
  reset(): void {
    this.#buffer = new Uint8Array(0);
    this.#lines = [];
    this.#currentCode = null;
    this.#currentEnhancedCode = undefined;
  }
}

function findCrlf(buffer: Uint8Array): number {
  for (let i = 0; i < buffer.length - 1; i++) {
    if (buffer[i] === 0x0d && buffer[i + 1] === 0x0a) {
      return i;
    }
  }
  return -1;
}

interface ParsedLine {
  readonly code: number;
  readonly isMultiline: boolean;
  readonly enhancedCode?: string;
  readonly message: string;
}

function parseSmtpLine(line: string): ParsedLine | null {
  if (line.length < 3) {
    return null;
  }

  const codeStr = line.substring(0, 3);
  if (!/^\d{3}$/.test(codeStr)) {
    return null;
  }

  const code = parseInt(codeStr, 10);
  const separator = line.length > 3 ? line[3] : ' ';

  if (separator !== ' ' && separator !== '-') {
    return null;
  }

  const isMultiline = separator === '-';
  const rawRest = line.length > 4 ? line.substring(4) : '';

  // Extract optional RFC 3463 enhanced status code (e.g. 2.1.0 or 5.7.1)
  const enhancedMatch = rawRest.match(/^(\d\.\d{1,3}\.\d{1,3})\s+(.*)$/);
  if (enhancedMatch && enhancedMatch[1] && enhancedMatch[2] !== undefined) {
    return {
      code,
      isMultiline,
      enhancedCode: enhancedMatch[1],
      message: enhancedMatch[2],
    };
  }

  return {
    code,
    isMultiline,
    message: rawRest,
  };
}
