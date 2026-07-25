'use strict';

/**
 * In-repo benchmark for jsonpack pack/unpack.
 * Reports throughput, latency, heap, and RSS. Run: npm run bench
 */

const { performance, monitorEventLoopDelay } = require('perf_hooks');
const os = require('os');
const jsonpack = require('../index.js');
const datasets = require('./datasets.js');

const WARMUP_MS = 200;
const MIN_SAMPLES = 20;
const TARGET_MS = 800;

function byteLength(str) {
    return Buffer.byteLength(str, 'utf8');
}

function formatBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
}

function formatMs(ms) {
    if (ms < 0.001) return (ms * 1e6).toFixed(1) + ' ns';
    if (ms < 1) return (ms * 1e3).toFixed(2) + ' µs';
    if (ms < 1000) return ms.toFixed(3) + ' ms';
    return (ms / 1000).toFixed(3) + ' s';
}

function percentile(sorted, p) {
    if (sorted.length === 0) return 0;
    const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
    return sorted[Math.max(0, idx)];
}

function measure(fn, { warmupMs = WARMUP_MS, targetMs = TARGET_MS, minSamples = MIN_SAMPLES } = {}) {
    const t0 = performance.now();
    while (performance.now() - t0 < warmupMs) fn();

    if (typeof global.gc === 'function') global.gc();

    const memBefore = process.memoryUsage();
    const cpuBefore = process.cpuUsage();
    const h = monitorEventLoopDelay({ resolution: 10 });
    h.enable();

    const samples = [];
    const start = performance.now();
    let ops = 0;

    while (ops < minSamples || performance.now() - start < targetMs) {
        const a = performance.now();
        fn();
        const b = performance.now();
        samples.push(b - a);
        ops++;
    }

    const elapsed = performance.now() - start;
    h.disable();
    const cpuAfter = process.cpuUsage(cpuBefore);
    const memAfter = process.memoryUsage();

    samples.sort((x, y) => x - y);
    const totalMs = samples.reduce((s, v) => s + v, 0);
    const mean = totalMs / samples.length;

    return {
        ops,
        elapsedMs: elapsed,
        opsPerSec: (ops / elapsed) * 1000,
        meanMs: mean,
        p50Ms: percentile(samples, 50),
        p95Ms: percentile(samples, 95),
        p99Ms: percentile(samples, 99),
        minMs: samples[0],
        maxMs: samples[samples.length - 1],
        cpuUserMs: cpuAfter.user / 1000,
        cpuSystemMs: cpuAfter.system / 1000,
        cpuTotalMs: (cpuAfter.user + cpuAfter.system) / 1000,
        cpuPercent: ((cpuAfter.user + cpuAfter.system) / 1000 / elapsed) * 100,
        heapUsedDelta: memAfter.heapUsed - memBefore.heapUsed,
        heapUsedAfter: memAfter.heapUsed,
        rssAfter: memAfter.rss,
        externalAfter: memAfter.external,
        elMeanMs: h.mean / 1e6,
        elMaxMs: h.max / 1e6,
        elP99Ms: h.percentile(99) / 1e6
    };
}

function runDataset(name, data) {
    const jsonStr = JSON.stringify(data);
    const jsonBytes = byteLength(jsonStr);
    const packed = jsonpack.pack(data);
    const packedBytes = byteLength(packed);

    // Correctness check
    const round = jsonpack.unpack(packed);
    if (JSON.stringify(round) !== jsonStr) {
        // Dates become ISO strings in JSON.stringify comparison path; use deep structural check via pack again
        const packed2 = jsonpack.pack(round);
        if (packed2 !== packed) {
            throw new Error('Round-trip failed for dataset: ' + name);
        }
    }

    const packStats = measure(() => jsonpack.pack(data));
    const unpackStats = measure(() => jsonpack.unpack(packed));
    const roundTripStats = measure(() => jsonpack.unpack(jsonpack.pack(data)));

    const packThroughputMBs = (jsonBytes * packStats.opsPerSec) / (1024 * 1024);
    const unpackThroughputMBs = (packedBytes * unpackStats.opsPerSec) / (1024 * 1024);

    return {
        name,
        jsonBytes,
        packedBytes,
        ratio: packedBytes / jsonBytes,
        pack: packStats,
        unpack: unpackStats,
        roundTrip: roundTripStats,
        packThroughputMBs,
        unpackThroughputMBs
    };
}

function printHeader() {
    console.log('jsonpack benchmark');
    console.log('==================');
    console.log('Node:     ' + process.version);
    console.log('Platform: ' + process.platform + ' ' + process.arch);
    console.log('CPUs:     ' + os.cpus().length + ' x ' + (os.cpus()[0] && os.cpus()[0].model));
    console.log('Total RAM:' + ' ' + formatBytes(os.totalmem()));
    console.log('Free RAM: ' + formatBytes(os.freemem()));
    console.log('PID:      ' + process.pid);
    console.log('GC flag:  ' + (typeof global.gc === 'function' ? 'enabled (--expose-gc)' : 'disabled'));
    console.log('');
}

function printResult(r) {
    console.log('--- ' + r.name + ' ---');
    console.log(
        '  size: JSON ' +
            formatBytes(r.jsonBytes) +
            ' -> packed ' +
            formatBytes(r.packedBytes) +
            ' (' +
            (r.ratio * 100).toFixed(1) +
            '% of original)'
    );
    console.log(
        '  pack:      ' +
            r.pack.opsPerSec.toFixed(1) +
            ' ops/s | mean ' +
            formatMs(r.pack.meanMs) +
            ' | p50 ' +
            formatMs(r.pack.p50Ms) +
            ' | p95 ' +
            formatMs(r.pack.p95Ms) +
            ' | ' +
            r.packThroughputMBs.toFixed(1) +
            ' MB/s in'
    );
    console.log(
        '  unpack:    ' +
            r.unpack.opsPerSec.toFixed(1) +
            ' ops/s | mean ' +
            formatMs(r.unpack.meanMs) +
            ' | p50 ' +
            formatMs(r.unpack.p50Ms) +
            ' | p95 ' +
            formatMs(r.unpack.p95Ms) +
            ' | ' +
            r.unpackThroughputMBs.toFixed(1) +
            ' MB/s out'
    );
    console.log(
        '  roundtrip: ' +
            r.roundTrip.opsPerSec.toFixed(1) +
            ' ops/s | mean ' +
            formatMs(r.roundTrip.meanMs) +
            ' | p95 ' +
            formatMs(r.roundTrip.p95Ms)
    );
    console.log(
        '  CPU pack:  ' +
            r.pack.cpuPercent.toFixed(1) +
            '% (user ' +
            formatMs(r.pack.cpuUserMs) +
            ' / sys ' +
            formatMs(r.pack.cpuSystemMs) +
            ') over ' +
            formatMs(r.pack.elapsedMs)
    );
    console.log(
        '  CPU unpack:' +
            ' ' +
            r.unpack.cpuPercent.toFixed(1) +
            '% (user ' +
            formatMs(r.unpack.cpuUserMs) +
            ' / sys ' +
            formatMs(r.unpack.cpuSystemMs) +
            ') over ' +
            formatMs(r.unpack.elapsedMs)
    );
    console.log(
        '  RAM pack:  heap ' +
            formatBytes(r.pack.heapUsedAfter) +
            ' (Δ ' +
            formatBytes(r.pack.heapUsedDelta) +
            ') | RSS ' +
            formatBytes(r.pack.rssAfter)
    );
    console.log(
        '  RAM unpack: heap ' +
            formatBytes(r.unpack.heapUsedAfter) +
            ' (Δ ' +
            formatBytes(r.unpack.heapUsedDelta) +
            ') | RSS ' +
            formatBytes(r.unpack.rssAfter)
    );
    console.log(
        '  event loop delay pack p99 ' +
            formatMs(r.pack.elP99Ms) +
            ' / unpack p99 ' +
            formatMs(r.unpack.elP99Ms)
    );
    console.log('');
}

function toMarkdown(results) {
    const lines = [];
    lines.push('# Benchmark results');
    lines.push('');
    lines.push('- Node: ' + process.version);
    lines.push('- Platform: ' + process.platform + ' ' + process.arch);
    lines.push('- CPUs: ' + os.cpus().length + ' x ' + (os.cpus()[0] && os.cpus()[0].model));
    lines.push('- Total RAM: ' + formatBytes(os.totalmem()));
    lines.push('- Date: ' + new Date().toISOString());
    lines.push('');
    lines.push('| Dataset | JSON | Packed | Ratio | Pack ops/s | Unpack ops/s | Pack MB/s | Unpack MB/s | Pack CPU% | Unpack CPU% | Pack RSS | Unpack RSS |');
    lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
    for (const r of results) {
        lines.push(
            '| ' +
                r.name +
                ' | ' +
                formatBytes(r.jsonBytes) +
                ' | ' +
                formatBytes(r.packedBytes) +
                ' | ' +
                (r.ratio * 100).toFixed(1) +
                '% | ' +
                r.pack.opsPerSec.toFixed(1) +
                ' | ' +
                r.unpack.opsPerSec.toFixed(1) +
                ' | ' +
                r.packThroughputMBs.toFixed(1) +
                ' | ' +
                r.unpackThroughputMBs.toFixed(1) +
                ' | ' +
                r.pack.cpuPercent.toFixed(1) +
                ' | ' +
                r.unpack.cpuPercent.toFixed(1) +
                ' | ' +
                formatBytes(r.pack.rssAfter) +
                ' | ' +
                formatBytes(r.unpack.rssAfter) +
                ' |'
        );
    }
    lines.push('');
    lines.push('## Latency detail');
    lines.push('');
    lines.push('| Dataset | Pack mean | Pack p95 | Unpack mean | Unpack p95 | Round-trip mean |');
    lines.push('|---|---:|---:|---:|---:|---:|');
    for (const r of results) {
        lines.push(
            '| ' +
                r.name +
                ' | ' +
                formatMs(r.pack.meanMs) +
                ' | ' +
                formatMs(r.pack.p95Ms) +
                ' | ' +
                formatMs(r.unpack.meanMs) +
                ' | ' +
                formatMs(r.unpack.p95Ms) +
                ' | ' +
                formatMs(r.roundTrip.meanMs) +
                ' |'
        );
    }
    lines.push('');
    return lines.join('\n');
}

function main() {
    const args = process.argv.slice(2);
    const asJson = args.includes('--json');
    const asMd = args.includes('--md');
    const only = args.find((a) => a.startsWith('--only='));
    const filter = only ? only.slice('--only='.length) : null;

    const quiet = asJson || asMd;
    if (!quiet) printHeader();

    const names = Object.keys(datasets).filter((n) => !filter || n === filter || n.includes(filter));
    const results = [];

    for (const name of names) {
        const data = datasets[name]();
        const r = runDataset(name, data);
        results.push(r);
        if (!quiet) printResult(r);
    }

    // Summary averages
    const avg = (sel) => results.reduce((s, r) => s + sel(r), 0) / results.length;
    if (!quiet) {
        console.log('=== Summary (average across datasets) ===');
        console.log('  avg ratio:        ' + (avg((r) => r.ratio) * 100).toFixed(1) + '% of JSON');
        console.log('  avg pack ops/s:   ' + avg((r) => r.pack.opsPerSec).toFixed(1));
        console.log('  avg unpack ops/s: ' + avg((r) => r.unpack.opsPerSec).toFixed(1));
        console.log('  avg pack MB/s:    ' + avg((r) => r.packThroughputMBs).toFixed(1));
        console.log('  avg unpack MB/s:  ' + avg((r) => r.unpackThroughputMBs).toFixed(1));
        console.log('  avg pack CPU%:    ' + avg((r) => r.pack.cpuPercent).toFixed(1));
        console.log('  avg unpack CPU%:  ' + avg((r) => r.unpack.cpuPercent).toFixed(1));
        console.log('  peak RSS:         ' + formatBytes(Math.max(...results.map((r) => Math.max(r.pack.rssAfter, r.unpack.rssAfter)))));
    }

    if (asJson) {
        console.log(
            JSON.stringify(
                {
                    meta: {
                        node: process.version,
                        platform: process.platform,
                        arch: process.arch,
                        cpus: os.cpus().length,
                        totalmem: os.totalmem(),
                        date: new Date().toISOString()
                    },
                    results
                },
                null,
                2
            )
        );
    }

    if (asMd) {
        console.log(toMarkdown(results));
    }

    return results;
}

main();
