import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { simpleParser } from 'mailparser';
import { describe, expect, it } from 'vitest';
import { prepareMessage } from '@project-relay/core';
import { createMimeMessage } from './mime-builder.js';
import { DeterministicBoundarySource, SystemBoundarySource } from './types.js';

class MockClock {
  date(): Date {
    return new Date('2026-08-06T12:00:00Z');
  }
  now(): number {
    return 1000;
  }
}

class MockIdSource {
  generateId(): string {
    return 'fixed-test-msg-id';
  }
}

async function streamToString(stream: AsyncIterable<Uint8Array>): Promise<string> {
  const parts: string[] = [];
  const decoder = new TextDecoder('utf-8');
  for await (const chunk of stream) {
    parts.push(decoder.decode(chunk, { stream: true }));
  }
  parts.push(decoder.decode());
  return parts.join('');
}

async function* createAsyncChunkStream(text: string): AsyncIterable<Uint8Array> {
  const encoder = new TextEncoder();
  yield encoder.encode(text);
}

describe('createMimeMessage & MIME Builder', () => {
  const mockClock = new MockClock();
  const mockIdSource = new MockIdSource();

  it('generates text-only MIME message and verifies BCC header omission', async () => {
    const prepared = prepareMessage(
      {
        to: 'recipient@example.com',
        bcc: 'secret-bcc@example.com',
        subject: 'Text Only Test',
        text: 'Hello, this is plain text.',
      },
      { from: 'sender@example.com' },
    );

    const mimeStream = createMimeMessage(prepared, {
      clock: mockClock,
      messageIdSource: mockIdSource,
      boundarySource: new DeterministicBoundarySource('test'),
    });

    const mimeText = await streamToString(mimeStream);

    expect(mimeText).not.toContain('Bcc:');
    expect(mimeText).not.toContain('secret-bcc@example.com');

    const parsed = await simpleParser(mimeText);
    expect(parsed.subject).toBe('Text Only Test');
    const parsedText = typeof parsed.text === 'string' ? parsed.text.trim() : '';
    expect(parsedText).toBe('Hello, this is plain text.');
    expect(parsed.from?.text).toBe('sender@example.com');
  });

  it('generates HTML-only MIME message', async () => {
    const prepared = prepareMessage(
      {
        to: 'recipient@example.com',
        subject: 'HTML Only',
        html: '<h1>Title</h1><p>Paragraph</p>',
      },
      { from: 'sender@example.com' },
    );

    const mimeText = await streamToString(
      createMimeMessage(prepared, {
        clock: mockClock,
        messageIdSource: mockIdSource,
      }),
    );

    const parsed = await simpleParser(mimeText);
    expect(parsed.subject).toBe('HTML Only');
    const parsedHtml = typeof parsed.html === 'string' ? parsed.html.trim() : '';
    expect(parsedHtml).toContain('<h1>Title</h1>');
  });

  it('generates multipart/alternative for Text + HTML', async () => {
    const prepared = prepareMessage(
      {
        to: 'recipient@example.com',
        subject: 'Text and HTML',
        text: 'Plain text fallback',
        html: '<h1>HTML version</h1>',
      },
      { from: 'sender@example.com' },
    );

    const mimeText = await streamToString(
      createMimeMessage(prepared, {
        clock: mockClock,
        messageIdSource: mockIdSource,
        boundarySource: new DeterministicBoundarySource('alt'),
      }),
    );

    expect(mimeText).toContain('multipart/alternative');

    const parsed = await simpleParser(mimeText);
    const parsedText = typeof parsed.text === 'string' ? parsed.text.trim() : '';
    const parsedHtml = typeof parsed.html === 'string' ? parsed.html.trim() : '';
    expect(parsedText).toBe('Plain text fallback');
    expect(parsedHtml).toContain('<h1>HTML version</h1>');
  });

  it('generates multipart/related for HTML + Inline Attachment', async () => {
    const prepared = prepareMessage(
      {
        to: 'recipient@example.com',
        subject: 'HTML + Inline',
        html: '<img src="cid:logo123" />',
        attachments: [
          {
            type: 'buffer',
            filename: 'logo.png',
            content: new Uint8Array([137, 80, 78, 71]),
            contentId: 'logo123',
            disposition: 'inline',
          },
        ],
      },
      { from: 'sender@example.com' },
    );

    const mimeText = await streamToString(
      createMimeMessage(prepared, {
        clock: mockClock,
        messageIdSource: mockIdSource,
        boundarySource: new DeterministicBoundarySource('rel'),
      }),
    );

    expect(mimeText).toContain('multipart/related');
    expect(mimeText).toContain('Content-ID: <logo123>');

    const parsed = await simpleParser(mimeText);
    expect(parsed.attachments).toHaveLength(1);
    const cidClean = parsed.attachments[0]?.contentId?.replace(/[<>]/g, '');
    expect(cidClean).toBe('logo123');
  });

  it('parses every filename edge case through mailparser and verifies decoded filenames', async () => {
    const edgeCaseFilenames = [
      'annual report 2026.pdf',
      "alice's_summary.pdf",
      '100%_profit_growth.pdf',
      'quarterly_🚀_report.pdf',
      'दस्तावेज़.pdf',
      'a_very_long_filename_with_many_characters_and_details_to_test_parameter_folding_and_encoding_behavior_2026.pdf',
    ];

    const prepared = prepareMessage(
      {
        to: 'recipient@example.com',
        subject: 'Filename Edge Cases Test',
        text: 'Testing filename encoding & decoding.',
        attachments: edgeCaseFilenames.map((filename) => ({
          type: 'buffer',
          filename,
          content: new TextEncoder().encode(`Content for ${filename}`),
        })),
      },
      { from: 'sender@example.com' },
    );

    const mimeText = await streamToString(createMimeMessage(prepared));

    // Verify unquoted extended parameter syntax in raw MIME stream for extended filenames
    expect(mimeText).toContain("filename*=utf-8''annual%20report%202026.pdf");
    expect(mimeText).toContain("filename*=utf-8''alice%27s_summary.pdf");
    expect(mimeText).toContain("filename*=utf-8''100%25_profit_growth.pdf");
    expect(mimeText).toContain("filename*=utf-8''quarterly_%F0%9F%9A%80_report.pdf");
    expect(mimeText).toContain(
      "filename*=utf-8''%E0%A4%A6%E0%A4%B8%E0%A5%8D%E0%A4%A4%E0%A4%BE%E0%A4%B5%E0%A5%87%E0%A4%9C%E0%A4%BC.pdf",
    );

    // Parse with independent mailparser library and verify decoded filenames
    const parsed = await simpleParser(mimeText);
    expect(parsed.attachments).toHaveLength(edgeCaseFilenames.length);

    const decodedFilenames = parsed.attachments.map((att) => att.filename);
    for (const expectedName of edgeCaseFilenames) {
      expect(decodedFilenames).toContain(expectedName);
    }
  });

  it('generates MIME for File Path and Async Stream attachments', async () => {
    const tmpFilePath = join(tmpdir(), `relay_test_${Date.now()}.txt`);
    writeFileSync(tmpFilePath, 'File path attachment content', 'utf-8');

    try {
      const prepared = prepareMessage(
        {
          to: 'recipient@example.com',
          subject: 'Path and Stream Attachments',
          text: 'Body text',
          attachments: [
            {
              type: 'path',
              filename: 'from_path.txt',
              path: tmpFilePath,
            },
            {
              type: 'stream',
              filename: 'from_stream.txt',
              stream: createAsyncChunkStream('Streamed attachment content'),
            },
          ],
        },
        { from: 'sender@example.com' },
      );

      const mimeText = await streamToString(createMimeMessage(prepared));
      const parsed = await simpleParser(mimeText);

      expect(parsed.attachments).toHaveLength(2);
      expect(parsed.attachments.map((a) => a.filename)).toContain('from_path.txt');
      expect(parsed.attachments.map((a) => a.filename)).toContain('from_stream.txt');
    } finally {
      try {
        unlinkSync(tmpFilePath);
      } catch {
        // Ignore
      }
    }
  });

  it('generates dynamic SystemBoundarySource boundaries', () => {
    const sysBoundary = new SystemBoundarySource();
    const b1 = sysBoundary.next('mix');
    const b2 = sysBoundary.next('mix');
    expect(b1).not.toBe(b2);
    expect(b1).toContain('=_Relay_mix_');
  });

  it('produces byte-for-byte deterministic output with injected sources', async () => {
    const prepared = prepareMessage(
      {
        to: 'recipient@example.com',
        subject: 'Deterministic',
        text: 'Body',
      },
      { from: 'sender@example.com' },
    );

    const s1 = await streamToString(
      createMimeMessage(prepared, {
        clock: mockClock,
        messageIdSource: mockIdSource,
        boundarySource: new DeterministicBoundarySource('det'),
      }),
    );

    const s2 = await streamToString(
      createMimeMessage(prepared, {
        clock: mockClock,
        messageIdSource: mockIdSource,
        boundarySource: new DeterministicBoundarySource('det'),
      }),
    );

    expect(s1).toBe(s2);
  });

  it('handles cancellation via AbortSignal', async () => {
    const prepared = prepareMessage(
      { to: 'recipient@example.com', subject: 'Cancel', text: 'Text' },
      { from: 'sender@example.com' },
    );

    const controller = new AbortController();
    controller.abort(new Error('Pre-aborted MIME'));

    const mimeStream = createMimeMessage(prepared, { signal: controller.signal });
    await expect(streamToString(mimeStream)).rejects.toThrow('MIME generation cancelled');
  });
});
