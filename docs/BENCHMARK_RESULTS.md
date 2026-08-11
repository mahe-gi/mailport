# Empirical Benchmark Results

**Date**: August 11, 2026
**Node.js**: `v24.18.0`
**OS**: macOS (Darwin ARM64)
**Execution Type**: Synthetic / Local Loopback Benchmark (3 passes per size)

---

## 1. Multi-Run Streaming MIME Benchmark Results (`pnpm benchmark:mime`)

_Emitted payload includes Base64 33% expansion overhead + MIME headers + line breaks. Memory values represent deltas above pre-run garbage-collected baseline._

| Target Binary Size | Emitted Payload Size | Median Throughput | Median Heap Δ | Worst Heap Δ | Median RSS Δ | Worst RSS Δ | Median ArrayBuffer Δ |
| ------------------ | -------------------- | ----------------- | ------------- | ------------ | ------------ | ----------- | -------------------- |
| **10 MB**          | 13.7 MB              | **418.3 MB/s**    | 14.9 MB       | 19.3 MB      | 19.1 MB      | 49.0 MB     | 13.6 MB              |
| **100 MB**         | 136.8 MB             | **582.7 MB/s**    | 47.7 MB       | 74.6 MB      | 79.3 MB      | 98.6 MB     | 32.5 MB              |
| **500 MB**         | 684.2 MB             | **614.7 MB/s**    | 74.6 MB       | 74.6 MB      | 69.5 MB      | 70.7 MB     | 49.7 MB              |

---

## 2. Benchmark Analysis & Conclusion

> The measurements support sublinear memory growth and demonstrate that MailPort does not buffer the complete attachment in memory under the tested conditions.

1. **Sublinear Memory Scaling**: As binary payload size scales **50x** (from 10 MB to 500 MB), median heap delta increases by only **~5.0x** (14.9 MB to 74.6 MB) and median ArrayBuffer delta increases by **~3.6x** (13.6 MB to 49.7 MB).
2. **Synthetic Disclaimers**: All throughput numbers measure local Node.js process and socket streaming rates. Real-world SMTP delivery speed depends on external network connectivity, server bandwidth, and ISP socket limits.
