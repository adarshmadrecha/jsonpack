# Performance comparison (before vs after)

Measured on the same machine with `benchmark/bench.js` from PR #34 (`node --expose-gc`).

- Node: v25.0.0
- Platform: win32 x64
- CPUs: 16 x 13th Gen Intel Core i5-1340P
- Total RAM: ~14 GB
- Date: 2026-07-25

## Throughput

| Dataset | Pack before | Pack after | Pack Δ | Unpack before | Unpack after | Unpack Δ | Pack MB/s before | Pack MB/s after | Unpack MB/s before | Unpack MB/s after |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| geojson-small | 6740 | 12776 | +89.6% | 17443 | 16907 | -3.1% | 49.7 | 94.2 | 59.5 | 57.6 |
| geojson-medium | 748 | 1367 | +82.7% | 1921 | 2032 | +5.8% | 56.3 | 102.9 | 48.5 | 51.3 |
| geojson-large | 177 | 294 | +65.9% | 457 | 478 | +4.7% | 53.9 | 89.5 | 46.4 | 48.6 |
| ecommerce-small | 5013 | 9511 | +89.7% | 11681 | 14194 | +21.5% | 36.9 | 70.0 | 46.8 | 56.9 |
| ecommerce-medium | 543 | 889 | +63.7% | 1710 | 1835 | +7.3% | 40.1 | 65.6 | 50.6 | 54.3 |
| ecommerce-large | 102 | 220 | +115.8% | 397 | 437 | +10.0% | 30.2 | 65.3 | 44.9 | 49.4 |
| api-small | 5945 | 11076 | +86.3% | 13961 | 15683 | +12.3% | 60.2 | 112.2 | 66.8 | 75.1 |
| api-medium | 601 | 1137 | +89.1% | 1856 | 1830 | -1.4% | 61.1 | 115.5 | 55.8 | 55.0 |
| api-large | 153 | 270 | +77.1% | 424 | 430 | +1.3% | 62.2 | 110.2 | 47.4 | 48.0 |
| nested-deep | 31530 | 57235 | +81.5% | 78251 | 87369 | +11.7% | 40.7 | 73.9 | 41.8 | 46.7 |
| mixed-array | 382 | 544 | +42.5% | 1022 | 896 | -12.3% | 31.8 | 45.3 | 55.3 | 48.4 |
| plain-object | 461406 | 454065 | -1.6% | 423621 | 525175 | +24.0% | 36.5 | 35.9 | 31.9 | 39.6 |

## Averages across datasets

| Metric | Change |
|---|---:|
| Pack ops/s | **+73.6%** |
| Unpack ops/s | **+6.9%** |
| Pack MB/s | **+73.5%** |
| Unpack MB/s | **+7.2%** |

## What changed (no breaking changes)

- Tagged integer AST leaves instead of `{ type, index }` objects (less GC pressure on pack)
- Pre-sized container arrays via `Object.keys` / known lengths
- Static encode/decode maps + fast paths when escaping is unnecessary
- Base-36 encoding cache for common dictionary indices
- Structure emission via parts array + `join` (avoids quadratic string concat)
- Dictionary built with `Object.create(null)`
- Packed string format and public API unchanged; all existing tests pass

## CPU / RAM

Both before and after keep the process near ~100% of one core during pack/unpack (expected for CPU-bound sync work). Peak RSS stayed in a similar range (~50–230 MB depending on dataset size and V8 heap growth across the suite). Pack completes faster, so CPU-time per operation drops roughly with the ops/s gain.
