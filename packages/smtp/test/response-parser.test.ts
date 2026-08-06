import { describe, expect, it } from 'vitest';
import { SmtpResponseParser } from '../src/response-parser.js';

describe('SmtpResponseParser', () => {
  it('parses single-line SMTP response', () => {
    const parser = new SmtpResponseParser();
    const encoder = new TextEncoder();
    const result = parser.push(encoder.encode('220 127.0.0.1 Simple Fake SMTP Server Ready\r\n'));

    expect(result).not.toBeNull();
    expect(result?.code).toBe(220);
    expect(result?.message).toBe('127.0.0.1 Simple Fake SMTP Server Ready');
    expect(result?.lines).toEqual(['127.0.0.1 Simple Fake SMTP Server Ready']);
  });

  it('parses multiline SMTP response with enhanced codes across fragmented chunks', () => {
    const parser = new SmtpResponseParser();
    const encoder = new TextEncoder();

    const chunk1 = encoder.encode('250-127.0.0.1 Hello localhost\r\n250-START');
    const chunk2 = encoder.encode('TLS\r\n250-AUTH PLAIN LOGIN\r\n250 2.1.0 8BITMIME\r\n');

    expect(parser.push(chunk1)).toBeNull();
    const result = parser.push(chunk2);

    expect(result).not.toBeNull();
    expect(result?.code).toBe(250);
    expect(result?.enhancedCode).toBe('2.1.0');
    expect(result?.lines).toHaveLength(4);
    expect(result?.lines).toContain('STARTTLS');
    expect(result?.lines).toContain('AUTH PLAIN LOGIN');
  });

  it('parses multiple responses arriving in rapid succession', () => {
    const parser = new SmtpResponseParser();
    const encoder = new TextEncoder();

    const result1 = parser.push(encoder.encode('250 OK\r\n220 Ready\r\n'));
    expect(result1?.code).toBe(250);
  });

  it('rejects invalid non-numeric status codes', () => {
    const parser = new SmtpResponseParser();
    const encoder = new TextEncoder();
    expect(() => parser.push(encoder.encode('ABC Invalid\r\n'))).toThrow(
      'Malformed SMTP response line',
    );
  });

  it('rejects lines exceeding maximum 998 byte length limit', () => {
    const parser = new SmtpResponseParser({ maxLineLengthBytes: 50 });
    const encoder = new TextEncoder();
    const longLine = '250 ' + 'A'.repeat(60) + '\r\n';
    expect(() => parser.push(encoder.encode(longLine))).toThrow(
      'SMTP response line exceeded maximum length limit',
    );
  });

  it('rejects multiline responses exceeding maximum line count limit', () => {
    const parser = new SmtpResponseParser({ maxResponseLines: 3 });
    const encoder = new TextEncoder();
    const lines = '250-L1\r\n250-L2\r\n250-L3\r\n250 L4\r\n';
    expect(() => parser.push(encoder.encode(lines))).toThrow(
      'SMTP response exceeded maximum line count limit',
    );
  });
});
