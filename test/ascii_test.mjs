import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { load } from '../assets/vendor/ascii-rest/library.js';
import { mount } from '../assets/vendor/ascii-rest/mount.js';

// These hashes were captured from the unmodified served upstream modules.
const fixture = JSON.parse(await readFile(new URL('./fixtures/ascii_frames.json', import.meta.url)));
for (const [name, hashes] of Object.entries(fixture.pieces)) {
    test(`${name}: original characters and palette indices at six animation times`, async () => {
        const piece = await load[name]();
        const frame = piece.default();
        const color = new Uint8Array(piece.meta.cols * piece.meta.rows);
        for (let i = 0; i < fixture.times.length; i++) {
            const hash = createHash('sha256')
                .update(frame(fixture.times[i], { paper: false, color }))
                .update(color).digest('hex');
            assert.equal(hash, hashes[i], `frame at ${fixture.times[i]}s`);
        }
    });
}

test('night coast reuses fixed distances instead of calculating square roots every frame', async () => {
    const piece = await load['night-coast']();
    const frame = piece.default();
    const sqrt = Math.sqrt;
    let calls = 0;
    Math.sqrt = value => { calls++; return sqrt(value); };
    try {
        frame(0, { color: new Uint8Array(piece.meta.cols * piece.meta.rows) });
        frame(1, { color: new Uint8Array(piece.meta.cols * piece.meta.rows) });
        assert.equal(calls, 0);
    } finally { Math.sqrt = sqrt; }
});

function canvasEnvironment() {
    const observers = [], raf = new Map(), events = new Map();
    let id = 0;
    const context = () => ({ fills: [], draws: [], clearRect() {}, save() {}, restore() {},
        beginPath() {}, rect() {}, clip() {}, fillText() {},
        fillRect(...args) { this.fills.push(args); },
        drawImage(...args) { this.draws.push(args); }
    });
    class Canvas {
        style = {}; clientWidth = 300; ctx = context();
        getContext() { return this.ctx; }
    }
    const document = { hidden: false, createElement: () => new Canvas(),
        addEventListener: (name, callback) => events.set(name, callback),
        removeEventListener: name => events.delete(name) };
    const globals = { HTMLCanvasElement: Canvas, document, devicePixelRatio: 1,
        getComputedStyle: () => ({ color: '#ffffff' }),
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
        ResizeObserver: class { observe() {} disconnect() {} },
        IntersectionObserver: class {
            constructor(callback) { observers.push(callback); }
            observe() {} disconnect() {}
        },
        requestAnimationFrame: callback => { raf.set(++id, callback); return id; },
        cancelAnimationFrame: key => raf.delete(key)
    };
    const previous = new Map();
    for (const [name, value] of Object.entries(globals)) {
        previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
        Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    }
    return { Canvas, document, observers, raf, events,
        tick() {
            const [key, callback] = raf.entries().next().value;
            raf.delete(key); callback(performance.now() + 100);
        },
        restore() {
            for (const [name, descriptor] of previous) {
                if (descriptor) Object.defineProperty(globalThis, name, descriptor);
                else delete globalThis[name];
            }
        }
    };
}

test('full canvas paints clear once; subsequent dirty cells still erase and redraw', () => {
    const env = canvasEnvironment();
    let stop;
    try {
        const canvas = new env.Canvas();
        let frames = 0;
        const piece = { meta: { cols: 3, rows: 2, cell: 1, fps: 15, ground: '#000000', palette: ['#ffffff'] },
            default: () => () => frames++ ? ' AA\n AA' : 'A A\n AA' };
        stop = mount(canvas, piece);
        assert.equal(canvas.ctx.fills.length, 1, 'one full background paint, no duplicate cell clears');
        assert.deepEqual(canvas.ctx.fills[0], [0, 0, 300, 200]);
        assert.equal(canvas.ctx.draws.length, 4, 'all four initial glyphs remain');
        env.observers[0]([{ isIntersecting: true }]);
        env.tick();
        assert.equal(canvas.ctx.fills.length, 3, 'two changed cells are cleared on the next frame');
        assert.equal(canvas.ctx.draws.length, 5, 'one new glyph is drawn');
        env.document.hidden = true; env.events.get('visibilitychange')();
        assert.equal(env.raf.size, 0, 'hidden tabs pause animation');
        env.document.hidden = false; env.events.get('visibilitychange')();
        assert.equal(env.raf.size, 1, 'visible tabs resume automatically');
        env.observers[0]([{ isIntersecting: false }]);
        assert.equal(env.raf.size, 0, 'off-screen animations pause');
    } finally { stop?.(); env.restore(); }
});
