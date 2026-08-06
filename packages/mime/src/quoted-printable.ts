/**
 * High-performance streaming Quoted-Printable encoder.
 * Encodes text content line-by-line and byte-by-byte into CRLF-normalized QP blocks.
 */
export class QuotedPrintableEncoder {
  #lineBuffer = '';
  #lineLength = 0;

  /**
   * Encodes a chunk of text or UTF-8 bytes into Quoted-Printable string.
   */
  encodeChunk(chunk: string | Uint8Array): string {
    const text = typeof chunk === 'string' ? chunk : new TextDecoder('utf-8').decode(chunk);
    let output = '';

    // Normalize line breaks to \n internally for processing
    const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    // Iterate by Unicode code points (handles surrogate pairs cleanly)
    for (const char of normalized) {
      if (char === '\n') {
        output += this.#flushLine(true);
      } else {
        const bytes = new TextEncoder().encode(char);
        let encodedChar: string;

        if (bytes.length === 1) {
          const code = bytes[0] ?? 0;
          // Printable ASCII except '=' (3D)
          if (code >= 33 && code <= 126 && code !== 61) {
            encodedChar = char;
          } else if (code === 32) {
            encodedChar = ' ';
          } else if (code === 9) {
            encodedChar = '\t';
          } else {
            encodedChar = `=${code.toString(16).toUpperCase().padStart(2, '0')}`;
          }
        } else {
          // Multibyte UTF-8 hex encoding
          encodedChar = Array.from(bytes)
            .map((b) => `=${b.toString(16).toUpperCase().padStart(2, '0')}`)
            .join('');
        }

        // Check if adding char exceeds line length limit (76 chars)
        if (this.#lineLength + encodedChar.length > 74) {
          output += `${this.#lineBuffer}=\r\n`;
          this.#lineBuffer = encodedChar;
          this.#lineLength = encodedChar.length;
        } else {
          this.#lineBuffer += encodedChar;
          this.#lineLength += encodedChar.length;
        }
      }
    }

    return output;
  }

  /**
   * Flushes any remaining line buffer at end of stream.
   */
  flush(): string {
    return this.#flushLine(false);
  }

  #flushLine(isLineBreak: boolean): string {
    let line = this.#lineBuffer;

    // Handle trailing spaces or tabs at end of line per RFC 2045
    if (line.endsWith(' ')) {
      line = `${line.slice(0, -1)}=20`;
    } else if (line.endsWith('\t')) {
      line = `${line.slice(0, -1)}=09`;
    }

    this.#lineBuffer = '';
    this.#lineLength = 0;

    return isLineBreak ? `${line}\r\n` : line;
  }
}
