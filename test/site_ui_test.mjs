import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initDrawer, initAsciiArt } from '../assets/js/site-ui.mjs';

function target(extra = {}) {
    const handlers = new Map();
    return Object.assign({
        addEventListener(name, callback) {
            if (!handlers.has(name)) handlers.set(name, []);
            handlers.get(name).push(callback);
        },
        emit(name, values = {}) {
            const event = { target: this, preventDefault() { this.prevented = true; }, ...values };
            for (const callback of handlers.get(name) || []) callback(event);
            return event;
        }
    }, extra);
}

function drawer() {
    const doc = target({ documentElement: { style: { overflow: 'auto' } },
        defaultView: { getComputedStyle: element => ({ visibility: element.visibility || 'visible' }) } });
    function element(extra) {
        const attrs = {};
        return target({
            isConnected: true, tabIndex: 0, inert: false,
            setAttribute: (name, value) => attrs[name] = value,
            getAttribute: name => attrs[name],
            focus() { doc.activeElement = this; },
            getClientRects() { return [{}]; },
            closest() { return null; }, ...extra
        });
    }
    const toggle = element(), checkbox = element(), background = element();
    const close = element(), overlay = element({ tabIndex: -1 }), last = element();
    const hidden = element({ visibility: 'hidden' }), disabled = element({ disabled: true });
    const controls = [overlay, close, last, hidden, disabled];
    const panel = element({ inert: true,
        querySelector: () => close,
        querySelectorAll: selector => selector === '[data-drawer-close]' ? [overlay, close] : controls,
        contains: element => controls.includes(element) || element === panel
    });
    doc.getElementById = id => ({ 'menu-toggle': toggle, 'my-drawer': checkbox, 'site-menu': panel })[id];
    doc.querySelector = () => background;
    toggle.focus();
    initDrawer(doc);
    return { doc, toggle, checkbox, background, panel, close, overlay, last };
}

test('menu opens, focuses its close button and makes the page inert', () => {
    const f = drawer();
    f.toggle.emit('click');
    assert.equal(f.checkbox.checked, true);
    assert.equal(f.toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(f.panel.getAttribute('aria-hidden'), 'false');
    assert.equal(f.panel.inert, false);
    assert.equal(f.background.inert, true);
    assert.equal(f.doc.activeElement, f.close);
    assert.equal(f.doc.documentElement.style.overflow, 'hidden');
});

test('Tab and Shift+Tab wrap inside the menu, excluding hidden/disabled controls', () => {
    const f = drawer();
    f.toggle.emit('click');
    assert.equal(f.doc.emit('keydown', { key: 'Tab', shiftKey: true }).prevented, true);
    assert.equal(f.doc.activeElement, f.last);
    f.doc.emit('keydown', { key: 'Tab' });
    assert.equal(f.doc.activeElement, f.close);
});

for (const action of ['Escape', 'close', 'overlay']) {
    test(`${action} closes the menu, restores scroll and returns focus`, () => {
        const f = drawer();
        f.toggle.emit('click');
        if (action === 'Escape') f.doc.emit('keydown', { key: 'Escape' });
        else f[action].emit('click');
        assert.equal(f.checkbox.checked, false);
        assert.equal(f.toggle.getAttribute('aria-expanded'), 'false');
        assert.equal(f.panel.inert, true);
        assert.equal(f.panel.getAttribute('aria-hidden'), 'true');
        assert.equal(f.background.inert, false);
        assert.equal(f.doc.activeElement, f.toggle);
        assert.equal(f.doc.documentElement.style.overflow, 'auto');
    });
}

function animations({ observer = true, idle = true } = {}) {
    const raf = [], tasks = [];
    let observeCallback, loads = 0;
    const win = target({ requestAnimationFrame: callback => raf.push(callback),
        setTimeout: callback => tasks.push(callback) });
    if (idle) win.requestIdleCallback = callback => tasks.push(callback);
    if (observer) win.IntersectionObserver = class {
        constructor(callback) { observeCallback = callback; }
        observe() {} unobserve() {}
    };
    function element(dataset) {
        const attrs = {};
        return { dataset, hasAttribute: name => name in attrs,
            setAttribute: (name, value) => attrs[name] = value, attrs };
    }
    const scene = element({ asciiPieces: 'earthrise saturn-rise' });
    const cat = element({ asciiPiece: 'cat' });
    const doc = { readyState: 'loading', defaultView: win, querySelectorAll: () => [scene, cat] };
    initAsciiArt(doc, async () => { loads++; });
    return { win, scene, cat, raf, tasks, get loads() { return loads; },
        enter(element) { observeCallback([{ target: element, isIntersecting: true }]); },
        paint() { win.emit('load'); raf.shift()(); raf.shift()(); tasks.shift()(); },
        async flush() { while (tasks.length) await tasks.shift()(); }
    };
}

test('ASCII scenes wait for load, paint, visibility and idle time; footer stays deferred', async () => {
    const f = animations();
    assert.equal(f.loads, 0);
    f.paint();
    assert.equal(f.loads, 0);
    f.enter(f.scene);
    assert.equal(f.loads, 0);
    await f.flush();
    assert.equal(f.loads, 1);
    assert.ok(['earthrise', 'saturn-rise'].includes(f.scene.attrs.piece));
    assert.equal(f.cat.attrs.piece, undefined);
    f.enter(f.cat);
    await f.flush();
    assert.equal(f.cat.attrs.piece, 'cat');
    assert.equal(f.loads, 1, 'both animations share one module load');
});

test('ASCII animations still start when idle/visibility APIs are unavailable', async () => {
    const f = animations({ observer: false, idle: false });
    f.paint();
    await f.flush();
    assert.ok(f.scene.attrs.piece);
    assert.equal(f.cat.attrs.piece, 'cat');
    assert.equal(f.loads, 1);
});
