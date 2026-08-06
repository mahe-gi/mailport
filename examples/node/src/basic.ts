import { MailAuthError, MailError, Mailer } from '@project-relay/core';
import { InMemoryTransport, createTestMailer } from '@project-relay/testing';

async function main(): Promise<void> {
  console.log('Project Relay — Basic Node.js Example');

  // 1. Create transport and test mailer
  const transport = new InMemoryTransport();
  const mailer = createTestMailer(transport);

  // 2. Send email
  const result = await mailer.send({
    to: 'user@example.com',
    subject: 'Hello from Project Relay',
    text: 'This is a test message body.',
  });

  console.log('Send Result:', {
    id: result.id,
    status: result.status,
    acceptedCount: result.accepted.length,
  });

  // 3. Assert in-memory inbox state
  const inbox = transport.inbox;
  console.log('Inbox count:', inbox.count);
  const latest = inbox.latest();
  console.log('Latest message subject:', latest?.subject);

  // 4. Test auth failure outcome
  const failingTransport = new InMemoryTransport({ outcome: { type: 'auth-failure' } });
  const authFailingMailer = new Mailer({ transport: failingTransport });

  try {
    await authFailingMailer.send({
      to: 'user@example.com',
      subject: 'Auth Test',
      text: 'Testing authentication failure handling.',
    });
  } catch (err: unknown) {
    if (err instanceof MailError) {
      console.log('Caught typed MailError:', {
        name: err.name,
        code: err.code,
        category: err.category,
        retryable: err.retryable,
      });
      if (err instanceof MailAuthError) {
        console.log('Specific Auth Error caught cleanly:', err.code);
      }
    }
  }

  // 5. Clean close
  await mailer.close();
  await authFailingMailer.close();
  console.log('Mailers closed cleanly.');
}

main().catch(console.error);
