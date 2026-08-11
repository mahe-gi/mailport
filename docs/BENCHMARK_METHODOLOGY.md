# MailPort Benchmark Methodology & Sampling Protocols

This document details the exact methodology, environment specifications, memory sampling protocols, and benchmark scripts used to measure MailPort MIME stream generation and SMTP streaming transfer performance.

> [!NOTE]
> All throughput measurements in this suite represent **synthetic / local loopback stream processing performance** within Node.js. They do not represent real-world network throughput over public internet SMTP providers (which are constrained by remote server socket speed, network latency, and ISP bandwidth limits).

---

## 1. Benchmark Environment Specifications

- **Node.js**: `v24.18.0` (with `--expose-gc`)
- **V8 Engine**: `13.x`
- **Operating System**: macOS (Darwin 25.5.0 ARM64)
- **CPU Architecture**: Apple M-series (ARM64)
- **Package Manager**: `pnpm v11.15.1`

---

## 2. Tested Benchmarks & Protocols

### A. Multi-Run Streaming MIME & Memory Delta Benchmark (`pnpm benchmark:mime`)

- **Script Source**: [`packages/mime/src/benchmark.ts`](file:///Users/mahesh/mailport/packages/mime/src/benchmark.ts)
- **Execution Command**:
  ```bash
  node --expose-gc --import tsx packages/mime/src/benchmark.ts
  ```
- **Methodology**:
  1. Tests attachment streams at **10 MB**, **100 MB**, and **500 MB** binary payload sizes across **3 passes per size**.
  2. Generates binary chunks via `AsyncIterable<Uint8Array>` (1 MB chunks).
  3. Executes `global.gc()` garbage collection before each test pass to establish pre-run memory baselines.
  4. Iterates through `createMimeMessage(prepared)` without array buffering.
  5. Continuously samples Node.js memory across 4 dimensions (`heapUsed`, `rss`, `external`, `arrayBuffers`) and calculates memory deltas (`peak - baseline`).
  6. Reports median and worst-case peak memory deltas alongside synthetic loopback throughput (MB/s).

---

## 3. Memory Sampling Protocol & Analytical Conclusion

Node.js `Buffer` objects are backed by `ArrayBuffer` allocations. Evaluating V8 `heapUsed` alone is insufficient to prove bounded memory because raw binary allocations appear in `arrayBuffers`, `external`, and `rss`.

**Conclusion**: The measurements support sublinear memory growth and demonstrate that MailPort does not buffer the complete attachment in memory under the tested conditions (e.g. streaming a 684 MB emitted MIME payload within ~74.6 MB median heap delta and ~69.5 MB median RSS delta).
