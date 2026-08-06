/**
 * Stateful byte-level SMTP dot-stuffer operating on Uint8Array chunks.
 * Replaces leading line dots (`\r\n.`) with doubled dots (`\r\n..`).
 * Preserves state across arbitrary TCP chunk boundaries.
 */
export class SmtpDotStuffer {
  #atLineStart = true;
  #lastByte: number | null = null;
  #secondLastByte: number | null = null;

  /**
   * Transforms an incoming MIME body Uint8Array chunk into a dot-stuffed Uint8Array chunk.
   */
  transform(chunk: Uint8Array): Uint8Array {
    if (chunk.length === 0) {
      return new Uint8Array(0);
    }

    const output: number[] = [];

    for (let i = 0; i < chunk.length; i++) {
      const byte = chunk[i];
      if (byte === undefined) continue;

      if (this.#atLineStart && byte === 0x2e) {
        // Leading dot on a line -> escape with an additional dot (0x2E)
        output.push(0x2e);
        output.push(0x2e);
        this.#atLineStart = false;
      } else {
        output.push(byte);
        if (byte === 0x0a && this.#lastByte === 0x0d) {
          // CRLF sequence completed -> next byte is start of line
          this.#atLineStart = true;
        } else {
          this.#atLineStart = false;
        }
      }

      this.#secondLastByte = this.#lastByte;
      this.#lastByte = byte;
    }

    return new Uint8Array(output);
  }

  /**
   * Finalizes the SMTP DATA transaction framing.
   * - If message ends with CRLF (\r\n), appends .\r\n.
   * - Otherwise appends \r\n.\r\n.
   */
  finalize(): Uint8Array {
    if (this.#lastByte === 0x0a && this.#secondLastByte === 0x0d) {
      // Message ended with CRLF
      return new Uint8Array([0x2e, 0x0d, 0x0a]); // .\r\n
    }
    // Message did not end with CRLF
    return new Uint8Array([0x0d, 0x0a, 0x2e, 0x0d, 0x0a]); // \r\n.\r\n
  }

  /**
   * Resets internal state for a new stream.
   */
  reset(): void {
    this.#atLineStart = true;
    this.#lastByte = null;
    this.#secondLastByte = null;
  }
}
