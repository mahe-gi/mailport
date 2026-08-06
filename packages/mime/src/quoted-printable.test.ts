import { describe, expect, it } from 'vitest';
import { QuotedPrintableEncoder } from './quoted-printable.js';

describe('QuotedPrintableEncoder', () => {
  it('encodes plain ASCII text with CRLF line breaks', () => {
    const encoder = new QuotedPrintableEncoder();
    const result = encoder.encodeChunk('Hello World\nLine 2') + encoder.flush();
    expect(result).toBe('Hello World\r\nLine 2');
  });

  it('escapes equals signs as =3D', () => {
    const encoder = new QuotedPrintableEncoder();
    const result = encoder.encodeChunk('a = b') + encoder.flush();
    expect(result).toBe('a =3D b');
  });

  it('encodes trailing spaces and tabs at end of line per RFC 2045', () => {
    const encoder = new QuotedPrintableEncoder();
    const result = encoder.encodeChunk('Space trailing \nTab trailing\t\n') + encoder.flush();
    expect(result).toContain('Space trailing=20\r\n');
    expect(result).toContain('Tab trailing=09\r\n');
  });

  it('inserts soft line breaks (=CRLF) for lines exceeding 76 characters', () => {
    const encoder = new QuotedPrintableEncoder();
    const longText = 'A'.repeat(100);
    const result = encoder.encodeChunk(longText) + encoder.flush();

    expect(result).toContain('=\r\n');
    const lines = result.split('\r\n');
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(76);
    }
  });

  it('encodes multibyte UTF-8 characters cleanly', () => {
    const encoder = new QuotedPrintableEncoder();
    const result = encoder.encodeChunk('München 🚀') + encoder.flush();
    expect(result).toContain('=C3=BC'); // 'ü'
    expect(result).toContain('=F0=9F=9A=80'); // '🚀'
  });
});
