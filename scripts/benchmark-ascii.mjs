// Supply the original served night-coast.js; its SHA-256 is recorded in upstream.json.
// This is a Node CPU benchmark, not a browser/TBT/Lighthouse measurement.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import * as local from '../assets/vendor/ascii-rest/pieces/night-coast.js';

const path = process.argv[2];
if (!path) throw new Error('Usage: node scripts/benchmark-ascii.mjs /path/to/original/night-coast.js');
const source = await readFile(path);
const provenance = JSON.parse(await readFile(new URL('../assets/vendor/ascii-rest/upstream.json', import.meta.url)));
assert.equal(createHash('sha256').update(source).digest('hex'), provenance.files['pieces/night-coast.js'].sha256);
const upstream = await import('data:text/javascript;base64,' + source.toString('base64'));
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
function measure(piece) {
    const start = performance.now();
    const frame = piece.default();
    const initMs = performance.now() - start;
    const color = new Uint8Array(20000);
    for (let i = 0; i < 100; i++) frame(i / 15, { color });
    const begin = performance.now();
    for (let i = 100; i < 340; i++) frame(i / 15, { color });
    return { initMs, frameMs: (performance.now() - begin) / 240 };
}
const oldRuns = [], newRuns = [];
for (let i = 0; i < 5; i++) {
    if (i % 2) { newRuns.push(measure(local)); oldRuns.push(measure(upstream)); }
    else { oldRuns.push(measure(upstream)); newRuns.push(measure(local)); }
}
console.log(process.version, '5 alternating samples; 100 warmup + 240 measured frames/sample; 15fps timestamps');
for (const [name, samples] of [['upstream', oldRuns], ['local', newRuns]]) {
    console.log(name, JSON.stringify({ initMs: median(samples.map(x => x.initMs)), frameMs: median(samples.map(x => x.frameMs)) }));
}
