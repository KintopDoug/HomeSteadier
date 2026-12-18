#!/usr/bin/env node
/**
 * Prototype (garden-canvas-restyle): generates the top-down crop sprites in src/assets/crops/.
 *
 *   node tools/crop-sprites/generate.mjs            # writes every sprite
 *   node tools/crop-sprites/generate.mjs --sheet    # also writes tools/crop-sprites/sheet.html, a contact sheet
 *
 * Style: soft illustrated top-down plants lit from the upper left. Each sprite is drawn in a 100 x 100 box centred on 0
 * (viewBox -50 -50 100 100) and fills a circle of radius ~48, so `scale(diameter / 100)` draws it to the crop's spacing.
 * There is no cast shadow in the sprite: the canvas draws one shadow per plant underneath, unrotated, so the sprites can be
 * rotated for variety without the light direction turning with them.
 *
 * Every gradient id is prefixed with the sprite name: all sprites are inlined into one <svg>, so ids must be unique.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "..", "..", "src", "assets", "crops");

// ---------- small helpers ----------
const n = (v) => +v.toFixed(2);
const rad = (d) => (d * Math.PI) / 180;
/** Point at radius r and compass angle deg (0 = up, clockwise). */
const polar = (r, deg) => [n(r * Math.sin(rad(deg))), n(-r * Math.cos(rad(deg)))];
const mulberry = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pts = (list) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
const closedPath = (list) => `M${pts(list).replace(/ /g, " L")}Z`;

// ---------- palettes: [highlight, base, shade] ----------
const C = {
  leaf: ["#a8dc68", "#5d9f36", "#2c6420"],
  darkLeaf: ["#8cc760", "#3f7f30", "#1d4b19"],
  brightLeaf: ["#c9ee7c", "#79bb3c", "#3c7a22"],
  blueGreen: ["#c2dcc4", "#6f9e88", "#365e50"],
  kale: ["#9cc4a6", "#4b7f69", "#1f4a3d"],
  lettuce: ["#f0fbb4", "#aedb5e", "#5d9b2c"],
  sage: ["#d4e0c4", "#93ab86", "#566f50"],
  allium: ["#c6e3a4", "#6ea85a", "#3b6c34"],
  red: ["#ff9a80", "#e0392b", "#8a1811"],
  orange: ["#ffc27a", "#f07f1d", "#9a4407"],
  yellow: ["#fff3a0", "#f4c52b", "#a8790b"],
  purple: ["#b58ad6", "#5c2d82", "#2a0f40"],
  pumpkin: ["#ffc27a", "#e67b1c", "#8f3f08"],
  cuke: ["#b8db7a", "#3f7f2c", "#1a4216"],
  squashYellow: ["#fff6b0", "#f0c53a", "#a07a12"],
  beetRed: ["#e46c96", "#9c1f4f", "#4f0b26"],
  soilCrown: ["#f2b277", "#d9762a", "#8a4210"],
  bulb: ["#fff7e2", "#efdcae", "#b49a63"],
  garlicBulb: ["#ffffff", "#ece6f2", "#b9a9c4"],
  flowerWhite: ["#ffffff", "#f2f2ea", "#c9c9b8"],
  flowerYellow: ["#fff8b8", "#f7d63a", "#b8900f"],
  sunDisk: ["#a1702f", "#5e3a14", "#2c1806"],
};

class Sprite {
  constructor(name, seed = name.length * 97) {
    this.name = name;
    this.rand = mulberry(seed);
    this.defs = [];
    this.body = [];
    this.grads = new Set();
  }
  r(a, b) {
    return a + (b - a) * this.rand();
  }
  /** Radial gradient (lit from upper left) for a palette; returns its url(). */
  g(key, { cx = 0.35, cy = 0.3, rr = 0.85 } = {}) {
    const id = `${this.name}-${key}-${Math.round(cx * 100)}-${Math.round(cy * 100)}`;
    if (!this.grads.has(id)) {
      const [a, b, c] = C[key];
      this.grads.add(id);
      this.defs.push(
        `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${rr}"><stop offset="0" stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`,
      );
    }
    return `url(#${id})`;
  }
  /** Linear gradient along a leaf, light at the tip side; returns its url(). */
  lg(key) {
    const id = `${this.name}-${key}-lin`;
    if (!this.grads.has(id)) {
      const [a, b, c] = C[key];
      this.grads.add(id);
      this.defs.push(
        `<linearGradient id="${id}" x1="0" y1="1" x2="0.4" y2="0"><stop offset="0" stop-color="${c}"/><stop offset="0.5" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>`,
      );
    }
    return `url(#${id})`;
  }
  add(s) {
    this.body.push(s);
  }
  svg() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100">\n<defs>${this.defs.join("")}</defs>\n<g stroke-linejoin="round" stroke-linecap="round">${this.body.join("")}</g>\n</svg>\n`;
  }
}

// ---------- shape primitives (all return path data or elements) ----------

/** A pointed leaf from (0,0) up to (0,-len). `bulge` moves the widest point (0..1 from base). */
const leafPath = (len, w, bulge = 0.4) =>
  `M0,0 C${n(w * 1.1)},${n(-len * bulge * 0.6)} ${n(w)},${n(-len * (bulge + 0.35))} 0,${n(-len)} C${n(-w)},${n(-len * (bulge + 0.35))} ${n(-w * 1.1)},${n(-len * bulge * 0.6)} 0,0Z`;

/** A leaf with a toothed edge. */
const serratedLeaf = (len, w, teeth = 7, depth = 0.18) => {
  const right = [];
  const steps = teeth * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const half = w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.8);
    const tooth = i % 2 === 0 ? 1 : 1 - depth;
    right.push([half * tooth, -len * t]);
  }
  const left = right.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
  return closedPath([[0, 0], ...right, ...left]);
};

/** A wavy closed outline around 0: radius R with `k` ruffles of relative size `a`. */
const ruffle = (R, k, a, phase = 0, squash = 1) => {
  const list = [];
  for (let i = 0; i < 144; i++) {
    const th = (i / 144) * Math.PI * 2;
    const r = R * (1 + a * Math.sin(k * th + phase) + a * 0.4 * Math.sin(k * 2.3 * th + phase * 2));
    list.push([r * Math.cos(th), r * Math.sin(th) * squash]);
  }
  return closedPath(list);
};

/** A palmate (squash-like) leaf with 5 lobes, base at 0, pointing up. */
const lobedLeaf = (R) => {
  // Outline around the leaf's centre (0, -R); th = 0 points away from the stem, which sits in the notch at (0, 0).
  const list = [];
  for (let i = 0; i <= 120; i++) {
    const th = -Math.PI * 0.9 + (i / 120) * Math.PI * 1.8;
    const r = R * (0.72 + 0.28 * Math.pow(Math.abs(Math.cos(2.5 * th)), 0.6));
    list.push([r * Math.sin(th), -R - r * Math.cos(th)]);
  }
  return closedPath([[0, -R * 0.15], ...list]);
};

const veins = (len, count, colour, opacity = 0.45) => {
  let d = `M0,${n(-len * 0.05)} L0,${n(-len * 0.92)}`;
  for (let i = 1; i <= count; i++) {
    const y = -len * (i / (count + 1)) * 0.9;
    const dx = len * 0.22 * (1 - i / (count + 2));
    d += ` M0,${n(y)} L${n(dx)},${n(y - len * 0.12)} M0,${n(y)} L${n(-dx)},${n(y - len * 0.12)}`;
  }
  return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="1.1" opacity="${opacity}"/>`;
};

const leafEl = (s, { len, w, angle, key, offset = 0, serrated = false, teeth = 7, vein = true, bulge }) => {
  const d = serrated ? serratedLeaf(len, w, teeth) : leafPath(len, w, bulge);
  const shade = C[key][2];
  return `<g transform="rotate(${n(angle)}) translate(0 ${n(-offset)})"><path d="${d}" fill="${s.lg(key)}" stroke="${shade}" stroke-width="1"/>${vein ? veins(len, Math.max(2, Math.round(len / 9)), shade) : ""}</g>`;
};

/** A ring of leaves around the centre. */
const rosette = (s, { count, len, w, key, start = 0, jitter = 10, offset = 0, ...rest }) => {
  for (let i = 0; i < count; i++) {
    const angle = start + (360 / count) * i + s.r(-jitter, jitter);
    s.add(leafEl(s, { len: len * s.r(0.88, 1.06), w: w * s.r(0.9, 1.1), angle, key, offset, ...rest }));
  }
};

/** A glossy round fruit or ball with a highlight. */
const fruit = (s, x, y, r, key, { highlight = 0.55, stroke = true } = {}) =>
  s.add(
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${s.g(key)}"${stroke ? ` stroke="${C[key][2]}" stroke-width="0.8"` : ""}/>` +
      `<ellipse cx="${n(x - r * 0.35)}" cy="${n(y - r * 0.38)}" rx="${n(r * 0.32)}" ry="${n(r * 0.2)}" transform="rotate(-35 ${n(x - r * 0.35)} ${n(y - r * 0.38)})" fill="#fff" opacity="${highlight}"/>`,
  );

/** An elongated fruit (pepper, cucumber, pod) centred at x,y, pointing along angle. */
const longFruit = (s, x, y, len, w, angle, key, { stripes = false } = {}) => {
  const [a, , c] = C[key];
  s.add(
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})"><ellipse rx="${n(w)}" ry="${n(len / 2)}" fill="${s.g(key, { cx: 0.3, cy: 0.35 })}" stroke="${c}" stroke-width="0.8"/>` +
      (stripes
        ? `<path d="M${n(-w * 0.4)},${n(-len * 0.38)} L${n(-w * 0.4)},${n(len * 0.38)} M${n(w * 0.25)},${n(-len * 0.4)} L${n(w * 0.25)},${n(len * 0.4)}" stroke="${a}" stroke-width="1.2" opacity="0.5"/>`
        : "") +
      `<ellipse cx="${n(-w * 0.4)}" cy="${n(-len * 0.12)}" rx="${n(w * 0.22)}" ry="${n(len * 0.25)}" fill="#fff" opacity="0.4"/></g>`,
  );
};

/** A five-petal flower. */
const flower = (s, x, y, r, key, centre = "#f3c623") => {
  let petals = "";
  for (let i = 0; i < 5; i++) {
    const [px, py] = polar(r * 0.55, i * 72);
    petals += `<circle cx="${n(x + px)}" cy="${n(y + py)}" r="${n(r * 0.5)}" fill="${s.g(key)}" stroke="${C[key][2]}" stroke-width="0.5"/>`;
  }
  s.add(`${petals}<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.32)}" fill="${centre}"/>`);
};

/** Thin radiating strap leaves (alliums, corn). */
const straps = (s, { count, len, w, key, start = 0, curl = 0.25 }) => {
  for (let i = 0; i < count; i++) {
    const angle = start + (360 / count) * i + s.r(-12, 12);
    const L = len * s.r(0.8, 1.05);
    const bend = L * curl * (s.rand() > 0.5 ? 1 : -1);
    const d = `M${n(-w)},0 Q${n(bend - w)},${n(-L * 0.55)} ${n(bend * 0.6)},${n(-L)} Q${n(bend + w)},${n(-L * 0.55)} ${n(w)},0Z`;
    s.add(`<g transform="rotate(${n(angle)})"><path d="${d}" fill="${s.lg(key)}" stroke="${C[key][2]}" stroke-width="0.8"/></g>`);
  }
};

/** Feathery, finely divided fronds (carrot, dill, parsley). */
const fronds = (s, { count, len, key, start = 0, leaflet = 3.2 }) => {
  const [, base, shade] = C[key];
  for (let i = 0; i < count; i++) {
    const angle = start + (360 / count) * i + s.r(-10, 10);
    const L = len * s.r(0.85, 1.05);
    let g = `<path d="M0,0 L0,${n(-L)}" stroke="${shade}" stroke-width="1.3" fill="none"/>`;
    for (let t = 0.25; t <= 1.001; t += 0.12) {
      const y = -L * t;
      const sz = leaflet * (1.2 - t * 0.6);
      for (const side of [-1, 1]) {
        const x = side * sz * 1.4;
        g += `<ellipse cx="${n(x)}" cy="${n(y + sz * 0.3)}" rx="${n(sz)}" ry="${n(sz * 0.55)}" transform="rotate(${side * 35} ${n(x)} ${n(y)})" fill="${s.lg(key)}"/>`;
      }
      g += `<circle cx="0" cy="${n(y)}" r="${n(sz * 0.8)}" fill="${base}"/>`;
    }
    s.add(`<g transform="rotate(${n(angle)})">${g}</g>`);
  }
};

/** Three leaflets on one stalk (beans, strawberry). */
const trifoliate = (s, { angle, offset, len, w, key, serrated = false }) => {
  let g = "";
  for (const a of [-50, 0, 50]) {
    const d = serrated ? serratedLeaf(len, w, 6, 0.2) : leafPath(len, w, 0.45);
    g += `<g transform="rotate(${a})"><path d="${d}" fill="${s.lg(key)}" stroke="${C[key][2]}" stroke-width="0.9"/>${veins(len, 3, C[key][2], 0.35)}</g>`;
  }
  s.add(`<g transform="rotate(${n(angle)}) translate(0 ${n(-offset)})">${g}</g>`);
};

// ---------- the crops ----------
const sprites = {};
const def = (name, draw, seed) => {
  const s = new Sprite(name, seed);
  draw(s);
  sprites[name] = s.svg();
};

def("tomato", (s) => {
  rosette(s, { count: 9, len: 44, w: 12, key: "darkLeaf", serrated: true, teeth: 6, jitter: 14 });
  rosette(s, { count: 5, len: 28, w: 9, key: "leaf", serrated: true, start: 30, teeth: 5 });
  for (const [x, y, r] of [[-15, -9, 9], [11, -16, 8], [17, 9, 9.5], [-6, 17, 8.5], [1, -1, 7.5]]) {
    fruit(s, x, y, r, "red");
    s.add(`<path d="M${x},${y - r * 0.15} l2,-3 M${x},${y - r * 0.15} l-2.5,-2 M${x},${y - r * 0.15} l3,0" stroke="#2f6b22" stroke-width="1.4"/>`);
  }
});

def("pepper", (s) => {
  rosette(s, { count: 8, len: 40, w: 11, key: "darkLeaf", jitter: 12 });
  rosette(s, { count: 5, len: 26, w: 9, key: "leaf", start: 36 });
  longFruit(s, -12, 6, 22, 7, -25, "red");
  longFruit(s, 12, -6, 20, 6.5, 30, "orange");
  longFruit(s, 6, 16, 18, 6, 75, "cuke");
});

def("eggplant", (s) => {
  rosette(s, { count: 7, len: 44, w: 15, key: "sage", jitter: 10 });
  longFruit(s, -10, 8, 26, 9, -20, "purple");
  longFruit(s, 13, -4, 24, 8.5, 25, "purple");
  s.add(`<circle cx="0" cy="0" r="5" fill="#556b3a"/>`);
});

def("solanaceae", (s) => {
  rosette(s, { count: 8, len: 42, w: 13, key: "darkLeaf", jitter: 12 });
  rosette(s, { count: 4, len: 24, w: 9, key: "leaf", start: 45 });
  for (const [x, y] of [[-12, -10], [14, 4], [-4, 16]]) flower(s, x, y, 7, "flowerWhite", "#f3c623");
});

def("potato", (s) => {
  for (let i = 0; i < 7; i++) {
    const a = i * (360 / 7) + s.r(-10, 10);
    let g = "";
    for (const [dx, dy, l] of [[0, -34, 16], [9, -24, 13], [-9, -24, 13], [9, -12, 12], [-9, -12, 12]]) {
      g += `<g transform="translate(${dx} ${dy + l * 0.5}) rotate(${dx > 0 ? 40 : dx < 0 ? -40 : 0})"><path d="${leafPath(l, 7)}" fill="${s.lg("leaf")}" stroke="${C.leaf[2]}" stroke-width="0.8"/></g>`;
    }
    s.add(`<g transform="rotate(${n(a)})">${g}</g>`);
  }
  for (const [x, y] of [[-6, -6], [8, 3], [-2, 10]]) flower(s, x, y, 5.5, "purple", "#f5d23a");
});

def("lettuce", (s) => {
  s.add(`<path d="${ruffle(46, 11, 0.07)}" fill="${s.g("lettuce", { cx: 0.4, cy: 0.35, rr: 0.7 })}" stroke="${C.lettuce[2]}" stroke-width="1.2"/>`);
  s.add(`<path d="${ruffle(34, 9, 0.09, 1.2)}" fill="${s.g("lettuce", { cx: 0.42, cy: 0.38, rr: 0.65 })}" stroke="${C.lettuce[2]}" stroke-width="1"/>`);
  s.add(`<path d="${ruffle(22, 7, 0.1, 2.1)}" fill="${s.g("lettuce", { cx: 0.45, cy: 0.42, rr: 0.6 })}" stroke="${C.lettuce[2]}" stroke-width="1"/>`);
  for (let i = 0; i < 9; i++) {
    const [x, y] = polar(30, i * 40 + 10);
    s.add(`<path d="M0,0 L${x},${y}" stroke="#eaf7c8" stroke-width="1.3" opacity="0.55"/>`);
  }
  s.add(`<circle r="9" fill="${s.g("lettuce", { cx: 0.5, cy: 0.5, rr: 0.6 })}"/>`);
});

def("cabbage", (s) => {
  rosette(s, { count: 7, len: 46, w: 22, key: "blueGreen", jitter: 8, bulge: 0.55 });
  rosette(s, { count: 5, len: 34, w: 18, key: "blueGreen", start: 25, bulge: 0.55 });
  s.add(`<circle r="21" fill="${s.g("lettuce", { cx: 0.4, cy: 0.35 })}" stroke="#8fae5a" stroke-width="1.2"/>`);
  s.add(`<path d="M-14,-4 Q0,-16 14,-4 M-12,6 Q0,-4 12,6 M-8,13 Q0,7 8,13" fill="none" stroke="#86a64e" stroke-width="1.3" opacity="0.7"/>`);
});

def("kale", (s) => {
  for (let i = 0; i < 8; i++) {
    const a = i * 45 + s.r(-10, 10);
    s.add(`<g transform="rotate(${n(a)}) translate(0 -24)"><path d="${ruffle(17, 13, 0.16, i, 1.4)}" fill="${s.g("kale", { cx: 0.4, cy: 0.3 })}" stroke="${C.kale[2]}" stroke-width="1"/><path d="M0,22 L0,-20" stroke="#c8dcc8" stroke-width="2" opacity="0.6"/></g>`);
  }
  s.add(`<circle r="8" fill="${s.g("kale")}"/>`);
});

def("broccoli", (s) => {
  rosette(s, { count: 7, len: 46, w: 17, key: "blueGreen", jitter: 8 });
  for (let i = 0; i < 26; i++) {
    const r = Math.sqrt(i / 26) * 17;
    const [x, y] = polar(r, i * 137.5);
    fruit(s, x, y, 5.2 - r * 0.08, "darkLeaf", { highlight: 0.25, stroke: false });
  }
});

def("brassicaceae", (s) => {
  rosette(s, { count: 7, len: 45, w: 18, key: "blueGreen", jitter: 10, bulge: 0.5 });
  rosette(s, { count: 4, len: 28, w: 13, key: "kale", start: 45, bulge: 0.5 });
  s.add(`<circle r="6" fill="${C.blueGreen[1]}"/>`);
});

def("radish", (s) => {
  rosette(s, { count: 6, len: 40, w: 13, key: "leaf", jitter: 14, bulge: 0.6 });
  fruit(s, 0, 0, 12, "beetRed");
  s.add(`<circle r="4" fill="#fff" opacity="0.35"/>`);
});

def("beet", (s) => {
  for (let i = 0; i < 6; i++) {
    const a = i * 60 + s.r(-12, 12);
    s.add(
      `<g transform="rotate(${n(a)})"><path d="${leafPath(44, 15, 0.55)}" fill="${s.lg("darkLeaf")}" stroke="${C.darkLeaf[2]}" stroke-width="1"/>` +
        `<path d="M0,0 L0,-40 M0,-14 L8,-22 M0,-14 L-8,-22 M0,-26 L6,-33 M0,-26 L-6,-33" stroke="#b3245a" stroke-width="1.8" fill="none"/></g>`,
    );
  }
  fruit(s, 0, 0, 10, "beetRed");
});

def("amaranthaceae", (s) => {
  for (let i = 0; i < 7; i++) {
    const a = i * (360 / 7) + s.r(-10, 10);
    s.add(
      `<g transform="rotate(${n(a)})"><path d="${ruffle(15, 10, 0.06, i, 1.5)}" transform="translate(0 -26)" fill="${s.g("darkLeaf", { cx: 0.4, cy: 0.3 })}" stroke="${C.darkLeaf[2]}" stroke-width="1"/>` +
        `<path d="M0,-4 L0,-46" stroke="${["#e8c02a", "#d9375b", "#f2f0e0"][i % 3]}" stroke-width="3"/></g>`,
    );
  }
  s.add(`<circle r="6" fill="#6b8f3a"/>`);
});

def("carrot", (s) => {
  fronds(s, { count: 8, len: 44, key: "brightLeaf", leaflet: 3.4 });
  fruit(s, 0, 0, 9, "soilCrown", { highlight: 0.35 });
});

def("apiaceae", (s) => {
  fronds(s, { count: 10, len: 45, key: "leaf", leaflet: 3.8, start: 15 });
  s.add(`<circle r="6" fill="${C.leaf[1]}"/>`);
});

def("onion", (s) => {
  straps(s, { count: 12, len: 46, w: 3.6, key: "allium", curl: 0.18 });
  fruit(s, 0, 0, 11, "bulb", { highlight: 0.5 });
  s.add(`<circle r="4.5" fill="${C.allium[1]}"/>`);
});

def("garlic", (s) => {
  straps(s, { count: 10, len: 44, w: 4.8, key: "blueGreen", curl: 0.32 });
  fruit(s, 0, 0, 10, "garlicBulb", { highlight: 0.6 });
  s.add(`<path d="M0,-9 L0,9 M-7,-6 Q-3,0 -7,6 M7,-6 Q3,0 7,6" stroke="#c7b6d3" stroke-width="1" fill="none"/>`);
});

def("amaryllidaceae", (s) => {
  for (let k = 0; k < 3; k++) {
    const [x, y] = polar(14, k * 120 + 20);
    s.add(`<g transform="translate(${x} ${y})">`);
    straps(s, { count: 10, len: 32, w: 2.4, key: "allium", start: k * 13, curl: 0.12 });
    s.add(`<circle r="3" fill="${C.allium[1]}"/></g>`);
  }
});

def("bean", (s) => {
  for (let i = 0; i < 6; i++) trifoliate(s, { angle: i * 60 + s.r(-10, 10), offset: 8, len: 26, w: 12, key: "leaf" });
  longFruit(s, -10, 4, 22, 3.4, -20, "cuke");
  longFruit(s, 9, -8, 20, 3.2, 35, "cuke");
  longFruit(s, 4, 12, 18, 3, 80, "cuke");
  s.add(`<circle r="5" fill="${C.leaf[1]}"/>`);
});

def("pea", (s) => {
  for (let i = 0; i < 8; i++) {
    const a = i * 45 + s.r(-8, 8);
    s.add(
      `<g transform="rotate(${n(a)})"><path d="M0,0 L0,-40" stroke="${C.brightLeaf[2]}" stroke-width="1.4"/>` +
        `<ellipse cx="6" cy="-18" rx="6" ry="4.5" fill="${s.g("brightLeaf")}"/><ellipse cx="-6" cy="-24" rx="6" ry="4.5" fill="${s.g("brightLeaf")}"/>` +
        `<ellipse cx="5" cy="-32" rx="5" ry="4" fill="${s.g("brightLeaf")}"/>` +
        `<path d="M0,-40 q6,-4 3,-8 q-3,-3 -1,-6" fill="none" stroke="${C.brightLeaf[2]}" stroke-width="1"/></g>`,
    );
  }
  for (const [x, y] of [[-10, -8], [11, 6]]) flower(s, x, y, 5, "flowerWhite", "#f6f2c8");
  longFruit(s, 2, 14, 18, 4, 70, "brightLeaf");
});

def("fabaceae", (s) => {
  for (let i = 0; i < 6; i++) trifoliate(s, { angle: i * 60 + s.r(-10, 10), offset: 8, len: 26, w: 12, key: "darkLeaf" });
  for (const [x, y] of [[-8, -6], [9, 7]]) flower(s, x, y, 5, "purple", "#f4e6ff");
});

const vineLeaves = (s, count, R, key, mottled = false) => {
  for (let i = 0; i < count; i++) {
    const a = i * (360 / count) + s.r(-14, 14);
    const r = R * s.r(0.9, 1.08);
    s.add(
      `<g transform="rotate(${n(a)}) translate(0 -4)"><path d="${lobedLeaf(r)}" fill="${s.g(key, { cx: 0.45, cy: 0.25 })}" stroke="${C[key][2]}" stroke-width="1"/>` +
        `<path d="M0,0 L0,${n(-r * 1.7)} M0,${n(-r * 0.5)} L${n(r * 0.7)},${n(-r * 1.25)} M0,${n(-r * 0.5)} L${n(-r * 0.7)},${n(-r * 1.25)}" stroke="${C[key][2]}" stroke-width="1" opacity="0.5" fill="none"/>` +
        (mottled ? `<g fill="#e5efd8" opacity="0.45"><circle cx="${n(r * 0.3)}" cy="${n(-r * 1.1)}" r="${n(r * 0.12)}"/><circle cx="${n(-r * 0.32)}" cy="${n(-r * 1.2)}" r="${n(r * 0.1)}"/><circle cx="0" cy="${n(-r * 1.5)}" r="${n(r * 0.09)}"/></g>` : "") +
        `</g>`,
    );
  }
};

def("cucumber", (s) => {
  vineLeaves(s, 5, 19, "leaf");
  longFruit(s, -9, 10, 28, 6, -35, "cuke", { stripes: true });
  flower(s, 12, -6, 7, "flowerYellow", "#d99a12");
});

def("squash", (s) => {
  vineLeaves(s, 5, 19.5, "darkLeaf", true);
  longFruit(s, 6, 8, 26, 8, 40, "squashYellow");
  flower(s, -12, -8, 8, "flowerYellow", "#e08a12");
});

def("pumpkin", (s) => {
  vineLeaves(s, 5, 19, "darkLeaf", true);
  s.add(`<g transform="translate(4 6)">`);
  for (const dx of [-8, 8, -3, 3, 0]) s.add(`<ellipse cx="${dx}" cy="0" rx="${dx === 0 ? 7 : 9}" ry="14" fill="${s.g("pumpkin", { cx: 0.4, cy: 0.3 })}" stroke="${C.pumpkin[2]}" stroke-width="0.8"/>`);
  s.add(`<rect x="-1.8" y="-17" width="3.6" height="6" rx="1.5" fill="#6b5a2e"/></g>`);
});

def("cucurbitaceae", (s) => {
  vineLeaves(s, 5, 19, "leaf", true);
  flower(s, 0, 0, 9, "flowerYellow", "#e08a12");
});

def("corn", (s) => {
  straps(s, { count: 10, len: 48, w: 5.5, key: "leaf", curl: 0.35 });
  s.add(`<circle r="7" fill="${s.g("leaf")}"/>`);
  for (let i = 0; i < 7; i++) {
    const [x, y] = polar(10, i * 51);
    s.add(`<path d="M0,0 L${x},${y}" stroke="#d8b65a" stroke-width="1.8"/>`);
  }
  s.add(`<circle r="3" fill="#e6c46a"/>`);
});

def("basil", (s) => {
  for (let ring = 0; ring < 3; ring++) {
    const count = 4;
    for (let i = 0; i < count; i++) {
      const a = i * 90 + ring * 30 + s.r(-6, 6);
      const len = 40 - ring * 9;
      s.add(
        `<g transform="rotate(${n(a)}) translate(0 -4)"><path d="${leafPath(len, len * 0.42, 0.5)}" fill="${s.g("brightLeaf", { cx: 0.4, cy: 0.6 })}" stroke="${C.brightLeaf[2]}" stroke-width="0.9"/>` +
          `${veins(len, 3, C.brightLeaf[2], 0.35)}<path d="M-2,${n(-len * 0.3)} Q0,${n(-len * 0.6)} -1,${n(-len * 0.8)}" stroke="#fff" stroke-width="1.6" opacity="0.4" fill="none"/></g>`,
      );
    }
  }
  s.add(`<circle r="4" fill="${C.brightLeaf[1]}"/>`);
});

def("lamiaceae", (s) => {
  for (let ring = 0; ring < 3; ring++) {
    for (let i = 0; i < 6; i++) {
      const a = i * 60 + ring * 20 + s.r(-8, 8);
      const len = 36 - ring * 9;
      s.add(`<g transform="rotate(${n(a)}) translate(0 -3)"><path d="${leafPath(len, len * 0.3, 0.45)}" fill="${s.g("sage", { cx: 0.4, cy: 0.6 })}" stroke="${C.sage[2]}" stroke-width="0.8"/></g>`);
    }
  }
  s.add(`<circle r="4" fill="${C.sage[1]}"/>`);
});

def("strawberry", (s) => {
  for (let i = 0; i < 5; i++) trifoliate(s, { angle: i * 72 + s.r(-8, 8), offset: 8, len: 25, w: 11, key: "darkLeaf", serrated: true });
  for (const [x, y, a] of [[-13, 8, 20], [12, 11, -15], [2, -14, 170]]) {
    s.add(
      `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0,-7 C7,-7 7,2 0,9 C-7,2 -7,-7 0,-7Z" fill="${s.g("red")}" stroke="${C.red[2]}" stroke-width="0.8"/>` +
        `<g fill="#ffe27a"><circle cx="-2" cy="-2" r="0.7"/><circle cx="2" cy="-2" r="0.7"/><circle cx="0" cy="1.5" r="0.7"/><circle cx="-2.5" cy="2" r="0.6"/><circle cx="2.5" cy="2" r="0.6"/></g>` +
        `<path d="M0,-7 l-4,-2 M0,-7 l4,-2 M0,-7 l0,-4" stroke="#3f7f30" stroke-width="1.6"/></g>`,
    );
  }
  flower(s, -4, 2, 5.5, "flowerWhite", "#f3c623");
});

def("sunflower", (s) => {
  rosette(s, { count: 6, len: 40, w: 17, key: "leaf", jitter: 10, bulge: 0.45 });
  for (let i = 0; i < 22; i++) {
    s.add(`<g transform="rotate(${n(i * (360 / 22))})"><path d="${leafPath(14, 3.4, 0.5)}" transform="translate(0 -11)" fill="${s.lg("flowerYellow")}" stroke="#c9960f" stroke-width="0.5"/></g>`);
  }
  s.add(`<circle r="12" fill="${s.g("sunDisk")}"/>`);
  for (let i = 0; i < 40; i++) {
    const r = Math.sqrt(i / 40) * 10.5;
    const [x, y] = polar(r, i * 137.5);
    s.add(`<circle cx="${x}" cy="${y}" r="0.9" fill="#3a220a" opacity="0.7"/>`);
  }
});

def("generic", (s) => {
  rosette(s, { count: 7, len: 42, w: 14, key: "leaf", jitter: 14 });
  rosette(s, { count: 5, len: 26, w: 11, key: "brightLeaf", start: 36 });
  s.add(`<circle r="5" fill="${C.leaf[1]}"/>`);
});

// ---------- write ----------
mkdirSync(OUT, { recursive: true });
for (const [name, svg] of Object.entries(sprites)) writeFileSync(join(OUT, `${name}.svg`), svg);
console.log(`wrote ${Object.keys(sprites).length} sprites to ${OUT}`);

if (process.argv.includes("--sheet")) {
  const cells = Object.entries(sprites)
    .map(
      ([name, svg]) =>
        `<figure><div class="tile">${svg.replace("<svg ", '<svg width="140" height="140" ')}</div><div class="small">${[18, 36]
          .map((s) => svg.replace("<svg ", `<svg width="${s}" height="${s}" `))
          .join("")}</div><figcaption>${name}</figcaption></figure>`,
    )
    .join("");
  writeFileSync(
    join(here, "sheet.html"),
    `<!doctype html><meta charset="utf-8"><title>Crop sprites</title><style>body{font:13px system-ui;background:#5b4330;margin:16px;display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;background:#6e5038;border-radius:10px;padding:8px;text-align:center;color:#f3ead8}.tile{background:radial-gradient(circle at 40% 35%,#7a5a3d,#4f3826);border-radius:8px}.small{display:flex;gap:6px;justify-content:center;align-items:center;padding:4px}</style>${cells}`,
  );
  console.log("wrote sheet.html");
}
