import { gsap } from 'gsap';
import { $, $$, REDUCED, clamp01, createDisposer, fillBarcodes, mulberry32, svgEl } from './fx-util.js';

/*
 * Hero production line (adapted from concept 05): one 8-up business-card sheet is fed,
 * imposed, printed in four CMYK passes, die-cut, stacked and boxed. A single GSAP
 * timeline drives the SVG; the job ticket is derived from the timeline time.
 */

const PLATES = ['c', 'm', 'y', 'k'];
const PLATE_HEX = { c: '#00aeef', m: '#ec008c', y: '#fff200', k: '#171516' };
const PLATE_NAME = { c: 'Cyan', m: 'Magenta', y: 'Yellow', k: 'Key (black)' };
const CARD_W = 88;
const CARD_H = 50;
const BOX_SLOT = { x: 356, y: 209 };
const BOX_CARD_SCALE = 1.35;
const MOBILE_MQ = window.matchMedia('(max-width: 959px)');

const T = { feed: 0, impose: 1.5, print: 3.5, cut: 7.3, stack: 9.6, box: 11.6, done: 13.6, out: 15.2, end: 16.4 };
const STAGES = [T.feed, T.impose, T.print, T.cut, T.stack, T.box];
const PASS = { start: 3.6, step: 0.9, dur: 0.82 };
const INK_USE = { c: 18, m: 23, y: 14, k: 11 };
const NAMES = ['Feed', 'Impose', 'Print', 'Die-cut', 'Stack', 'Box'];
const SUBS = ['Sheet 01 of 63 off the stack', '8-up imposition · crop marks', '', 'Die line · 8 cards', 'Counting into the box', 'Sealed · stamped · dispatched'];

function roundedRectPath(w, h, r) {
  return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
}

function buildPipeline(root) {
  const clipsRoot = $('#fx-cardClips', root);
  const masksRoot = $('#fx-cutMasks', root);
  const cardsRoot = $('#fx-cards', root);
  const cropsRoot = $('#fx-crops', root);
  const barRoot = $('#fx-colorbar', root);
  const regsRoot = $('#fx-regs', root);

  const cards = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const i = r * 4 + c;
      const x = 200 + c * (CARD_W + 16);
      const y = 162 + r * (CARD_H + 16);

      const g = svgEl('g', { class: 'fx-card' }, cardsRoot);
      const shadow = svgEl('rect', { x: 2, y: 5, width: CARD_W, height: CARD_H, rx: 3, fill: '#000', opacity: 0, filter: 'url(#fx-soft)' }, g);
      const paper = svgEl('rect', { width: CARD_W, height: CARD_H, rx: 0, fill: '#ffffff' }, g);

      const clipRects = {};
      const plates = {};
      for (const p of PLATES) {
        const cp = svgEl('clipPath', { id: `fx-cp-${i}-${p}` }, clipsRoot);
        clipRects[p] = svgEl('rect', { x: -2, y: -2, width: 0, height: CARD_H + 4 }, cp);
        const pg = svgEl('g', { 'clip-path': `url(#fx-cp-${i}-${p})` }, g);
        if (p !== 'k') pg.style.mixBlendMode = 'multiply';
        plates[p] = pg;
      }
      svgEl('path', { d: 'M34 50C48 34 64 25 88 22V30C67 32 53 40 45 50Z', fill: PLATE_HEX.c }, plates.c);
      svgEl('circle', { cx: 79, cy: 10.5, r: 3.6, fill: PLATE_HEX.c }, plates.c);
      svgEl('path', { d: 'M43 50C55 39 69 33 88 30V38C72 39 61 44 54 50Z', fill: PLATE_HEX.m }, plates.m);
      svgEl('circle', { cx: 83, cy: 10.5, r: 3.6, fill: PLATE_HEX.m }, plates.m);
      svgEl('path', { d: 'M52 50C62 44 73 40 88 38V46C77 46 69 48 63 50Z', fill: PLATE_HEX.y }, plates.y);
      svgEl('circle', { cx: 81, cy: 7, r: 3.6, fill: PLATE_HEX.y }, plates.y);
      svgEl('rect', { width: 36, height: CARD_H, fill: PLATE_HEX.k }, plates.k);
      const ns = svgEl('text', { x: 18, y: 29, 'text-anchor': 'middle', class: 'fx-card-ns', fill: '#f4f2ee' }, plates.k);
      ns.textContent = 'NS';
      const pm = svgEl('text', { x: 18.4, y: 37, 'text-anchor': 'middle', class: 'fx-card-pm', fill: '#f4f2ee' }, plates.k);
      pm.textContent = 'PRINT MART';
      svgEl('rect', { x: 42, y: 9, width: 26, height: 2.4, fill: PLATE_HEX.k }, plates.k);
      svgEl('rect', { x: 42, y: 14, width: 18, height: 1.4, fill: '#8f8a87' }, plates.k);
      svgEl('rect', { x: 42, y: 17.5, width: 22, height: 1.4, fill: '#8f8a87' }, plates.k);

      const frame = svgEl('path', { d: `M0 0H${CARD_W}V${CARD_H}H0Z`, fill: 'none', stroke: '#00aeef', 'stroke-width': 0.8, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, g);

      const cutD = roundedRectPath(CARD_W, CARD_H, 3);
      const mask = svgEl('mask', { id: `fx-cm-${i}`, maskUnits: 'userSpaceOnUse', x: -10, y: -10, width: CARD_W + 20, height: CARD_H + 20 }, masksRoot);
      const maskPath = svgEl('path', { d: cutD, fill: 'none', stroke: '#fff', 'stroke-width': 4, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, mask);
      const cut = svgEl('path', { d: cutD, fill: 'none', stroke: '#ec008c', 'stroke-width': 1.1, 'stroke-dasharray': '3 2', mask: `url(#fx-cm-${i})` }, g);
      const laser = svgEl('circle', { r: 2.4, fill: '#fff200', stroke: '#ec008c', 'stroke-width': 1, filter: 'url(#fx-laserGlow)', opacity: 0 }, g);

      const L = 5;
      const o = 2;
      const d = [
        `M${x - o - L} ${y}H${x - o}M${x} ${y - o - L}V${y - o}`,
        `M${x + CARD_W + o} ${y}H${x + CARD_W + o + L}M${x + CARD_W} ${y - o - L}V${y - o}`,
        `M${x - o - L} ${y + CARD_H}H${x - o}M${x} ${y + CARD_H + o}V${y + CARD_H + o + L}`,
        `M${x + CARD_W + o} ${y + CARD_H}H${x + CARD_W + o + L}M${x + CARD_W} ${y + CARD_H + o}V${y + CARD_H + o + L}`,
      ].join('');
      const crop = svgEl('path', { d, fill: 'none', pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, cropsRoot);

      cards.push({ g, x, y, shadow, paper, clipRects, frame, cut, maskPath, laser, crop, cutLen: cut.getTotalLength() });
    }
  }

  const regs = [[190, 220], [610, 220]].map(([cx, cy]) => {
    const rg = svgEl('g', {}, regsRoot);
    svgEl('circle', { cx, cy, r: 4.5 }, rg);
    svgEl('path', { d: `M${cx - 8} ${cy}H${cx + 8}M${cx} ${cy - 8}V${cy + 8}` }, rg);
    return rg;
  });

  const barOutline = svgEl('g', { opacity: 0 }, barRoot);
  const barClips = {};
  const barGroups = {};
  for (const p of PLATES) {
    const cp = svgEl('clipPath', { id: `fx-cpb-${p}` }, clipsRoot);
    barClips[p] = svgEl('rect', { x: 180, y: 310, width: 0, height: 24 }, cp);
    barGroups[p] = svgEl('g', { 'clip-path': `url(#fx-cpb-${p})` }, barRoot);
    if (p !== 'k') barGroups[p].style.mixBlendMode = 'multiply';
  }
  for (let j = 0; j < 28; j++) {
    const px = 204 + j * 14;
    svgEl('rect', { x: px, y: 320, width: 10, height: 7, fill: 'none', stroke: '#d9d6d0', 'stroke-width': 0.6 }, barOutline);
    const p = PLATES[j % 4];
    svgEl('rect', { x: px, y: 320, width: 10, height: 7, fill: PLATE_HEX[p], opacity: Math.floor(j / 4) % 2 ? 0.5 : 1 }, barGroups[p]);
  }

  return { cards, regs, barOutline, barClips };
}

function buildTimeline(P, root) {
  const sheet = $('#fx-sheet', root);
  const slug = $('#fx-slug', root);
  const roller = $('#fx-roller', root);
  const rollerInk = $('#fx-rollerInk', root);
  const boxAll = $('#fx-boxAll', root);
  const boxBase = $('#fx-boxBase', root);
  const flapTop = $('#fx-flapTop', root);
  const flapBot = $('#fx-flapBot', root);
  const tape = $('#fx-tape', root);
  const stamp = $('#fx-stamp', root);
  const rig = $('#fx-rig', root);

  gsap.set(sheet, { x: -560, rotation: -1.2, svgOrigin: '400 220' });
  gsap.set(P.regs, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' });
  P.cards.forEach((c) => gsap.set(c.g, { x: c.x, y: c.y, rotation: 0, scale: 1, transformOrigin: '50% 50%' }));
  gsap.set(roller, { x: 150 });
  gsap.set(boxBase, { scale: 0.86, y: 18, transformOrigin: '50% 50%' });
  gsap.set(flapTop, { scaleY: -1, transformOrigin: '50% 0%' });
  gsap.set(flapBot, { scaleY: -1, transformOrigin: '50% 100%' });
  gsap.set(tape, { scaleY: 0, transformOrigin: '50% 0%' });
  gsap.set(stamp, { scale: 2.6, transformOrigin: '50% 50%' });

  const plateSweep = { c: { v: 150 }, m: { v: 150 }, y: { v: 150 }, k: { v: 150 } };
  const renderPlate = (p) => {
    const v = plateSweep[p].v;
    for (const c of P.cards) c.clipRects[p].setAttribute('width', Math.max(0, v - c.x + 2).toFixed(2));
    P.barClips[p].setAttribute('width', Math.max(0, v - 180).toFixed(2));
  };

  const cutProg = P.cards.map(() => ({ v: 0 }));
  const renderCut = () => {
    P.cards.forEach((c, i) => {
      const v = cutProg[i].v;
      c.maskPath.setAttribute('stroke-dashoffset', (1 - v).toFixed(4));
      if (v > 0.001 && v < 0.999) {
        const pt = c.cut.getPointAtLength(v * c.cutLen);
        c.laser.setAttribute('cx', pt.x.toFixed(2));
        c.laser.setAttribute('cy', pt.y.toFixed(2));
        c.laser.setAttribute('opacity', 1);
      } else {
        c.laser.setAttribute('opacity', 0);
      }
    });
  };

  const tl = gsap.timeline({ repeat: -1, paused: true });

  tl.addLabel('feed', T.feed)
    .to(sheet, { x: 0, rotation: 0, duration: 1.15, ease: 'power3.out' }, 0.2);

  tl.addLabel('impose', T.impose)
    .to(slug, { opacity: 1, duration: 0.3 }, T.impose + 0.1)
    .to(P.cards.map((c) => c.frame), { attr: { 'stroke-dashoffset': 0 }, duration: 0.55, stagger: 0.07, ease: 'power2.inOut' }, T.impose + 0.2)
    .to(P.cards.map((c) => c.crop), { attr: { 'stroke-dashoffset': 0 }, duration: 0.45, stagger: 0.05, ease: 'power1.inOut' }, T.impose + 0.5)
    .to(P.regs, { opacity: 1, scale: 1, duration: 0.4, stagger: 0.1, ease: 'back.out(2)' }, T.impose + 0.9)
    .to(P.barOutline, { opacity: 1, duration: 0.3 }, T.impose + 1.1);

  tl.addLabel('print', T.print)
    .to(roller, { opacity: 1, duration: 0.15 }, T.print)
    .to(P.cards.map((c) => c.frame), { opacity: 0, duration: 0.3 }, T.print + 0.05);
  PLATES.forEach((p, n) => {
    const at = PASS.start + n * PASS.step;
    tl.set(rollerInk, { attr: { fill: PLATE_HEX[p] } }, at)
      .fromTo(roller, { x: 150 }, { x: 650, duration: PASS.dur, ease: 'power1.inOut', immediateRender: false }, at)
      .to(plateSweep[p], { v: 650, duration: PASS.dur, ease: 'power1.inOut', onUpdate: () => renderPlate(p) }, at);
  });
  tl.to(roller, { opacity: 0, duration: 0.2 }, PASS.start + 3 * PASS.step + PASS.dur);

  tl.addLabel('cut', T.cut)
    .to(cutProg, { v: 1, duration: 1.05, stagger: 0.05, ease: 'none', onUpdate: renderCut }, T.cut + 0.1)
    .to(sheet, { y: 70, opacity: 0, rotation: 2, duration: 0.7, ease: 'power2.in' }, T.cut + 1.55)
    .to(P.cards.map((c) => c.shadow), { opacity: 0.45, duration: 0.4 }, T.cut + 1.5)
    .to(P.cards.map((c) => c.paper), { attr: { rx: 3 }, duration: 0.2 }, T.cut + 1.5)
    .to(P.cards.map((c) => c.cut), { opacity: 0, duration: 0.4 }, T.cut + 1.9);
  const rnd = mulberry32(526);
  P.cards.forEach((c) => {
    const dx = (c.x + CARD_W / 2 - 400) * 0.14 + (rnd() - 0.5) * 8;
    const dy = (c.y + CARD_H / 2 - 220) * 0.42 + (rnd() - 0.5) * 6;
    tl.to(c.g, { x: c.x + dx, y: c.y + dy, rotation: (rnd() - 0.5) * 9, duration: 0.95, ease: 'elastic.out(1, 0.55)' }, T.cut + 1.55 + rnd() * 0.12);
  });

  tl.addLabel('stack', T.stack)
    .to(boxBase, { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(1.6)' }, T.stack)
    .to([flapTop, flapBot], { opacity: 1, duration: 0.3 }, T.stack + 0.05);
  P.cards.forEach((c, i) => {
    const at = T.stack + 0.4 + i * 0.14;
    const tx = BOX_SLOT.x + (rnd() - 0.5) * 4;
    const ty = BOX_SLOT.y - i * 1.6;
    tl.to(c.g, { x: tx, rotation: (rnd() - 0.5) * 5, duration: 0.55, ease: 'power3.inOut' }, at)
      .to(c.g, { y: ty, duration: 0.55, ease: 'back.in(1.3)' }, at)
      .to(c.g, { keyframes: { scale: [1, 1.55, BOX_CARD_SCALE] }, duration: 0.55, ease: 'none' }, at)
      .to(c.shadow, { opacity: 0.2, duration: 0.3 }, at + 0.35);
  });

  tl.addLabel('box', T.box)
    .to(flapTop, { scaleY: 1, duration: 0.45, ease: 'power2.in' }, T.box + 0.1)
    .to(flapBot, { scaleY: 1, duration: 0.45, ease: 'power2.in' }, T.box + 0.35)
    .to(tape, { opacity: 1, duration: 0.05 }, T.box + 0.85)
    .to(tape, { scaleY: 1, duration: 0.4, ease: 'power2.out' }, T.box + 0.85)
    .to(stamp, { opacity: 0.95, duration: 0.05 }, T.box + 1.35)
    .to(stamp, { scale: 1, duration: 0.22, ease: 'power4.in' }, T.box + 1.35)
    .to(rig, { keyframes: { x: [0, -7, 6, -4, 3, -1, 0], y: [0, 3, -2, 1.5, -0.5, 0, 0] }, duration: 0.42, ease: 'none' }, T.box + 1.57)
    .addLabel('done', T.done);

  tl.to(boxAll, { x: 470, duration: 0.95, ease: 'power2.in' }, T.out)
    .to({}, { duration: 0.01 }, T.end - 0.01);

  return tl;
}

function createTicket(root) {
  const chips = $$('.fx-chip', root);
  const logItems = $$('#fx-t-log li', root);
  const plateLeds = $$('.fx-ticket__plates i', root);
  const inks = PLATES.map((p) => {
    const el = $(`.fx-ink[data-ink="${p}"]`, root);
    return { p, el, fill: el.querySelector('i'), value: el.querySelector('em') };
  });
  const ui = {
    stageN: $('#fx-t-stage-n', root), stageName: $('#fx-t-stage-name', root), bar: $('#fx-t-bar', root), qty: $('#fx-t-qty', root),
    status: $('#fx-t-status', root), statusWrap: $('.fx-ticket__status', root), led: $('#fx-t-led', root), approved: $('#fx-t-approved', root),
    hudStage: $('#fx-hud-stage', root), hudSub: $('#fx-hud-sub', root),
  };
  const BASE_SEC = 9 * 3600 + 40 * 60;
  const clock = (t) => {
    const s = Math.round(BASE_SEC + t * 37);
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  };
  const cache = {};
  const put = (key, el, value, prop = 'textContent') => {
    if (cache[key] === value) return;
    cache[key] = value;
    el[prop] = value;
  };

  function render(t) {
    let stage = 0;
    for (let i = 0; i < STAGES.length; i++) if (t >= STAGES[i]) stage = i;
    const complete = t >= T.done;

    let sub = SUBS[stage];
    let plateIdx = -1;
    if (stage === 2) {
      plateIdx = Math.min(3, Math.max(0, Math.floor((t - PASS.start) / PASS.step)));
      sub = `Pass ${plateIdx + 1}/4 · ${PLATE_NAME[PLATES[plateIdx]]}`;
    }
    if (complete) sub = 'Dispatched to Cedar Leaf Café';

    put('stageN', ui.stageN, String(stage + 1).padStart(2, '0'));
    put('stageName', ui.stageName, complete ? 'Done' : NAMES[stage]);
    put('hudStage', ui.hudStage, `${String(stage + 1).padStart(2, '0')} — ${complete ? 'Dispatched' : NAMES[stage]}`);
    put('hudSub', ui.hudSub, sub);
    put('bar', ui.bar.style, `${(clamp01(t / T.done) * 100).toFixed(2)}%`, 'width');

    const qty = Math.round(500 * clamp01((t - T.print) / (T.box - 0.05 - T.print)));
    put('qty', ui.qty, String(qty).padStart(3, '0'));

    const status = t < 0.2 ? 'Queued' : complete ? 'Dispatched' : 'In production';
    if (cache.status !== status) {
      put('status', ui.status, status);
      ui.statusWrap.classList.toggle('is-done', complete);
      ui.led.className = `fx-led${complete ? ' fx-led--done' : t < 0.2 ? '' : ' fx-led--live'}`;
    }

    const approved = t >= T.print - 0.1;
    if (cache.approved !== approved) {
      cache.approved = approved;
      ui.approved.classList.toggle('is-on', approved);
    }

    const chipKey = `${stage}-${complete}`;
    if (cache.chips !== chipKey) {
      cache.chips = chipKey;
      chips.forEach((chip, i) => {
        chip.classList.toggle('is-active', i === stage && !complete);
        chip.classList.toggle('is-done', i < stage || complete);
        chip.setAttribute('aria-pressed', String(i === stage && !complete));
      });
      logItems.forEach((li, i) => {
        li.classList.toggle('is-done', i < stage || complete);
        li.classList.toggle('is-active', i === stage && !complete);
        li.querySelector('time').textContent = t >= STAGES[i] ? clock(STAGES[i]) : '--:--:--';
      });
    }

    const platesKey = stage > 2 || complete ? 4 : stage === 2 ? plateIdx + 1 : 0;
    if (cache.plates !== platesKey) {
      cache.plates = platesKey;
      plateLeds.forEach((led, i) => led.classList.toggle('on', i < platesKey));
    }

    inks.forEach(({ p, el, fill, value }, i) => {
      const used = clamp01((t - (PASS.start + i * PASS.step)) / PASS.dur);
      const level = 100 - INK_USE[p] * used;
      put(`ink-${p}`, fill.style, `scaleX(${(level / 100).toFixed(3)})`, 'transform');
      put(`inkv-${p}`, value, `${Math.round(level)}%`);
      const active = stage === 2 && plateIdx === i && !complete;
      if (cache[`inka-${p}`] !== active) {
        cache[`inka-${p}`] = active;
        el.classList.toggle('is-active', active);
      }
    });
  }

  return { render, chips };
}

/**
 * Boots the production line inside `root` (the `.fx-line` element).
 * @param {HTMLElement} root
 * @returns {() => void} dispose — stops the timeline and removes every listener/observer/timer.
 */
export function initHero(root) {
  if (!root || !root.classList.contains('fx-line')) throw new Error('hero production line markup (.fx-line) is missing');

  const life = createDisposer();
  let tl = null;
  let jump = null;
  life.add(() => {
    if (jump) jump.kill();
    jump = null;
    if (tl) {
      tl.eventCallback('onUpdate', null);
      tl.kill();
    }
    tl = null;
  });

  try {
    fillBarcodes(root);

    const svg = $('#fx-pipe', root);
    const fit = () => svg.setAttribute('preserveAspectRatio', MOBILE_MQ.matches ? 'xMidYMid slice' : 'xMidYMid meet');
    fit();
    life.on(MOBILE_MQ, 'change', fit);

    const P = buildPipeline(root);
    tl = buildTimeline(P, root);
    const ticket = createTicket(root);
    tl.eventCallback('onUpdate', () => ticket.render(tl.time()));

    let inView = true;
    let started = false;
    const shouldRun = () => started && inView && !document.hidden && !jump;
    const sync = () => {
      if (!tl) return;
      if (shouldRun()) tl.play(); else if (!jump) tl.pause();
    };

    ticket.chips.forEach((chip, i) => {
      life.on(chip, 'click', () => {
        if (jump) jump.kill();
        jump = null;
        if (REDUCED) {
          const next = i < STAGES.length - 1 ? STAGES[i + 1] - 0.02 : T.done + 0.01;
          tl.time(next);
          ticket.render(next);
          return;
        }
        const target = STAGES[i] + 0.02;
        const dist = Math.abs(tl.time() - target);
        tl.pause();
        jump = gsap.to(tl, {
          time: target,
          duration: Math.min(1.3, 0.35 + dist * 0.07),
          ease: 'power2.inOut',
          onComplete: () => { jump = null; started = true; sync(); },
        });
      });
    });

    if (REDUCED) {
      tl.time(T.done + 0.01);
      ticket.render(T.done + 0.01);
      return () => life.dispose();
    }

    ticket.render(0);
    life.observe(new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }, { threshold: 0 })).observe(root);
    life.on(document, 'visibilitychange', sync);
    // let the panel's reveal transition land before the sheet starts moving
    life.timeout(() => { started = true; sync(); }, 650);
  } catch (err) {
    life.dispose();
    throw err;
  }

  return () => life.dispose();
}
