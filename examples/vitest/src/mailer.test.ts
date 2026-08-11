import { createTestMailer } from 'mailport';
import { describe, expect, it } from 'vitest';

describe('MailPort Vitest Integration', () => {
  it('captures outgoing emails in memory without network calls', async () => {
    const mailer = createTestMailer();

    const result = await mailer.send({
      from: 'app@example.com',
      to: 'user@example.com',
      subject: 'Vitest Test Notification',
      text: 'Testing MailPort with Vitest.',
    });

    expect(result.status).toBe('accepted');
    expect(mailer.transport.inbox.count).toBe(1);

    const latest = mailer.transport.inbox.latest();
    expect(latest).toBeDefined();
    if (latest) {
      expect(latest.subject).toBe('Vitest Test Notification');
      expect(latest.to[0]?.address).toBe('user@example.com');
    }
  });

  it('resets inbox state cleanly between test cases', async () => {
    const mailer = createTestMailer();
    expect(mailer.transport.inbox.count).toBe(0);
  });
});
