import { describe, expect, it } from 'vitest';
import { parseAddress, prepareMessage } from './validation.js';
import { MailValidationError } from './errors.js';

describe('Validation Module', () => {
  describe('parseAddress', () => {
    it('parses plain email address string', () => {
      const addr = parseAddress('user@example.com');
      expect(addr).toEqual({ address: 'user@example.com' });
    });

    it('parses name and angle brackets address string', () => {
      const addr = parseAddress('Alice Smith <alice@example.com>');
      expect(addr).toEqual({ name: 'Alice Smith', address: 'alice@example.com' });
    });

    it('parses Address object input', () => {
      const addr = parseAddress({ name: 'Bob', address: 'bob@example.com' });
      expect(addr).toEqual({ name: 'Bob', address: 'bob@example.com' });
    });

    it('rejects CR/LF header injection attempts in address string', () => {
      expect(() => parseAddress('user@example.com\r\nBcc: hacker@example.com')).toThrow(
        MailValidationError,
      );
      expect(() => parseAddress('Alice\nSmith <alice@example.com>')).toThrow(MailValidationError);
    });

    it('rejects invalid email formats', () => {
      expect(() => parseAddress('invalid-email')).toThrow(MailValidationError);
      expect(() => parseAddress('user@@example.com')).toThrow(MailValidationError);
      expect(() => parseAddress('user@domain')).toThrow(MailValidationError);
      expect(() => parseAddress('.user@example.com')).toThrow(MailValidationError);
      expect(() => parseAddress('user.@example.com')).toThrow(MailValidationError);
      expect(() => parseAddress('us..er@example.com')).toThrow(MailValidationError);
      expect(() => parseAddress('user@.example.com')).toThrow(MailValidationError);
      expect(() => parseAddress('user@example.')).toThrow(MailValidationError);
    });

    it('rejects non-string address input', () => {
      // @ts-expect-error invalid input
      expect(() => parseAddress(123)).toThrow(MailValidationError);
      // @ts-expect-error invalid object
      expect(() => parseAddress({ name: 'no-address' })).toThrow(MailValidationError);
    });
  });

  describe('prepareMessage', () => {
    it('prepares a valid message with shallow copying (no deep clone)', () => {
      const originalAttachment = {
        type: 'buffer' as const,
        filename: 'test.txt',
        content: new Uint8Array([1, 2, 3]),
      };
      const rawMessage = {
        to: 'recipient@example.com',
        subject: 'Hello',
        text: 'World',
        attachments: [originalAttachment],
      };

      const prepared = prepareMessage(rawMessage, { from: 'sender@example.com' });
      expect(prepared.from.address).toBe('sender@example.com');
      expect(prepared.to[0]?.address).toBe('recipient@example.com');
      expect(prepared.subject).toBe('Hello');
      expect(prepared.attachments[0]).toBe(originalAttachment);
    });

    it('prevents CR/LF injection in subjects and headers', () => {
      expect(() =>
        prepareMessage(
          { to: 'a@b.com', subject: 'Subject\r\nHeader-Injection: true', text: 'hi' },
          { from: 'f@b.com' },
        ),
      ).toThrow(MailValidationError);

      expect(() =>
        prepareMessage(
          {
            to: 'a@b.com',
            subject: 'Clean Subject',
            text: 'hi',
            headers: { 'X-Custom': 'val\nInjection' },
          },
          { from: 'f@b.com' },
        ),
      ).toThrow(MailValidationError);
    });

    it('enforces maximum recipient and attachment count limits', () => {
      const capabilities = {
        unicode: true,
        attachments: true,
        inlineAttachments: true,
        htmlBody: true,
        customHeaders: true,
        maxRecipients: 2,
        maxAttachmentCount: 1,
      };

      expect(() =>
        prepareMessage(
          { to: ['a@example.com', 'b@example.com', 'c@example.com'], subject: 'Sub', text: 'Text' },
          { from: 'sender@example.com' },
          capabilities,
        ),
      ).toThrow(MailValidationError);

      expect(() =>
        prepareMessage(
          {
            to: 'a@example.com',
            subject: 'Sub',
            text: 'Text',
            attachments: [
              { type: 'buffer', filename: 'a.txt', content: new Uint8Array() },
              { type: 'buffer', filename: 'b.txt', content: new Uint8Array() },
            ],
          },
          { from: 'sender@example.com' },
          capabilities,
        ),
      ).toThrow(MailValidationError);
    });

    it('enforces unsupported HTML and attachment capabilities', () => {
      const noHtmlCaps = {
        unicode: true,
        attachments: true,
        inlineAttachments: true,
        htmlBody: false,
        customHeaders: true,
      };

      expect(() =>
        prepareMessage(
          { to: 'a@example.com', subject: 'Sub', html: '<p>HTML</p>' },
          { from: 'sender@example.com' },
          noHtmlCaps,
        ),
      ).toThrow(MailValidationError);

      const noAttCaps = {
        unicode: true,
        attachments: false,
        inlineAttachments: false,
        htmlBody: true,
        customHeaders: true,
      };

      expect(() =>
        prepareMessage(
          {
            to: 'a@example.com',
            subject: 'Sub',
            text: 'Text',
            attachments: [{ type: 'buffer', filename: 'a.txt', content: new Uint8Array() }],
          },
          { from: 'sender@example.com' },
          noAttCaps,
        ),
      ).toThrow(MailValidationError);
    });
  });
});
