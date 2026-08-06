import { describe, expect, it } from 'vitest';
import { SmtpDotStuffer } from '../src/dot-stuffer.js';

describe('SmtpDotStuffer', () => {
  it('escapes a leading dot at the start of a message', () => {
    const stuffer = new SmtpDotStuffer();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const transformed = stuffer.transform(encoder.encode('.Leading dot line\r\n'));
    expect(decoder.decode(transformed)).toBe('..Leading dot line\r\n');

    const finalBytes = stuffer.finalize();
    expect(decoder.decode(finalBytes)).toBe('.\r\n');
  });

  it('escapes dots following CRLF in continuous streams', () => {
    const stuffer = new SmtpDotStuffer();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const chunk = encoder.encode('First line\r\n.Second line\r\nNormal line\r\n.Third line');
    const transformed = stuffer.transform(chunk);
    expect(decoder.decode(transformed)).toBe(
      'First line\r\n..Second line\r\nNormal line\r\n..Third line',
    );

    const finalBytes = stuffer.finalize();
    expect(decoder.decode(finalBytes)).toBe('\r\n.\r\n');
  });

  it('handles CRLF and dot split across 1-byte chunk boundaries', () => {
    const stuffer = new SmtpDotStuffer();
    const decoder = new TextDecoder();

    // Input: "\r\n." split into 3 individual 1-byte chunks
    const chunk1 = stuffer.transform(new Uint8Array([0x0d])); // \r
    const chunk2 = stuffer.transform(new Uint8Array([0x0a])); // \n
    const chunk3 = stuffer.transform(new Uint8Array([0x2e])); // .

    const combined = new Uint8Array(chunk1.length + chunk2.length + chunk3.length);
    combined.set(chunk1, 0);
    combined.set(chunk2, chunk1.length);
    combined.set(chunk3, chunk1.length + chunk2.length);

    expect(decoder.decode(combined)).toBe('\r\n..');
  });

  it('applies correct termination for empty message', () => {
    const stuffer = new SmtpDotStuffer();
    const decoder = new TextDecoder();

    const emptyTransformed = stuffer.transform(new Uint8Array(0));
    expect(emptyTransformed.length).toBe(0);

    const finalBytes = stuffer.finalize();
    expect(decoder.decode(finalBytes)).toBe('\r\n.\r\n');
  });

  it('applies correct termination for message already ending with CRLF', () => {
    const stuffer = new SmtpDotStuffer();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    stuffer.transform(encoder.encode('Hello world\r\n'));
    const finalBytes = stuffer.finalize();
    expect(decoder.decode(finalBytes)).toBe('.\r\n');
  });
});
