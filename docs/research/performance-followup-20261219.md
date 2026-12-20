# VPViz v0.22.2 — gene loading and repeated computations

- Cross-species marker panels and discovery now load 2–4 genes concurrently
  (fewer when many datasets are selected), keeping the display and CSV rows
  in their original input order. Each gene still reads all measured sources
  and applies the same sample-level formulas. Jobs already in flight may
  finish after a selection change; no new jobs are scheduled after cancellation.
- Cache immutable selection/vector summaries and per-source sample groups
  with weak keys. Caching cannot change the denominator or include excluded
  cells. Avoid a second sample scan to count detected cells. Cache single-study
  cluster palettes separately by annotation scheme.
- Progress during discovery counts all scanned genes, including genes below
  the detection threshold.

## Verification

`node tests/performance.cjs` and `node tests/prefetch.cjs` run before browser
validation. The latter compares exact counts/summary values, case-insensitive
ambiguous-gene lookup, pooled rat labels, sample selections, annotation
palettes, ordered output, concurrency, cancellation and error propagation.

A 12-gene simulated network workload (18–28 ms per independent gene job,
four-source window of 4) completed in 281 ms serial versus 81 ms pipelined
(~3.45x). This is controlled simulated latency, not a measured production
network improvement. Repeated cached summaries bypass the entire input scan;
the initial calculation still scans all cells. No data or normalization changes.

`node tests/mobile-performance.cjs` is an informational browser profile
using a 390x844 touch viewport and 4x Chromium CPU throttling with the existing
data server. It reports initial UMAP, gene switch, repeat render and marker
panel timings on the current version; it is not a physical-device test or a
before/after browser benchmark. Timing is not a deployment gate. The local
environment lacks a working browser binary; the browser profile is run by CI.

The bounded lookahead uses some additional memory and concurrent fetches.
The existing source-vector cache size limit remains unchanged. If a selection
is replaced, already-started requests may still finish and populate the cache.
