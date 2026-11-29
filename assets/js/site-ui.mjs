// Keep daisyUI's checkbox-driven presentation and give the drawer modal behavior.
export function initDrawer(doc = document) {
    const toggle = doc.getElementById('menu-toggle');
    const checkbox = doc.getElementById('my-drawer');
    const panel = doc.getElementById('site-menu');
    const background = doc.querySelector('.drawer-content');
    if (!toggle || !checkbox || !panel || !background) return;

    const win = doc.defaultView;
    const closeButton = panel.querySelector('aside [data-drawer-close]');
    let open = false;
    let returnFocus;
    let overflow;

    function setOpen(next) {
        if (next === open) return;
        open = next;
        checkbox.checked = open;
        toggle.setAttribute('aria-expanded', String(open));
        if (open) {
            returnFocus = doc.activeElement;
            overflow = doc.documentElement.style.overflow;
            panel.inert = false;
            panel.setAttribute('aria-hidden', 'false');
            background.inert = true;
            doc.documentElement.style.overflow = 'hidden';
            (closeButton || panel).focus();
        } else {
            background.inert = false;
            doc.documentElement.style.overflow = overflow;
            if (returnFocus?.isConnected) returnFocus.focus();
            panel.inert = true;
            panel.setAttribute('aria-hidden', 'true');
        }
    }

    toggle.addEventListener('click', () => setOpen(!open));
    checkbox.addEventListener('change', () => setOpen(checkbox.checked));
    panel.querySelectorAll('[data-drawer-close]').forEach(button => {
        button.addEventListener('click', () => setOpen(false));
    });
    panel.addEventListener('click', event => {
        if (event.target.closest('a[href]')) setOpen(false);
    });
    doc.addEventListener('keydown', event => {
        if (!open) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            setOpen(false);
        } else if (event.key === 'Tab') {
            const focusable = [...panel.querySelectorAll(
                'a[href], button, input, select, textarea, [tabindex]'
            )].filter(el => !el.disabled && el.tabIndex >= 0 &&
                el.getClientRects().length && win.getComputedStyle(el).visibility !== 'hidden');
            const first = focusable[0] || panel;
            const last = focusable.at(-1) || panel;
            if (!panel.contains(doc.activeElement) ||
                (event.shiftKey && doc.activeElement === first) ||
                (!event.shiftKey && doc.activeElement === last) || !focusable.length) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            }
        }
    });
}

// Loading and painting the page takes priority; decorative work uses idle slots.
export function initAsciiArt(doc = document, load = () => import('../vendor/ascii-rest/ascii.js')) {
    const elements = [...doc.querySelectorAll('ascii-art[data-ascii-piece], ascii-art[data-ascii-pieces]')];
    if (!elements.length) return;
    const win = doc.defaultView;
    let library;
    const idle = callback => {
        if (win.requestIdleCallback) win.requestIdleCallback(callback, { timeout: 1000 });
        else win.setTimeout(callback, 0);
    };
    const pending = new WeakSet();
    function activate(element) {
        if (pending.has(element) || element.hasAttribute('piece')) return;
        pending.add(element);
        idle(async () => {
            try {
                library ||= load();
                await library;
                const pieces = (element.dataset.asciiPieces || element.dataset.asciiPiece).split(/\s+/);
                element.setAttribute('piece', pieces[Math.floor(Math.random() * pieces.length)]);
            } catch (error) {
                library = null;
                pending.delete(element);
                console.warn('ASCII animation could not load:', error);
                // A temporary network error should not permanently disable the animation.
                win.addEventListener('online', () => activate(element), { once: true });
            }
        });
    }
    function observe() {
        if (!win.IntersectionObserver) {
            elements.forEach(activate);
            return;
        }
        const observer = new win.IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    observer.unobserve(entry.target);
                    activate(entry.target);
                }
            });
        }, { rootMargin: '200px' });
        elements.forEach(element => observer.observe(element));
    }
    function afterPaint() {
        win.requestAnimationFrame(() => win.requestAnimationFrame(() => idle(observe)));
    }
    if (doc.readyState === 'complete') afterPaint();
    else win.addEventListener('load', afterPaint, { once: true });
}

if (typeof document !== 'undefined') {
    initDrawer();
    initAsciiArt();
}
