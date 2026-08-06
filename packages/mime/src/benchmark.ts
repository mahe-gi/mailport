import { prepareMessage } from '@project-relay/core';
import { createMimeMessage } from './mime-builder.js';

async function* create100MBChunkStream(
  totalBytes: number,
  chunkSize: number,
): AsyncIterable<Uint8Array> {
  const chunk = new Uint8Array(chunkSize);
  for (let i = 0; i < chunkSize; i++) {
    chunk[i] = i % 256;
  }

  let generated = 0;
  while (generated < totalBytes) {
    const nextSize = Math.min(chunkSize, totalBytes - generated);
    generated += nextSize;
    if (nextSize === chunkSize) {
      yield chunk;
    } else {
      yield chunk.subarray(0, nextSize);
    }
  }
}

async function runBenchmark(): Promise<void> {
  console.log('Project Relay — 100 MB Streaming MIME Benchmark');

  if (globalThis.gc) {
    globalThis.gc();
  }

  const initialHeap = process.memoryUsage().heapUsed;
  const targetBytes = 100 * 1024 * 1024; // 100 MB
  const chunkSize = 64 * 1024; // 64 KB chunks

  const prepared = prepareMessage(
    {
      to: 'benchmark@example.com',
      subject: '100MB Stream Test',
      text: 'Benchmark stream body',
      attachments: [
        {
          type: 'stream',
          filename: 'large_data.bin',
          stream: create100MBChunkStream(targetBytes, chunkSize),
        },
      ],
    },
    { from: 'benchmark-sender@example.com' },
  );

  let totalBytesProcessed = 0;
  let chunkCount = 0;
  let peakHeap = initialHeap;

  const startTime = performance.now();

  const mimeStream = createMimeMessage(prepared);

  for await (const chunk of mimeStream) {
    totalBytesProcessed += chunk.length;
    chunkCount++;

    const currentHeap = process.memoryUsage().heapUsed;
    if (currentHeap > peakHeap) {
      peakHeap = currentHeap;
    }
  }

  const endTime = performance.now();
  const durationMs = endTime - startTime;
  const throughputMBs = totalBytesProcessed / (1024 * 1024) / (durationMs / 1000);
  const peakHeapDeltaMB = (peakHeap - initialHeap) / (1024 * 1024);

  console.log('--------------------------------------------------');
  console.log(`Total Bytes Emitted : ${(totalBytesProcessed / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Chunk Count         : ${chunkCount}`);
  console.log(`Duration            : ${durationMs.toFixed(2)} ms`);
  console.log(`Throughput          : ${throughputMBs.toFixed(2)} MB/s`);
  console.log(`Initial Heap        : ${(initialHeap / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Peak Heap           : ${(peakHeap / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Peak Heap Delta     : ${peakHeapDeltaMB.toFixed(2)} MB`);
  console.log('--------------------------------------------------');

  const maxAllowedHeapDeltaMB = 20.0;
  if (peakHeapDeltaMB > maxAllowedHeapDeltaMB) {
    console.error(
      `BENCHMARK FAILED: Peak heap delta (${peakHeapDeltaMB.toFixed(2)} MB) exceeded target threshold (${maxAllowedHeapDeltaMB} MB)!`,
    );
    process.exit(1);
  }

  console.log(
    `BENCHMARK PASSED: Peak heap delta (${peakHeapDeltaMB.toFixed(2)} MB) is under ${maxAllowedHeapDeltaMB} MB limit.`,
  );
}

runBenchmark().catch((err) => {
  console.error('Benchmark Error:', err);
  process.exit(1);
});
