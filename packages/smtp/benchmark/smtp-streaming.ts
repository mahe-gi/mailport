import { prepareMessage } from '@mailport/core';
import { smtp } from '../src/index.js';
import { FakeSmtpServer } from '../test/support/fake-smtp-server.js';

async function runSmtpStreamingBenchmark(): Promise<void> {
  console.log('MailPort — 100 MB SMTP Streaming Benchmark');
  console.log('--------------------------------------------------');

  const server = new FakeSmtpServer();
  const port = await server.start();

  try {
    const totalTargetBytes = 100 * 1024 * 1024;
    const chunkSize = 64 * 1024;
    const sampleLine = 'X'.repeat(1022) + '\r\n'; // 1024 bytes per line
    const chunkText = sampleLine.repeat(chunkSize / sampleLine.length);

    let maxHeapUsed = 0;
    let maxExternal = 0;
    let maxArrayBuffers = 0;
    let maxRss = 0;

    function sampleMemory(): void {
      const mem = process.memoryUsage();
      if (mem.heapUsed > maxHeapUsed) maxHeapUsed = mem.heapUsed;
      if (mem.external > maxExternal) maxExternal = mem.external;
      if (mem.arrayBuffers > maxArrayBuffers) maxArrayBuffers = mem.arrayBuffers;
      if (mem.rss > maxRss) maxRss = mem.rss;
    }

    async function* generate100MbStream(): AsyncIterable<Uint8Array> {
      const encoder = new TextEncoder();
      const chunkBytes = encoder.encode(chunkText);
      let emitted = 0;
      while (emitted < totalTargetBytes) {
        sampleMemory();
        yield chunkBytes;
        emitted += chunkBytes.length;
      }
      sampleMemory();
    }

    const prepared = prepareMessage(
      {
        to: 'benchmark-recipient@example.com',
        subject: '100 MB SMTP Streaming Benchmark',
        text: 'Benchmark payload header\r\n',
        attachments: [
          {
            type: 'stream',
            filename: 'benchmark_100mb.bin',
            stream: generate100MbStream(),
          },
        ],
      },
      { from: 'benchmark-sender@example.com' },
    );

    if (global.gc) {
      global.gc();
    }

    const initialMemory = process.memoryUsage();
    sampleMemory();
    const startTime = performance.now();

    // Start background sampling interval during send
    const sampleInterval = setInterval(sampleMemory, 10);

    const transport = smtp({
      host: '127.0.0.1',
      port,
      tls: 'starttls',
      ca: server.ca,
    });

    const result = await transport.send(prepared, { attemptId: 'benchmark-run-1' });

    clearInterval(sampleInterval);
    sampleMemory();
    const endTime = performance.now();

    const preGcMemory = process.memoryUsage();

    if (global.gc) {
      global.gc();
    }

    const postGcMemory = process.memoryUsage();

    const durationMs = endTime - startTime;
    const receivedMsg = server.receivedMessages[0];
    const transmittedBytes = receivedMsg ? receivedMsg.bodyBytes : 0;
    const megabytesEmitted = transmittedBytes / (1024 * 1024);
    const throughputMBps = (megabytesEmitted / (durationMs / 1000)).toFixed(2);

    const toMb = (bytes: number): string => (bytes / (1024 * 1024)).toFixed(2);

    const peakHeapDeltaMB = toMb(maxHeapUsed - initialMemory.heapUsed);

    console.log(`Status                  : ${result.accepted.length > 0 ? 'SUCCESS' : 'FAILED'}`);
    console.log(
      `Transmitted Bytes       : ${transmittedBytes} bytes (${megabytesEmitted.toFixed(2)} MB)`,
    );
    console.log(`Duration                : ${durationMs.toFixed(2)} ms`);
    console.log(`Throughput              : ${throughputMBps} MB/s`);
    console.log(`Initial Heap Used       : ${toMb(initialMemory.heapUsed)} MB`);
    console.log(`Observed Peak Heap Used : ${toMb(maxHeapUsed)} MB`);
    console.log(`Observed Peak Heap Delta: ${peakHeapDeltaMB} MB`);
    console.log(`Observed Peak External  : ${toMb(maxExternal)} MB`);
    console.log(`Observed Peak ArrayBuff : ${toMb(maxArrayBuffers)} MB`);
    console.log(`Observed Peak RSS       : ${toMb(maxRss)} MB`);
    console.log(`Final Pre-GC Heap Used  : ${toMb(preGcMemory.heapUsed)} MB`);
    console.log(`Retained Post-GC Heap   : ${toMb(postGcMemory.heapUsed)} MB`);
    console.log('--------------------------------------------------');
  } finally {
    await server.stop();
  }
}

runSmtpStreamingBenchmark().catch((err) => {
  console.error('SMTP Benchmark error:', err);
  process.exit(1);
});
