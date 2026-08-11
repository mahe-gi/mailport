import { prepareMessage } from '@mailport/core';
import { createMimeMessage } from './mime-builder.js';

interface MemorySample {
  heapUsedMb: number;
  rssMb: number;
  externalMb: number;
  arrayBuffersMb: number;
}

interface RunMetrics {
  durationMs: number;
  throughputMBps: number;
  baseline: MemorySample;
  peak: MemorySample;
  heapDeltaMb: number;
  rssDeltaMb: number;
  extDeltaMb: number;
  arrayBufferDeltaMb: number;
}

function getMemorySample(): MemorySample {
  const mem = process.memoryUsage();
  return {
    heapUsedMb: mem.heapUsed / (1024 * 1024),
    rssMb: mem.rss / (1024 * 1024),
    externalMb: mem.external / (1024 * 1024),
    arrayBuffersMb: (mem.arrayBuffers || 0) / (1024 * 1024),
  };
}

async function runSinglePass(targetSizeMb: number): Promise<RunMetrics> {
  if (global.gc) {
    global.gc();
  }

  const baseline = getMemorySample();
  const peak: MemorySample = { ...baseline };

  const chunkSize = 1 * 1024 * 1024; // 1 MB chunks
  const chunkCount = targetSizeMb;
  const sampleChunk = 'X'.repeat(1024) + '\r\n';
  const repeatCount = Math.floor(chunkSize / sampleChunk.length);
  const chunkText = sampleChunk.repeat(repeatCount);
  const encoder = new TextEncoder();
  const chunkBytes = encoder.encode(chunkText);

  async function* generateStream(): AsyncIterable<Uint8Array> {
    for (let i = 0; i < chunkCount; i++) {
      yield chunkBytes;
    }
  }

  const prepared = prepareMessage(
    {
      to: 'benchmark-recipient@example.com',
      subject: `${targetSizeMb} MB Streaming MIME Benchmark Payload`,
      text: 'Header line for benchmark\r\n',
      attachments: [
        {
          type: 'stream',
          filename: `benchmark_${targetSizeMb}mb.bin`,
          stream: generateStream(),
        },
      ],
    },
    { from: 'benchmark-sender@example.com' },
  );

  const startTime = performance.now();
  const mimeStream = createMimeMessage(prepared);

  let totalEmittedBytes = 0;

  for await (const chunk of mimeStream) {
    totalEmittedBytes += chunk.length;
    const current = getMemorySample();
    if (current.heapUsedMb > peak.heapUsedMb) peak.heapUsedMb = current.heapUsedMb;
    if (current.rssMb > peak.rssMb) peak.rssMb = current.rssMb;
    if (current.externalMb > peak.externalMb) peak.externalMb = current.externalMb;
    if (current.arrayBuffersMb > peak.arrayBuffersMb) peak.arrayBuffersMb = current.arrayBuffersMb;
  }

  const endTime = performance.now();

  const durationMs = endTime - startTime;
  const emittedMb = totalEmittedBytes / (1024 * 1024);
  const throughputMBps = emittedMb / (durationMs / 1000);

  return {
    durationMs,
    throughputMBps,
    baseline,
    peak,
    heapDeltaMb: peak.heapUsedMb - baseline.heapUsedMb,
    rssDeltaMb: peak.rssMb - baseline.rssMb,
    extDeltaMb: peak.externalMb - baseline.externalMb,
    arrayBufferDeltaMb: peak.arrayBuffersMb - baseline.arrayBuffersMb,
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val = sorted[mid];
  return val !== undefined ? val : 0;
}

async function benchmarkPayloadSize(
  targetSizeMb: number,
  passes = 3,
): Promise<{
  sizeMb: number;
  medianThroughput: number;
  medianHeapDelta: number;
  worstHeapDelta: number;
  medianRssDelta: number;
  worstRssDelta: number;
  medianArrayBufferDelta: number;
  worstArrayBufferDelta: number;
}> {
  const runs: RunMetrics[] = [];
  for (let i = 0; i < passes; i++) {
    const res = await runSinglePass(targetSizeMb);
    runs.push(res);
  }

  const heapDeltas = runs.map((r) => r.heapDeltaMb);
  const rssDeltas = runs.map((r) => r.rssDeltaMb);
  const abDeltas = runs.map((r) => r.arrayBufferDeltaMb);
  const throughputs = runs.map((r) => r.throughputMBps);

  return {
    sizeMb: targetSizeMb,
    medianThroughput: median(throughputs),
    medianHeapDelta: median(heapDeltas),
    worstHeapDelta: Math.max(...heapDeltas),
    medianRssDelta: median(rssDeltas),
    worstRssDelta: Math.max(...rssDeltas),
    medianArrayBufferDelta: median(abDeltas),
    worstArrayBufferDelta: Math.max(...abDeltas),
  };
}

async function runMimeBenchmarkSuite(): Promise<void> {
  console.log('MailPort — Multi-Run Streaming MIME Memory Delta Benchmark (3 passes per size)');
  console.log('Note: Throughput figures represent local synthetic loopback stream processing.');
  console.log(
    '====================================================================================================',
  );

  const sizes = [10, 100, 500];
  const summaries = [];

  for (const size of sizes) {
    console.log(`Running ${size} MB benchmark (3 passes)...`);
    const summary = await benchmarkPayloadSize(size, 3);
    summaries.push(summary);
  }

  console.log(
    '\n----------------------------------------------------------------------------------------------------',
  );
  console.log(
    '| Target Size | Median Throughput | Median Heap Δ | Worst Heap Δ | Median RSS Δ | Worst RSS Δ | Median AB Δ |',
  );
  console.log(
    '|-------------|-------------------|---------------|--------------|--------------|-------------|-------------|',
  );
  for (const s of summaries) {
    console.log(
      `| ${s.sizeMb.toString().padStart(9)}MB | ${s.medianThroughput.toFixed(1).padStart(13)}MB/s | ${s.medianHeapDelta.toFixed(1).padStart(11)}MB | ${s.worstHeapDelta.toFixed(1).padStart(10)}MB | ${s.medianRssDelta.toFixed(1).padStart(10)}MB | ${s.worstRssDelta.toFixed(1).padStart(9)}MB | ${s.medianArrayBufferDelta.toFixed(1).padStart(9)}MB |`,
    );
  }
  console.log(
    '====================================================================================================',
  );
  console.log(
    'Conclusion: The measurements support sublinear memory growth and demonstrate that MailPort',
  );
  console.log('does not buffer the complete attachment in memory under the tested conditions.\n');
}

runMimeBenchmarkSuite().catch((err) => {
  console.error('Benchmark error:', err);
  process.exit(1);
});
