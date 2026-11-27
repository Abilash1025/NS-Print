import { $, $$, REDUCED, barcodeSVG, createDisposer, fontsReady } from './fx-util.js';
import { createFinishScene, FINISH_MATS, FOILS, STOCKS } from './fx-fin3d.js';

/*
 * Spec-sheet details that only the configurator needs (finish code, sheen/touch meters,
 * "feels like" line, best-for list). Labels, descriptions and photos come from the site data.
 */
const DETAILS = {
  matte: {
    code: 'MT', sheen: 2, touch: 5,
    feel: 'Fresh uncoated paper — calm, papery, no glare.',
    use: 'business cards, menus, stationery',
  },
  gloss: {
    code: 'GL', sheen: 9, touch: 3,
    feel: 'Glassy and bright — colours jump under the lights.',
    use: 'flyers, posters, photo-led pieces',
  },
  soft: {
    code: 'ST', sheen: 1, touch: 9,
    feel: 'Velvet in the hand — peach-skin smooth.',
    use: 'premium cards, packaging, invitations',
  },
  foil: {
    code: 'FL', sheen: 10, touch: 6,
    feel: 'A flash of metal every time the card turns.',
    use: 'logos, invitations, gift packaging',
  },
  emboss: {
    code: 'EM', sheen: 3, touch: 10,
    feel: 'Run a thumb across it — the logo rises to meet you.',
    use: 'wedding suites, letterheads, premium cards',
  },
};

/**
 * @param {HTMLElement} root the `.fx-fin` element
 * @param {{ finishes: { id: string, label: string, description: string, image: string }[],
 *   foilDetailImage: string,
 *   brand: { name: string, subtitle: string, tagline: string, phoneDisplay: string, email: string, addressLines: string[] } }} options
 * @returns {() => void} dispose
 */
export function initFinishes(root, { finishes, foilDetailImage, brand }) {
  if (!root || !root.classList.contains('fx-fin')) throw new Error('finishes markup (.fx-fin) is missing');
  const stage = $('#fx-fin-stage', root);
  const canvas = $('#fx-fin-canvas', root);
  if (!stage || !canvas) throw new Error('finishes markup (#fx-fin-stage / #fx-fin-canvas) is missing');

  const FINISHES = {};
  for (const f of finishes) {
    if (!DETAILS[f.id] || !FINISH_MATS[f.id]) throw new Error(`finishes: no material/spec preset for finish "${f.id}"`);
    FINISHES[f.id] = { ...DETAILS[f.id], label: f.label, desc: f.description, photo: f.image };
  }
  const ORDER = finishes.map((f) => f.id);
  const total = String(ORDER.length).padStart(2, '0');

  const life = createDisposer();
  const state = { product: 'card', stock: '350', finish: ORDER[0], foil: 'gold' };
  let scene = null;
  life.add(() => {
    if (scene) scene.dispose();
    scene = null;
  });

  const q = (sel) => $(sel, root);
  const qq = (sel) => $$(sel, root);

  function out(key, value) {
    qq(`[data-fx-out="${key}"]`).forEach((el) => { el.textContent = value; });
  }

  function flash(keys) {
    if (REDUCED) return;
    keys.map((k) => q(`[data-fx-out="${k}"]`)?.closest('div')).filter(Boolean).forEach((row) => {
      row.classList.remove('is-flash');
      void row.offsetWidth;
      row.classList.add('is-flash');
    });
    const stamp = q('#fx-spec-stamp');
    stamp.classList.remove('is-on');
    void stamp.offsetWidth;
    stamp.classList.add('is-on');
  }

  function render(changed) {
    const f = FINISHES[state.finish];
    const isFoil = state.finish === 'foil';
    const code = `FS${state.stock}${f.code}${state.product === 'card' ? 'C' : 'B'}`;

    root.dataset.fxFinish = state.finish;
    q('#fx-fin-idx').textContent = String(ORDER.indexOf(state.finish) + 1).padStart(2, '0');
    q('#fx-fin-total').textContent = total;
    q('#fx-fin-name').textContent = f.label;
    q('#fx-fin-desc').textContent = f.desc;
    q('#fx-fin-use').textContent = `Best for · ${f.use}`;
    q('#fx-fin-readout').textContent = `${state.stock}gsm · ${f.label}${isFoil ? ` · ${FOILS[state.foil].label}` : ''}`;

    out('product', state.product === 'card' ? 'Business card' : 'Product box');
    out('stock', `${state.stock}gsm`);
    out('caliper', STOCKS[state.stock].caliper);
    out('finish', f.label);
    out('foil', isFoil ? FOILS[state.foil].label : '—');
    out('code', code);
    out('sheen', String(f.sheen));
    out('touch', String(f.touch));
    out('feel', f.feel);

    qq('[data-fx-meter-cells]').forEach((cells) => {
      if (!cells.children.length) cells.innerHTML = '<i></i>'.repeat(10);
      const val = f[cells.dataset.fxMeterCells];
      Array.from(cells.children).forEach((cell, i) => cell.classList.toggle('on', i < val));
    });

    const barcode = q('#fx-spec-barcode');
    barcode.dataset.code = code;
    barcode.innerHTML = barcodeSVG(code);

    const nextSrc = isFoil && state.foil !== 'gold' ? foilDetailImage : f.photo;
    const img = q('#fx-spec-photo');
    if (img.getAttribute('src') !== nextSrc) {
      img.classList.add('is-swapping');
      const swap = () => {
        life.on(img, 'load', () => img.classList.remove('is-swapping'), { once: true });
        life.on(img, 'error', () => {
          img.classList.remove('is-swapping');
          console.warn('[fx finishes] reference photo failed to load:', nextSrc);
        }, { once: true });
        img.src = nextSrc;
        img.alt = `${f.label} finish reference photo`;
      };
      if (REDUCED) swap(); else life.timeout(swap, 160);
    }
    const fallback = q('#fx-fin-fallback');
    if (!fallback.hidden) fallback.src = f.photo;

    const map = { stock: ['stock', 'caliper'], finish: ['finish', 'sheen', 'touch', 'feel'], foil: ['foil'], product: ['product'] };
    if (changed) flash([...(map[changed] || []), 'code']);
  }

  function press(selector, active) {
    qq(selector).forEach((b) => {
      const on = b === active;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function setFinish(name) {
    if (name === state.finish || !FINISHES[name]) return;
    state.finish = name;
    press('[data-fx-finish-opt]', q(`[data-fx-finish-opt="${name}"]`));
    press('[data-fx-ref]', q(`[data-fx-ref="${name}"]`));
    const foilOn = name === 'foil';
    q('#fx-ctl-foil').setAttribute('aria-disabled', String(!foilOn));
    qq('[data-fx-foil]').forEach((b) => { b.disabled = !foilOn; });
    scene?.setFinish(name);
    render('finish');
  }

  function bindControls() {
    qq('[data-fx-product]').forEach((btn) => life.on(btn, 'click', () => {
      const name = btn.dataset.fxProduct;
      if (name === state.product) return;
      state.product = name;
      press('[data-fx-product]', btn);
      scene?.setProduct(name);
      render('product');
    }));
    qq('[data-fx-stock]').forEach((btn) => life.on(btn, 'click', () => {
      if (btn.dataset.fxStock === state.stock) return;
      state.stock = btn.dataset.fxStock;
      press('[data-fx-stock]', btn);
      scene?.setStock(state.stock);
      render('stock');
    }));
    qq('[data-fx-finish-opt]').forEach((btn) => life.on(btn, 'click', () => setFinish(btn.dataset.fxFinishOpt)));
    qq('[data-fx-ref]').forEach((btn) => life.on(btn, 'click', () => setFinish(btn.dataset.fxRef)));
    qq('[data-fx-foil]').forEach((btn) => life.on(btn, 'click', () => {
      if (btn.dataset.fxFoil === state.foil) return;
      state.foil = btn.dataset.fxFoil;
      press('[data-fx-foil]', btn);
      scene?.setFoil(state.foil);
      render('foil');
    }));
  }

  function updateReadouts(p) {
    const ranges = { rough: 1, coat: 1, metal: 1, relief: 1 };
    for (const [key, value] of Object.entries(p)) {
      const dd = q(`[data-fx-read="${key}"]`);
      const bar = q(`[data-fx-meter="${key}"]`);
      if (dd) dd.textContent = value.toFixed(2);
      if (bar) bar.style.transform = `scaleX(${Math.min(1, Math.max(0, value / ranges[key])).toFixed(3)})`;
    }
  }

  function showFallback() {
    stage.classList.add('is-fallback');
    const img = q('#fx-fin-fallback');
    img.src = FINISHES[state.finish].photo;
    img.hidden = false;
  }

  function revealStamp() {
    const stamp = q('#fx-spec-stamp');
    if (REDUCED) { stamp.classList.add('is-on'); return; }
    const io = life.observe(new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      life.timeout(() => stamp.classList.add('is-on'), 700);
    }, { threshold: 0.4 }));
    io.observe(q('#fx-spec'));
  }

  try {
    render();
    updateReadouts({ rough: FINISH_MATS[state.finish].roughness, coat: 0, metal: 0, relief: 0 });
    bindControls();
    revealStamp();
  } catch (err) {
    life.dispose();
    throw err;
  }

  fontsReady.then(() => {
    if (life.disposed) return;
    try {
      scene = createFinishScene({ canvas, container: stage, reduced: REDUCED, state: { ...state }, brand, onParams: updateReadouts });
    } catch (err) {
      console.error('[fx finishes] 3D stage failed to initialise; showing the reference photo instead:', err);
      scene = null;
    }
    if (!scene) showFallback();
    else stage.classList.add('is-ready');
  }).catch((err) => console.error('[fx finishes]', err));

  return () => life.dispose();
}
