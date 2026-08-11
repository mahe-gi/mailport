import { createTestMailer } from 'mailport';

async function* generate10MbStream(): AsyncIterable<Uint8Array> {
  const chunkSize = 1024 * 1024; // 1 MB per chunk
  const chunkText = 'X'.repeat(chunkSize);
  const encoder = new TextEncoder();
  const chunkBytes = encoder.encode(chunkText);

  for (let i = 0; i < 10; i++) {
    yield chunkBytes;
  }
}

async function main(): Promise<void> {
  console.log('MailPort — Large Attachment Streaming Example');

  const mailer = createTestMailer();
  const initialMemory = process.memoryUsage();

  const result = await mailer.send({
    from: 'sender@example.com',
    to: 'recipient@example.com',
    subject: '10 MB Streamed Attachment Test',
    text: 'Streaming 10 MB attachment with AsyncIterable',
    attachments: [
      {
        type: 'stream',
        filename: 'large_data.bin',
        stream: generate10MbStream(),
      },
    ],
  });

  const finalMemory = process.memoryUsage();
  const heapDeltaMb = (finalMemory.heapUsed - initialMemory.heapUsed) / (1024 * 1024);

  console.log('Send Result:', {
    id: result.id,
    status: result.status,
    acceptedRecipients: result.accepted.length,
    observedHeapDeltaMB: heapDeltaMb.toFixed(2),
  });

  console.log('InMemory Inbox count:', mailer.transport.inbox.count);
}

main().catch(console.error);
