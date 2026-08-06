import { describe, expect, it } from 'vitest';
import {
  assertHeaderNoCrlf,
  encodeHeaderValue,
  foldHeader,
  formatAddress,
  formatAddressList,
  formatParameter,
} from './header.js';

describe('Header Encoding & RFC 2231/5987 Parameters', () => {
  it('encodes plain ASCII header value without modification', () => {
    expect(encodeHeaderValue('Hello World')).toBe('Hello World');
  });

  it('encodes Unicode header values using RFC 2047 Base64 encoded-words', () => {
    const encoded = encodeHeaderValue('München & Welcome 🚀');
    expect(encoded.startsWith('=?UTF-8?B?')).toBe(true);
    expect(encoded.endsWith('?=')).toBe(true);
  });

  it('formats plain address without name', () => {
    expect(formatAddress({ address: 'user@example.com' })).toBe('user@example.com');
  });

  it('formats address with ASCII name and quotes special characters', () => {
    expect(formatAddress({ name: 'Smith, Alice', address: 'alice@example.com' })).toBe(
      '"Smith, Alice" <alice@example.com>',
    );
  });

  it('formats address with Unicode name using encoded-word', () => {
    const formatted = formatAddress({ name: 'Jörgen', address: 'jorgen@example.com' });
    expect(formatted).toContain('=?UTF-8?B?');
    expect(formatted).toContain('<jorgen@example.com>');
  });

  it('formats comma-separated address lists', () => {
    const list = formatAddressList([
      { address: 'a@example.com' },
      { name: 'Bob', address: 'b@example.com' },
    ]);
    expect(list).toBe('a@example.com, Bob <b@example.com>');
  });

  it('folds long headers at 78 characters using CRLF', () => {
    const longVal =
      'recipient1@example.com, recipient2@example.com, recipient3@example.com, recipient4@example.com';
    const folded = foldHeader('To', longVal);
    expect(folded).toContain('\r\n ');
    for (const line of folded.split('\r\n')) {
      expect(line.length).toBeLessThanOrEqual(78);
    }
  });

  describe('RFC 2231 / RFC 5987 Extended Parameter Encoding (filename*)', () => {
    it('formats plain ASCII simple filename without extended syntax', () => {
      const result = formatParameter('filename', 'simple.pdf');
      expect(result).toBe('filename="simple.pdf"');
    });

    it('formats filename with spaces using unquoted RFC 2231/5987 encoding', () => {
      const result = formatParameter('filename', 'annual report 2026.pdf');
      expect(result).toBe("filename*=utf-8''annual%20report%202026.pdf");
    });

    it('formats filename with apostrophes using unquoted RFC 2231/5987 encoding', () => {
      const result = formatParameter('filename', "alice's_summary.pdf");
      expect(result).toBe("filename*=utf-8''alice%27s_summary.pdf");
    });

    it('formats filename with percent signs using unquoted RFC 2231/5987 encoding', () => {
      const result = formatParameter('filename', '100%_profit_growth.pdf');
      expect(result).toBe("filename*=utf-8''100%25_profit_growth.pdf");
    });

    it('formats filename with emoji using unquoted RFC 2231/5987 encoding', () => {
      const result = formatParameter('filename', 'quarterly_🚀_report.pdf');
      expect(result).toBe("filename*=utf-8''quarterly_%F0%9F%9A%80_report.pdf");
    });

    it('formats filename with Hindi text using unquoted RFC 2231/5987 encoding', () => {
      const result = formatParameter('filename', 'दस्तावेज़.pdf');
      expect(result).toBe(
        "filename*=utf-8''%E0%A4%A6%E0%A4%B8%E0%A5%8D%E0%A4%A4%E0%A4%BE%E0%A4%B5%E0%A5%87%E0%A4%9C%E0%A4%BC.pdf",
      );
    });

    it('formats very long filenames with spaces safely using unquoted extended syntax', () => {
      const longName =
        'a very long filename with many characters and details to test parameter folding and encoding behavior 2026.pdf';
      const result = formatParameter('filename', longName);
      expect(result.startsWith("filename*=utf-8''")).toBe(true);
      expect(result.endsWith('.pdf')).toBe(true);
      expect(result).not.toContain('"');
    });
  });

  it('rejects CR/LF header injection attempts', () => {
    expect(() => assertHeaderNoCrlf('Header\r\nBcc: hacker@example.com', 'Subject')).toThrow(
      'Header CR/LF injection detected in Subject',
    );
  });
});
