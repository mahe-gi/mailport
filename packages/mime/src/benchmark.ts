import { prepareMessage } from '@mailport/core';
import { createMimeMessage } from './mime-builder.js';

function runMimeBenchmark(): void {
  console.log('MailPort — 100 MB Streaming MIME Benchmark');
  console.log('--------------------------------------------------');

  const chunkSize = 10 * 1024 * 1024;
  const chunkCount = 10;
  const sampleChunk = 'X'.repeat(1024) + '\r\n';
  const repeatCount = Math.floor(chunkSize / sampleChunk.length);
  const chunkText = sampleChunk.repeat(repeatCount);

  async function* generate100MbStream(): AsyncIterable<Uint8Array> {
    const encoder = new TextEncoder();
    for (let i = 0; i < chunkCount; i++) {
      yield encoder.encode(chunkText);
    }
  }

  const prepared = prepareMessage(
    {
      to: 'benchmark-recipient@example.com',
      subject: '100 MB Streaming MIME Benchmark Payload',
      text: 'Header line for benchmark\r\n',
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
  const startTime = performance.now();

  const mimeStream = createMimeMessage(prepared);

  let totalEmittedBytes = 0;
  let chunkCounter = 0;

  const processStream = async (): Promise<void> => {
    for await (const chunk of mimeStream) {
      totalEmittedBytes += chunk.length;
      chunkCounter++;
    }
  };

  processStream()
    .then(() => {
      const endTime = performance.now();

      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage();
      const durationMs = endTime - startTime;
      const megabytesEmitted = totalEmittedBytes / (1024 * 1024);
      const throughputMBps = (megabytesEmitted / (durationMs / 1000)).toFixed(2);
      const heapDeltaMB = ((finalMemory.heapUsed - initialMemory.heapUsed) / (1024 * 1024)).toFixed(
        2,
      );

      console.log(`Total Bytes Emitted : ${megabytesEmitted.toFixed(2)} MB`);
      console.log(`Chunk Count         : ${chunkCounter}`);
      console.log(`Duration            : ${durationMs.toFixed(2)} ms`);
      console.log(`Throughput          : ${throughputMBps} MB/s`);
      console.log(
        `Initial Heap        : ${(initialMemory.heapUsed / (1024 * 1024)).toFixed(2)} MB`,
      );
      console.log(`Peak Heap           : ${(finalMemory.heapUsed / (1024 * 1024)).toFixed(2)} MB`);
      console.log(`Peak Heap Delta     : ${heapDeltaMB} MB`);
      console.log('--------------------------------------------------');

      if (parseFloat(heapDeltaMB) > 20) {
        console.error('BENCHMARK FAILED: Memory usage delta exceeded 20 MB budget!');
        process.exit(1);
      } else {
        console.log(`BENCHMARK PASSED: Peak heap delta (${heapDeltaMB} MB) is under 20 MB limit.`);
      }
    })
    .catch((err) => {
      console.error('Benchmark execution error:', err);
      process.exit(1);
    });
}

runMimeBenchmark();
