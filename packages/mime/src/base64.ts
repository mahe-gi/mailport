/**
 * High-performance streaming Base64 encoder.
 * Processes incoming binary chunks of arbitrary size (1 byte to megabytes),
 * buffering leftover 1 or 2 bytes across chunk boundaries and emitting
 * CRLF-wrapped Base64 lines formatted to RFC 2045 length limits (76 chars).
 */
export class Base64StreamEncoder {
  #remainder: Uint8Array = new Uint8Array(0);
  #lineCharCount = 0;

  /**
   * Encodes a Uint8Array chunk into Base64 output lines.
   */
  encodeChunk(chunk: Uint8Array): Uint8Array {
    if (chunk.length === 0) {
      return new Uint8Array(0);
    }

    // Combine previous remainder with incoming chunk
    let input: Uint8Array;
    if (this.#remainder.length > 0) {
      input = new Uint8Array(this.#remainder.length + chunk.length);
      input.set(this.#remainder, 0);
      input.set(chunk, this.#remainder.length);
    } else {
      input = chunk;
    }

    // Process in multiples of 3 bytes
    const processLength = Math.floor(input.length / 3) * 3;
    const remainderLength = input.length - processLength;

    if (remainderLength > 0) {
      this.#remainder = input.slice(processLength);
    } else {
      this.#remainder = new Uint8Array(0);
    }

    if (processLength === 0) {
      return new Uint8Array(0);
    }

    const sliceToEncode = input.subarray(0, processLength);
    const base64Str = Buffer.from(sliceToEncode).toString('base64');

    return this.#formatBase64Lines(base64Str);
  }

  /**
   * Flushes any remaining 1 or 2 bytes at end of stream.
   */
  flush(): Uint8Array {
    if (this.#remainder.length === 0) {
      if (this.#lineCharCount > 0) {
        this.#lineCharCount = 0;
        return new TextEncoder().encode('\r\n');
      }
      return new Uint8Array(0);
    }

    const base64Str = Buffer.from(this.#remainder).toString('base64');
    this.#remainder = new Uint8Array(0);

    const formatted = this.#formatBase64Lines(base64Str);
    this.#lineCharCount = 0;

    // Ensure final line ends with CRLF
    const crlf = new TextEncoder().encode('\r\n');
    const result = new Uint8Array(formatted.length + crlf.length);
    result.set(formatted, 0);
    result.set(crlf, formatted.length);
    return result;
  }

  #formatBase64Lines(base64Str: string): Uint8Array {
    const outputParts: string[] = [];

    for (let i = 0; i < base64Str.length; i += 76) {
      const segment = base64Str.slice(i, i + 76);

      if (this.#lineCharCount + segment.length > 76) {
        const available = 76 - this.#lineCharCount;
        outputParts.push(segment.slice(0, available));
        outputParts.push('\r\n');
        const remaining = segment.slice(available);
        outputParts.push(remaining);
        this.#lineCharCount = remaining.length;
      } else {
        outputParts.push(segment);
        this.#lineCharCount += segment.length;
        if (this.#lineCharCount === 76) {
          outputParts.push('\r\n');
          this.#lineCharCount = 0;
        }
      }
    }

    return new TextEncoder().encode(outputParts.join(''));
  }
}
