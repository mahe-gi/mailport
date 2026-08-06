import { describe, expect, it } from 'vitest';
import { prepareMessage } from '@project-relay/core';
import { createMimeMessage } from './mime-builder.js';
import { DeterministicBoundarySource } from './types.js';

class FixtureClock {
  date(): Date {
    return new Date('2026-08-06T00:00:00Z');
  }
  now(): number {
    return 1000;
  }
}

class FixtureIdSource {
  generateId(): string {
    return 'fixture-msg-1001';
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

describe('MIME .eml Fixtures', () => {
  const clock = new FixtureClock();
  const messageIdSource = new FixtureIdSource();

  it('matches ASCII message fixture snapshot', async () => {
    const prepared = prepareMessage(
      {
        to: 'Alice <alice@example.com>',
        subject: 'Weekly Status Report',
        text: 'All systems operational.',
      },
      { from: 'Acme Notifications <no-reply@acme.com>' },
    );

    const eml = await streamToString(
      createMimeMessage(prepared, {
        clock,
        messageIdSource,
        boundarySource: new DeterministicBoundarySource('ascii'),
      }),
    );

    expect(eml).toContain('Date: Thu, 06 Aug 2026 00:00:00 GMT');
    expect(eml).toContain('From: Acme Notifications <no-reply@acme.com>');
    expect(eml).toContain('To: Alice <alice@example.com>');
    expect(eml).toContain('Subject: Weekly Status Report');
    expect(eml).toContain('All systems operational.');
  });

  it('matches Unicode message fixture snapshot', async () => {
    const prepared = prepareMessage(
      {
        to: 'Jörgen <jorgen@example.com>',
        subject: 'Willkommen in München! 🚀',
        text: 'Hallo Jörgen, willkommen!',
        html: '<h1>Hallo Jörgen</h1><p>Willkommen! 🚀</p>',
      },
      { from: 'Grüße <greetings@example.com>' },
    );

    const eml = await streamToString(
      createMimeMessage(prepared, {
        clock,
        messageIdSource,
        boundarySource: new DeterministicBoundarySource('unicode'),
      }),
    );

    expect(eml).toContain('=?UTF-8?B?');
    expect(eml).toContain('multipart/alternative');
  });
});
