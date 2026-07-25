# Benchmark results

- Node: v25.0.0
- Platform: win32 x64
- CPUs: 16 x 13th Gen Intel(R) Core(TM) i5-1340P
- Total RAM: 14060.87 MB
- Date: 2026-07-25T04:57:21.259Z

| Dataset | JSON | Packed | Ratio | Pack ops/s | Unpack ops/s | Pack MB/s | Unpack MB/s | Pack CPU% | Unpack CPU% | Pack RSS | Unpack RSS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| geojson-small | 7.6 KB | 3.5 KB | 46.2% | 6521.1 | 16611.1 | 48.1 | 56.6 | 103.5 | 101.5 | 64.73 MB | 73.87 MB |
| geojson-medium | 77.1 KB | 25.8 KB | 33.5% | 564.2 | 1571.4 | 42.5 | 39.7 | 105.1 | 97.5 | 107.47 MB | 107.95 MB |
| geojson-large | 312.1 KB | 104.0 KB | 33.3% | 82.3 | 138.5 | 25.1 | 14.1 | 107.5 | 96.7 | 176.06 MB | 204.76 MB |
| ecommerce-small | 7.5 KB | 4.1 KB | 54.5% | 3490.0 | 11232.7 | 25.7 | 45.0 | 99.5 | 97.6 | 178.05 MB | 178.54 MB |
| ecommerce-medium | 75.6 KB | 30.3 KB | 40.1% | 443.1 | 1421.9 | 32.7 | 42.1 | 101.3 | 101.5 | 180.24 MB | 180.53 MB |
| ecommerce-large | 303.5 KB | 115.8 KB | 38.1% | 106.1 | 306.9 | 31.4 | 34.7 | 101.3 | 97.4 | 182.62 MB | 212.46 MB |
| api-small | 10.4 KB | 4.9 KB | 47.3% | 4313.7 | 10238.5 | 43.7 | 49.0 | 101.6 | 97.6 | 183.59 MB | 185.14 MB |
| api-medium | 104.0 KB | 30.8 KB | 29.6% | 408.7 | 1276.2 | 41.5 | 38.3 | 99.3 | 99.5 | 184.62 MB | 185.99 MB |
| api-large | 417.2 KB | 114.4 KB | 27.4% | 101.6 | 374.0 | 41.4 | 41.8 | 98.8 | 99.4 | 186.99 MB | 228.09 MB |
| nested-deep | 1.3 KB | 560 B | 41.4% | 27712.8 | 71936.0 | 35.8 | 38.4 | 101.7 | 99.6 | 187.93 MB | 189.48 MB |
| mixed-array | 85.4 KB | 55.4 KB | 64.9% | 353.2 | 929.5 | 29.4 | 50.3 | 101.3 | 101.6 | 191.81 MB | 193.48 MB |
| plain-object | 83 B | 79 B | 95.2% | 385603.6 | 402864.7 | 30.5 | 30.4 | 99.6 | 97.7 | 200.39 MB | 201.51 MB |

## Latency detail

| Dataset | Pack mean | Pack p95 | Unpack mean | Unpack p95 | Round-trip mean |
|---|---:|---:|---:|---:|---:|
| geojson-small | 153.04 ┬╡s | 276.30 ┬╡s | 60.07 ┬╡s | 93.10 ┬╡s | 207.52 ┬╡s |
| geojson-medium | 1.771 ms | 3.106 ms | 635.73 ┬╡s | 1.082 ms | 2.745 ms |
| geojson-large | 12.142 ms | 19.896 ms | 7.215 ms | 11.621 ms | 27.798 ms |
| ecommerce-small | 286.20 ┬╡s | 501.70 ┬╡s | 88.82 ┬╡s | 149.10 ┬╡s | 350.12 ┬╡s |
| ecommerce-medium | 2.256 ms | 3.737 ms | 702.80 ┬╡s | 1.129 ms | 3.103 ms |
| ecommerce-large | 9.423 ms | 14.945 ms | 3.257 ms | 5.587 ms | 14.088 ms |
| api-small | 231.48 ┬╡s | 428.90 ┬╡s | 97.42 ┬╡s | 163.40 ┬╡s | 322.70 ┬╡s |
| api-medium | 2.445 ms | 3.761 ms | 782.84 ┬╡s | 1.229 ms | 3.734 ms |
| api-large | 9.836 ms | 16.423 ms | 2.673 ms | 3.522 ms | 10.890 ms |
| nested-deep | 35.93 ┬╡s | 56.80 ┬╡s | 13.76 ┬╡s | 18.90 ┬╡s | 49.37 ┬╡s |
| mixed-array | 2.830 ms | 3.500 ms | 1.075 ms | 1.462 ms | 4.113 ms |
| plain-object | 2.49 ┬╡s | 3.80 ┬╡s | 2.39 ┬╡s | 2.80 ┬╡s | 4.95 ┬╡s |

