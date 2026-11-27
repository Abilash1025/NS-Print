import { gsap } from 'gsap';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { barcodeBars } from './fx-util.js';

/*
 * Finishes stage: concept 05's card + box with physically based materials, driven by
 * concept 01's interaction model (drag to turn with spring-back, a spin + tilt whenever
 * the finish changes, an orbiting key light and a sweep light for glossy surfaces).
 * Every finish is a set of material numbers tweened with GSAP.
 */

export const FINISH_MATS = {
  matte: { roughness: 0.86, clearcoat: 0, clearcoatRoughness: 0.5, sheen: 0, sheenRoughness: 0.6, tint: 0.95, bump: 0, foil: 0, key: 1.35, sweep: 0 },
  gloss: { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, sheen: 0, sheenRoughness: 0.5, tint: 1, bump: 0, foil: 0, key: 1.2, sweep: 1 },
  soft: { roughness: 1, clearcoat: 0, clearcoatRoughness: 0.6, sheen: 1, sheenRoughness: 0.3, tint: 0.88, bump: 0, foil: 0, key: 1.35, sweep: 0 },
  foil: { roughness: 0.74, clearcoat: 0, clearcoatRoughness: 0.5, sheen: 0, sheenRoughness: 0.6, tint: 0.95, bump: 0.25, foil: 1, key: 1.6, sweep: 0.8 },
  emboss: { roughness: 0.8, clearcoat: 0, clearcoatRoughness: 0.5, sheen: 0, sheenRoughness: 0.6, tint: 0.98, bump: 1, foil: 0, key: 2.3, sweep: 0 },
};

export const STOCKS = {
  300: { card: 0.035, flap: 0.032, caliper: '0.35 mm' },
  350: { card: 0.05, flap: 0.045, caliper: '0.42 mm' },
  400: { card: 0.07, flap: 0.065, caliper: '0.48 mm' },
};

export const FOILS = {
  gold: { label: 'Gold', hex: 0xe2b65a },
  silver: { label: 'Silver', hex: 0xdadee3 },
  rose: { label: 'Rose gold', hex: 0xe9a690 },
};

const INK = '#171516';
const PAPER = '#f7f6f3';
const MUTED = '#8f8a87';
const CMYK = ['#00aeef', '#ec008c', '#fff200', INK];
const CARD_W = 3.5;
const CARD_H = 2;
const BASE_ROT = { x: -0.2, y: -0.42 };

/* ---------------------------------------------------------------- artwork */
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function spacing(ctx, value) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = value;
}

/** Draws text left-aligned at (x, y), shrinking the font size if it would run past maxWidth. */
function fitText(ctx, text, x, y, maxWidth, weight, size, family) {
  let px = size;
  ctx.font = `${weight} ${px}px ${family}`;
  while (px > 10 && ctx.measureText(text).width > maxWidth) {
    px -= 1;
    ctx.font = `${weight} ${px}px ${family}`;
  }
  ctx.fillText(text, x, y);
}

function drawFeathers(ctx, cx, cy, r0, width, from, to) {
  CMYK.slice(0, 3).forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r0 + i * width * 1.25, from, to);
    ctx.stroke();
  });
}

function drawLogo(ctx, cx, baseline, size, color) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  spacing(ctx, `${Math.round(-size * 0.03)}px`);
  ctx.font = `800 ${size}px Sora, "Arial Black", sans-serif`;
  ctx.fillText('NS', cx, baseline);
  ctx.font = `700 ${Math.round(size * 0.125)}px "Plus Jakarta Sans", Arial, sans-serif`;
  spacing(ctx, `${Math.round(size * 0.05)}px`);
  ctx.fillText('PRINT MART', cx + size * 0.03, baseline + size * 0.27);
  spacing(ctx, '0px');
}

function cmykRule(ctx, x, y, w, h) {
  CMYK.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(x + (i * w) / 4, y, w / 4, h); });
}

/** Splits "More Print, Less Waiting" into two display lines: "More Print," / "Less Waiting." */
function taglineLines(tagline) {
  const [first, ...rest] = tagline.split(',');
  const second = rest.join(',').trim();
  if (!second) return [tagline];
  return [`${first.trim()},`, /[.!?]$/.test(second) ? second : `${second}.`];
}

const BODY_FONT = '"Plus Jakarta Sans", Arial, sans-serif';

function cardArt(brand) {
  const W = 1024; const H = 585;
  const logo = { cx: 220, base: 330, size: 210 };
  const front = makeCanvas(W, H, (ctx) => {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = INK; ctx.fillRect(0, 0, 440, H);
    drawFeathers(ctx, 320, 345, 225, 15, Math.PI * 1.08, Math.PI * 1.42);
    drawLogo(ctx, logo.cx, logo.base, logo.size, '#f4f2ee');
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    spacing(ctx, '-1px');
    fitText(ctx, brand.name, 495, 168, 490, 700, 54, 'Sora, Arial, sans-serif');
    spacing(ctx, '3px');
    ctx.fillStyle = MUTED;
    fitText(ctx, brand.subtitle.toUpperCase(), 497, 206, 490, 700, 19, BODY_FONT);
    spacing(ctx, '0px');
    ctx.fillStyle = '#5c5856';
    const address = brand.addressLines.slice(0, 2).join(', ');
    [brand.phoneDisplay, brand.email, address].forEach((line, i) => fitText(ctx, line, 497, 318 + i * 42, 490, 500, 24, BODY_FONT));
    cmykRule(ctx, 497, 468, 440, 10);
  });
  const mask = makeCanvas(W, H, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    drawLogo(ctx, logo.cx, logo.base, logo.size, '#fff');
  });
  const back = makeCanvas(W, H, (ctx) => {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f4f2ee';
    ctx.textAlign = 'left';
    spacing(ctx, '-4px');
    taglineLines(brand.tagline).forEach((line, i) => fitText(ctx, line, 70, 230 + i * 130, 880, 800, 112, 'Sora, Arial, sans-serif'));
    spacing(ctx, '5px');
    ctx.fillStyle = MUTED;
    const city = brand.addressLines[1] ?? '';
    fitText(ctx, [brand.name, city].filter(Boolean).join(' · ').toUpperCase(), 74, 480, 880, 700, 22, BODY_FONT);
    spacing(ctx, '0px');
    cmykRule(ctx, 74, 506, 300, 8);
  });
  return { front, mask, back };
}

function boxArt(brand) {
  const W = 800; const H = 1040;
  const logo = { cx: 400, base: 500, size: 280 };
  const front = makeCanvas(W, H, (ctx) => {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    drawFeathers(ctx, 560, 560, 320, 22, Math.PI * 1.1, Math.PI * 1.45);
    drawLogo(ctx, logo.cx, logo.base, logo.size, '#f4f2ee');
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(90, 690); ctx.lineTo(W - 90, 690); ctx.stroke();
    ctx.fillStyle = '#f4f2ee';
    ctx.textAlign = 'center';
    spacing(ctx, '-2px');
    ctx.font = '700 64px Sora, Arial, sans-serif';
    ctx.fillText('Business Cards', W / 2, 790);
    spacing(ctx, '2px');
    ctx.fillStyle = MUTED;
    ctx.font = `600 25px ${BODY_FONT}`;
    ctx.fillText('500 CARDS · 90 × 55 MM', W / 2, 840);
    cmykRule(ctx, 0, 940, W, 10);
    ctx.fillStyle = PAPER; ctx.fillRect(0, 950, W, 90);
    ctx.fillStyle = INK;
    spacing(ctx, '6px');
    ctx.font = `700 24px ${BODY_FONT}`;
    ctx.fillText(brand.tagline.toUpperCase(), W / 2, 1004);
    spacing(ctx, '0px');
  });
  const mask = makeCanvas(W, H, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    drawLogo(ctx, logo.cx, logo.base, logo.size, '#fff');
  });
  const side = makeCanvas(400, H, (ctx) => {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 400, H);
    ctx.save();
    ctx.translate(200, H / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    spacing(ctx, '-4px');
    ctx.font = '800 112px Sora, Arial, sans-serif';
    ctx.fillText(brand.name, 0, 0);
    ctx.restore();
    spacing(ctx, '0px');
    CMYK.forEach((col, i) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(125 + i * 50, H - 70, 15, 0, Math.PI * 2); ctx.fill(); });
  });
  const back = makeCanvas(W, H, (ctx) => {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = INK;
    spacing(ctx, '-2px');
    fitText(ctx, brand.name, 70, 160, 660, 800, 76, 'Sora, Arial, sans-serif');
    spacing(ctx, '1px');
    ctx.fillStyle = '#5c5856';
    const [street, ...rest] = brand.addressLines;
    [brand.subtitle, street, rest.join(', '), brand.phoneDisplay]
      .filter(Boolean)
      .forEach((l, i) => fitText(ctx, l, 72, 240 + i * 44, 656, 500, 26, BODY_FONT));
    spacing(ctx, '0px');
    ctx.fillStyle = INK;
    const { bars, width } = barcodeBars('NS0526-0500-CB');
    const sx = 520 / width;
    bars.forEach(([x, w]) => ctx.fillRect(140 + x * sx, 780, w * sx, 150));
  });
  const flap = makeCanvas(W, 400, (ctx) => {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, 400);
    drawLogo(ctx, W / 2, 230, 140, '#f4f2ee');
    cmykRule(ctx, 0, 376, W, 24);
  });
  const inside = makeCanvas(W, 400, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 400);
    g.addColorStop(0, '#0a0909'); g.addColorStop(1, '#2d2828');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 400);
  });
  return { front, mask, side, back, flap, inside };
}

function blurred(canvas, px) {
  return makeCanvas(canvas.width, canvas.height, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.filter = `blur(${px}px)`;
    ctx.drawImage(canvas, 0, 0);
  });
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function faceGeometry(shape) {
  const geo = new THREE.ShapeGeometry(shape, 14);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + CARD_W / 2) / CARD_W, (pos.getY(i) + CARD_H / 2) / CARD_H);
  uv.needsUpdate = true;
  return geo;
}

function disposeMaterial(material, seen) {
  if (seen.has(material)) return;
  seen.add(material);
  for (const value of Object.values(material)) {
    if (value && value.isTexture && !seen.has(value)) {
      seen.add(value);
      value.dispose();
    }
  }
  material.dispose();
}

/* ---------------------------------------------------------------- scene */
/**
 * @param {{ canvas: HTMLCanvasElement, container: HTMLElement, reduced: boolean,
 *   state: { product: string, stock: string, finish: string, foil: string },
 *   brand: { name: string, subtitle: string, tagline: string, phoneDisplay: string, email: string, addressLines: string[] },
 *   onParams?: (p: { rough: number, coat: number, metal: number, relief: number }) => void }} options
 * @returns {{ setFinish(n: string): void, setStock(s: string): void, setFoil(n: string): void, setProduct(n: string): void, dispose(): void } | null}
 */
export function createFinishScene({ canvas, container, reduced, state, brand, onParams }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    console.warn('[finishes] WebGL unavailable, showing the reference photo instead:', err);
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  room.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) [].concat(obj.material).forEach((m) => m.dispose());
  });

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
  scene.add(keyLight);
  const rim = new THREE.DirectionalLight(0xfff6e0, 0.5);
  rim.position.set(4, 2, -3);
  scene.add(rim);
  const sweepLight = new THREE.PointLight(0xffffff, 0, 12, 2);
  scene.add(sweepLight);

  const aniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = aniso;
    return t;
  };

  const finishMats = [];
  const bumpMats = [];
  const mk = (opts, { finish = true } = {}) => {
    const m = new THREE.MeshPhysicalMaterial({
      roughness: 0.86, metalness: 0, clearcoat: 0.001, clearcoatRoughness: 0.5,
      sheen: 0.001, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff), ...opts,
    });
    if (finish) finishMats.push(m);
    return m;
  };
  const foilMat = (alpha, bump) => new THREE.MeshPhysicalMaterial({
    color: FOILS.gold.hex, metalness: 1, roughness: 0.18, alphaMap: alpha, bumpMap: bump, bumpScale: 1.5,
    transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: 1.5,
  });

  /* ---- card (rounded, extruded) ---- */
  const CA = cardArt(brand);
  const cardBump = tex(blurred(CA.mask, 3), false);
  const cardFront = mk({ map: tex(CA.front), bumpMap: cardBump, bumpScale: 0 });
  bumpMats.push(cardFront);
  const cardBack = mk({ map: tex(CA.back) });
  const cardEdge = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.9 });
  const hiddenCaps = new THREE.MeshBasicMaterial({ visible: false });
  const shape = roundedRect(CARD_W, CARD_H, 0.12);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 14 });
  bodyGeo.translate(0, 0, -0.5);
  const cardBody = new THREE.Mesh(bodyGeo, [hiddenCaps, cardEdge]);
  const cardFrontMesh = new THREE.Mesh(faceGeometry(shape), cardFront);
  const cardBackMesh = new THREE.Mesh(faceGeometry(shape).rotateY(Math.PI), cardBack);
  const cardFoilMat = foilMat(tex(CA.mask, false), cardBump);
  const cardFoil = new THREE.Mesh(faceGeometry(shape), cardFoilMat);
  const cardGroup = new THREE.Group();
  cardGroup.add(cardBody, cardFrontMesh, cardBackMesh, cardFoil);

  /* ---- box ---- */
  const BA = boxArt(brand);
  const boxBump = tex(blurred(BA.mask, 4), false);
  const boxFront = mk({ map: tex(BA.front), bumpMap: boxBump, bumpScale: 0 });
  bumpMats.push(boxFront);
  const boxSide = mk({ map: tex(BA.side) });
  const boxBackM = mk({ map: tex(BA.back) });
  const boxInside = mk({ map: tex(BA.inside), roughness: 0.95 }, { finish: false });
  const boxBottom = mk({ color: 0xeeeae1 }, { finish: false });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 2.6, 1), [boxSide, boxSide, boxInside, boxBottom, boxFront, boxBackM]);
  const flapTopM = mk({ map: tex(BA.flap) });
  const flapUnder = mk({ color: 0xefe9df, roughness: 0.95 }, { finish: false });
  const flapEdge = mk({ color: 0xf3efe7, roughness: 0.9 }, { finish: false });
  const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), [flapEdge, flapEdge, flapTopM, flapUnder, flapEdge, flapEdge]);
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 1.3, -0.5);
  flapMesh.position.set(0, 0.0225, 0.5);
  flapPivot.add(flapMesh);
  flapPivot.rotation.x = -0.55;
  const boxFoilMat = foilMat(tex(BA.mask, false), boxBump);
  const boxFoil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.6), boxFoilMat);
  boxFoil.position.z = 0.502;
  const boxGroup = new THREE.Group();
  boxGroup.add(body, flapPivot, boxFoil);
  const BOX_SCALE = 0.8;
  boxGroup.scale.setScalar(BOX_SCALE);

  /* ---- contact shadow ---- */
  const shadowTex = tex(makeCanvas(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(23,21,22,.42)'); g.addColorStop(0.55, 'rgba(23,21,22,.14)'); g.addColorStop(1, 'rgba(23,21,22,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  }));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  const SHADOW = { card: { y: -1.5, sx: 4.4, sz: 1.5 }, box: { y: -1.2, sx: 3, sz: 1.8 } };

  const pivot = new THREE.Group();
  pivot.add(cardGroup, boxGroup);
  scene.add(pivot, shadow);

  const showProduct = (name) => {
    cardGroup.visible = name === 'card';
    boxGroup.visible = name === 'box';
    const s = SHADOW[name];
    shadow.position.y = s.y;
    shadow.scale.set(s.sx, s.sz, 1);
  };
  showProduct(state.product);

  /* ---- material state (tweened) ---- */
  const mat = { ...FINISH_MATS[state.finish], thick: STOCKS[state.stock].card, flapT: STOCKS[state.stock].flap };
  const foilColor = new THREE.Color(FOILS[state.foil].hex);

  const applyMat = () => {
    for (const m of finishMats) {
      m.roughness = mat.roughness;
      m.clearcoat = Math.max(0.001, mat.clearcoat);
      m.clearcoatRoughness = mat.clearcoatRoughness;
      m.sheen = Math.max(0.001, mat.sheen);
      m.sheenRoughness = mat.sheenRoughness;
      m.color.setScalar(mat.tint);
    }
    for (const m of bumpMats) m.bumpScale = mat.bump * 7;
    cardFoilMat.opacity = boxFoilMat.opacity = mat.foil;
    cardFoilMat.color.copy(foilColor);
    boxFoilMat.color.copy(foilColor);
    cardFoil.visible = boxFoil.visible = mat.foil > 0.002;
    cardBody.scale.z = mat.thick;
    cardFrontMesh.position.z = mat.thick / 2;
    cardBackMesh.position.z = -mat.thick / 2;
    cardFoil.position.z = mat.thick / 2 + 0.002;
    flapMesh.scale.y = mat.flapT;
    flapMesh.position.y = mat.flapT / 2;
  };
  applyMat();

  /* ---- listeners/observers registered here are released by dispose() ---- */
  const listeners = new AbortController();
  const on = (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal: listeners.signal });

  /* ---- interaction: drag with spring-back (concept 01) ---- */
  const spin = { x: 0, y: 0 };
  const drag = { x: 0, y: 0, vx: 0, vy: 0, active: false, lastX: 0, lastY: 0 };

  on(canvas, 'pointerdown', (e) => {
    drag.active = true;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.vx = 0;
    drag.vy = 0;
    canvas.setPointerCapture(e.pointerId);
    container.classList.add('is-dragging');
    ensureRunning();
  });
  on(canvas, 'pointermove', (e) => {
    if (!drag.active) return;
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.vy = dx * 0.009;
    drag.vx = dy * 0.006;
    drag.y += drag.vy;
    drag.x = THREE.MathUtils.clamp(drag.x + drag.vx, -0.9, 0.9);
  });
  const endDrag = () => {
    drag.active = false;
    container.classList.remove('is-dragging');
  };
  on(canvas, 'pointerup', endDrag);
  on(canvas, 'pointercancel', endDrag);
  on(canvas, 'lostpointercapture', endDrag);

  on(canvas, 'keydown', (e) => {
    const step = { ArrowLeft: [0, -0.14], ArrowRight: [0, 0.14], ArrowUp: [-0.09, 0], ArrowDown: [0.09, 0] }[e.key];
    if (!step) return;
    e.preventDefault();
    drag.vx += step[0];
    drag.vy += step[1];
    ensureRunning();
  });

  const spinCard = (turns = 1) => {
    if (reduced) return;
    gsap.killTweensOf(spin);
    gsap.timeline()
      .to(spin, { y: Math.round(spin.y / (Math.PI * 2)) * Math.PI * 2 + Math.PI * 2 * turns, duration: 1.25, ease: 'power3.inOut' }, 0)
      .to(spin, { x: -0.36, duration: 0.55, ease: 'power2.out' }, 0)
      .to(spin, { x: 0, duration: 0.8, ease: 'back.out(2)' }, 0.55);
  };

  const tweenMat = (target, duration = 0.9) => {
    gsap.to(mat, { ...target, duration: reduced ? 0 : duration, ease: 'power2.inOut', overwrite: 'auto', onUpdate: applyMat });
  };

  /* ---- frame loop: only runs while the stage is on screen ---- */
  let time = 0;
  let last = 0;
  let rafId = 0;
  let running = false;
  let visible = false;
  let disposed = false;
  const lastRead = {};

  function applyFrame(t) {
    const a = t * 0.55;
    keyLight.intensity = mat.key;
    keyLight.position.set(Math.cos(a) * 4, Math.sin(a) * 2.6 + 1.2, 3.2);
    sweepLight.intensity = mat.sweep * 14;
    sweepLight.position.set(Math.sin(t * 0.8) * 3.2, 1.1 + Math.cos(t * 0.5) * 0.5, 2.3);

    if (!drag.active) {
      drag.y += drag.vy;
      drag.x += drag.vx;
      drag.vy *= 0.92;
      drag.vx *= 0.88;
      const restY = Math.round(drag.y / (Math.PI * 2)) * Math.PI * 2;
      drag.y += (restY - drag.y) * 0.035;
      drag.x += (0 - drag.x) * 0.06;
    }
    const idleX = reduced ? 0 : Math.sin(t * 0.6) * 0.06;
    const idleY = reduced ? 0 : Math.sin(t * 0.4) * 0.16;
    pivot.rotation.x = BASE_ROT.x + idleX + drag.x + spin.x;
    pivot.rotation.y = BASE_ROT.y + idleY + drag.y + spin.y;
    pivot.position.y = reduced ? 0.08 : 0.08 + Math.sin(t * 0.9) * 0.05;

    if (onParams) {
      const read = { rough: mat.roughness, coat: mat.clearcoat, metal: mat.foil, relief: mat.bump };
      const key = Object.values(read).map((v) => v.toFixed(2)).join('|');
      if (lastRead.key !== key) { lastRead.key = key; onParams(read); }
    }
  }

  function renderOnce() {
    if (disposed) return;
    applyFrame(time);
    renderer.render(scene, camera);
  }

  const isSettled = () => !drag.active && Math.abs(drag.vx) + Math.abs(drag.vy) < 1e-4
    && Math.abs(drag.x) < 1e-3 && !gsap.isTweening(spin) && !gsap.isTweening(mat);

  function tick(now) {
    if (disposed) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (!reduced) time += dt;
    renderOnce();
    if (reduced && isSettled()) { running = false; return; }
    rafId = requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (disposed || running || !visible || document.hidden) return;
    running = true;
    last = 0;
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfX = 2.25;
    const halfY = 1.75;
    const dist = Math.max(halfY / tanHalf, halfX / (tanHalf * camera.aspect)) * 1.04;
    camera.position.set(0, 0.55, dist);
    camera.lookAt(0, -0.05, 0);
    camera.updateProjectionMatrix();
    renderOnce();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) ensureRunning(); else stop();
  }, { threshold: 0.01 });
  visibilityObserver.observe(container);

  on(document, 'visibilitychange', () => {
    if (document.hidden) stop(); else ensureRunning();
  });

  renderer.compile(scene, camera);

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    listeners.abort();
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    gsap.killTweensOf([spin, mat, foilColor, cardGroup.scale, boxGroup.scale, shadow.position, shadow.scale]);
    container.classList.remove('is-dragging');

    const seen = new Set();
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) [].concat(obj.material).forEach((m) => disposeMaterial(m, seen));
    });
    if (scene.environment) scene.environment.dispose();
    scene.environment = null;
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return {
    setFinish(name) {
      tweenMat(FINISH_MATS[name]);
      spinCard(1);
      ensureRunning();
    },
    setStock(stock) {
      tweenMat({ thick: STOCKS[stock].card, flapT: STOCKS[stock].flap }, 0.6);
      if (!reduced) {
        gsap.killTweensOf(spin);
        gsap.timeline().to(spin, { x: 0.5, duration: 0.45, ease: 'power2.out' }).to(spin, { x: 0, duration: 0.7, ease: 'back.out(2)' });
      }
      ensureRunning();
    },
    setFoil(name) {
      const c = new THREE.Color(FOILS[name].hex);
      gsap.to(foilColor, { r: c.r, g: c.g, b: c.b, duration: reduced ? 0 : 0.6, ease: 'power2.inOut', onUpdate: applyMat });
      if (!reduced) drag.vy += 0.12;
      ensureRunning();
    },
    setProduct(name) {
      const show = name === 'card' ? cardGroup : boxGroup;
      const hide = name === 'card' ? boxGroup : cardGroup;
      const restScale = name === 'card' ? 1 : BOX_SCALE;
      const s = SHADOW[name];
      gsap.killTweensOf([cardGroup.scale, boxGroup.scale, shadow.position, shadow.scale]);
      if (reduced) {
        showProduct(name);
        show.scale.setScalar(restScale);
        ensureRunning();
        return;
      }
      const hideRest = name === 'card' ? BOX_SCALE : 1;
      gsap.to(hide.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.35, ease: 'back.in(1.6)', onComplete: () => { hide.visible = false; hide.scale.setScalar(hideRest); } });
      show.visible = true;
      show.scale.setScalar(0.001);
      gsap.to(show.scale, { x: restScale, y: restScale, z: restScale, duration: 0.75, delay: 0.3, ease: 'back.out(1.5)' });
      gsap.to(shadow.position, { y: s.y, duration: 0.6, delay: 0.3, ease: 'power2.out' });
      gsap.to(shadow.scale, { x: s.sx, y: s.sz, duration: 0.6, delay: 0.3, ease: 'power2.out' });
      spinCard(1);
      ensureRunning();
    },
    dispose,
  };
}
