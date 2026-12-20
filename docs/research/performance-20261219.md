# VPViz v0.22.1 performance review

Compared with v0.22.0. No source data, cell selection criteria, normalization,
annotation or statistical formula changes. All cells are retained in plots.

Local Node microbenchmarks on 192,443 deposited VP profiles from Yang mouse,
macaque and baboon plus Allen human MERSCOPE, using DRD1, SLC17A6 and LHX6
expression vectors. Median of 12 timed runs after warm-up.

| Operation | Before | After | Speedup |
| --- | ---: | ---: | ---: |
| Cold per-source selection partition | 18.69 ms | 6.10 ms | 3.06x |
| Three-gene overlay masks across four sources | 11.15 ms | 2.71 ms | 4.12x |
| Exact sample-stratified co-detection null | 31.31 ms | 5.78 ms | 5.42x |
| Allen human spatial section grouping | 42.07 ms | 11.31 ms | 3.72x |

Warm partitions are reused by selection identity; the above cold partition
includes a copy of the index array to simulate a new selection. Timings are
algorithm-level measurements, not end-to-end browser or network benchmarks.

Scatter hover indexes are constructed lazily on first pointer lookup rather
than during plot construction; this trades a small one-time first-hover cost
for less work at initial render. Point ordering is unchanged. A proposed
alternative point-ordering implementation was slower and was discarded.

Run `node tests/performance.cjs` from the repository root for deterministic
equivalence tests covering full, filtered, empty and reordered selections,
multi-source and single-source data, masks, exact sample-stratified statistics,
and spatial groups. The optional real-data benchmark
(`VPVIZ_BENCH_REAL=1`) requires external local fixtures: mouse.json,
macaque.json, baboon.json and per-source DRD1/SLC17A6/LHX6 sparse gzip files
named e.g. mouse-DRD1.bin.gz, and an Allen human prepared bundle under
../allen-human/build/. These large data files are not committed here.

Remaining opportunities: profile whole-page rendering in Chromium/Firefox,
evaluate bounded parallel gene fetches, and test on lower-powered phones.
GitHub Pages already serves the existing remote manifests compressed.
