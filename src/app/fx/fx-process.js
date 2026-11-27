import { $, $$, REDUCED, clamp01, createDisposer } from './fx-util.js';

const VERTICAL_MQ = window.matchMedia('(max-width: 899px)');

/*
 * Docket timeline: the rail fills with scroll and each box ticks once the rail reaches it.
 * Progress runs from the docket's top crossing 82% of the viewport to it settling near the
 * upper third (desktop) or its bottom reaching 70% (stacked mobile layout).
 */
/**
 * @param {HTMLElement} docket the `#fx-docket` element
 * @returns {() => void} dispose
 */
export function initProcess(docket) {
  if (!docket || docket.id !== 'fx-docket') throw new Error('process docket markup (#fx-docket) is missing');
  const rail = $('#fx-docket-rail', docket);
  const count = $('#fx-docket-count', docket);
  const steps = $$('.fx-step', docket);

  const life = createDisposer();

  let lastChecked = -1;
  const apply = (p) => {
    rail.style.transform = VERTICAL_MQ.matches ? `scaleY(${p.toFixed(4)})` : `scaleX(${p.toFixed(4)})`;
    let checked = 0;
    steps.forEach((s, i) => {
      const on = p >= 0.04 + (i / (steps.length - 1)) * 0.9;
      s.classList.toggle('is-checked', on);
      if (on) checked++;
    });
    if (checked !== lastChecked) {
      lastChecked = checked;
      count.textContent = String(checked);
    }
  };

  if (REDUCED) {
    apply(1);
    return () => life.dispose();
  }

  const progress = () => {
    const r = docket.getBoundingClientRect();
    const vh = window.innerHeight;
    const start = vh * 0.82;
    const span = VERTICAL_MQ.matches ? r.height + vh * 0.12 : vh * 0.45;
    return clamp01((start - r.top) / span);
  };

  let queued = false;
  const update = () => {
    queued = false;
    apply(progress());
  };
  const onScroll = () => {
    if (queued) return;
    queued = true;
    life.frame(update);
  };
  life.on(window, 'scroll', onScroll, { passive: true });
  life.on(window, 'resize', onScroll);
  life.on(VERTICAL_MQ, 'change', onScroll);
  update();

  return () => life.dispose();
}
