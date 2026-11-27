export const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const SVGNS = 'http://www.w3.org/2000/svg';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic Code-128-looking barcode (decorative, not scannable). */
export function barcodeBars(code) {
  const rnd = mulberry32(hashStr(code));
  const bars = [];
  let x = 0;
  const push = (w, isBar) => { if (isBar) bars.push([x, w]); x += w; };
  push(2, true); push(1, false); push(1, true); push(1, false);
  for (const ch of code) {
    let v = ch.charCodeAt(0) * 7 + Math.floor(rnd() * 97);
    for (let k = 0; k < 6; k++) {
      push(1 + (v % 3), k % 2 === 0);
      v = Math.floor(v / 3) + Math.floor(rnd() * 5);
    }
  }
  push(2, true); push(1, false); push(1, true);
  return { bars, width: x };
}

export function barcodeSVG(code) {
  const { bars, width } = barcodeBars(code);
  const rects = bars.map(([x, w]) => `<rect x="${x}" y="0" width="${w}" height="40"/>`).join('');
  return `<svg viewBox="0 0 ${width} 40" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${rects}</svg>`;
}

export function fillBarcodes(root = document) {
  $$('.fx-barcode[data-code]', root).forEach((el) => { el.innerHTML = barcodeSVG(el.dataset.code); });
}

/** Resolves once the site fonts used on canvases are ready (or after a timeout). */
export const fontsReady = Promise.race([
  Promise.all([
    document.fonts.load('800 100px "Sora"', 'NS'),
    document.fonts.load('700 100px "Sora"', 'Print'),
    document.fonts.load('700 30px "Plus Jakarta Sans"', 'PRINT'),
    document.fonts.load('500 30px "Plus Jakarta Sans"', '+94'),
  ]).then(() => document.fonts.ready),
  new Promise((resolve) => setTimeout(resolve, 2500)),
]).catch((err) => console.warn('[fonts] falling back to system fonts for canvas art', err));

/** Calls cb(isVisible) whenever the element enters or leaves the viewport (plus margin). */
export function watchVisibility(el, cb, rootMargin = '0px') {
  const io = new IntersectionObserver(([entry]) => cb(entry.isIntersecting), { rootMargin, threshold: 0 });
  io.observe(el);
  return io;
}

/**
 * Collects everything a section adds to the page (listeners, observers, timers, frames,
 * custom cleanups) so one dispose() call can tear it all down when Angular destroys the view.
 */
export function createDisposer() {
  const controller = new AbortController();
  const observers = new Set();
  const timers = new Set();
  const frames = new Set();
  const cleanups = [];
  let disposed = false;

  return {
    get disposed() { return disposed; },
    on(target, type, fn, options = {}) {
      target.addEventListener(type, fn, { ...options, signal: controller.signal });
    },
    observe(observer) {
      observers.add(observer);
      return observer;
    },
    timeout(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
      return id;
    },
    frame(fn) {
      const id = requestAnimationFrame((t) => { frames.delete(id); fn(t); });
      frames.add(id);
      return id;
    },
    add(fn) {
      cleanups.push(fn);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      controller.abort();
      observers.forEach((o) => o.disconnect());
      observers.clear();
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
      frames.forEach((id) => cancelAnimationFrame(id));
      frames.clear();
      const errors = [];
      while (cleanups.length) {
        const fn = cleanups.pop();
        try { fn(); } catch (err) { errors.push(err); }
      }
      if (errors.length) throw new AggregateError(errors, 'fx dispose: cleanup step(s) failed');
    },
  };
}
