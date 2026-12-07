// More illustrated scenes, built the same way as scenes.js: shapes back to front,
// fixed seeds, a shape's position is its id. Never reorder or edit a published scene;
// add new ones at the end of SCENES.
(function () {
'use strict';
const CT = window.CT, TAU = Math.PI * 2, f = CT.fmtNum, pt = CT.fmtPt;
const poly = ps => 'M' + ps.map(pt).join('L') + 'Z';
const P = (r, a, cx, cy) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function Scene() {
  const R = [], D = [];
  return { d(d, g) { R.push({ d, g }); }, p(ps, g) { R.push({ d: poly(ps), g }); }, c(x, y, r, g) { R.push({ c: [x, y, r], g }); }, line(d) { D.push(d); }, done() { return { regs: R, deco: D }; } };
}
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const rr = (x, y, w, h, r) => `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${r} ${r} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${r} ${r} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${r} ${r} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${r} ${r} 0 0 1 ${f(x + r)} ${f(y)}Z`;
const ell = (cx, cy, rx, ry, deg = 0) => { const a = deg * Math.PI / 180, p1 = [cx + rx * Math.cos(a), cy + rx * Math.sin(a)], p2 = [cx - rx * Math.cos(a), cy - rx * Math.sin(a)]; return `M${pt(p1)}A${f(rx)} ${f(ry)} ${f(deg)} 0 1 ${pt(p2)}A${f(rx)} ${f(ry)} ${f(deg)} 0 1 ${pt(p1)}Z`; };
const ellPts = (cx, cy, rx, ry, deg = 0, n = 48, a0 = 0, a1 = TAU, closed = true) => { const a = deg * Math.PI / 180, m = closed ? n : n + 1; return Array.from({ length: m }, (_, i) => { const t = a0 + (a1 - a0) * i / n, x = rx * Math.cos(t), y = ry * Math.sin(t); return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]; }); };
function sector(cx, cy, r1, r2, a1, a2) { const L = a2 - a1 > Math.PI ? 1 : 0; return r1 <= 0 ? `M${pt([cx, cy])}L${pt(P(r2, a1, cx, cy))}A${r2} ${r2} 0 ${L} 1 ${pt(P(r2, a2, cx, cy))}Z` : `M${pt(P(r2, a1, cx, cy))}A${r2} ${r2} 0 ${L} 1 ${pt(P(r2, a2, cx, cy))}L${pt(P(r1, a2, cx, cy))}A${r1} ${r1} 0 ${L} 0 ${pt(P(r1, a1, cx, cy))}Z`; }
function halfClip(ps, nx, ny, c) { const out = []; for (let i = 0; i < ps.length; i++) { const a = ps[i], b = ps[(i + 1) % ps.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c; if (da <= 0) out.push(a); if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; }
function inside(ps, convex) { const cx = convex.reduce((s, p) => s + p[0], 0) / convex.length, cy = convex.reduce((s, p) => s + p[1], 0) / convex.length; for (let i = 0; i < convex.length && ps.length > 2; i++) { const a = convex[i], b = convex[(i + 1) % convex.length]; let nx = b[1] - a[1], ny = a[0] - b[0], c = nx * a[0] + ny * a[1]; if (nx * cx + ny * cy > c) { nx = -nx; ny = -ny; c = -c; } ps = halfClip(ps, nx, ny, c); } return ps; }
const area = ps => Math.abs(ps.reduce((s, p, i) => { const q = ps[(i + 1) % ps.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
function pattern(S, convex, cells, g) { cells.forEach((c, i) => { const q = inside(c, convex); if (q.length > 2 && area(q) > 6) S.p(q, typeof g === 'function' ? g(i) : g); }); }
const rot = (ps, deg, cx, cy) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return ps.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
const grid = (x0, y0, x1, y1, w, h, offset = 0) => { const out = []; let row = 0; for (let y = y0; y < y1; y += h, row++) for (let x = x0 - (row % 2 ? offset : 0); x < x1; x += w) out.push(rect(x, y, w, h)); return out; };
function leaf(x, y, len, w, ang, half = 0) { const u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]], at = (t, k) => [x + u[0] * len * t + n[0] * w * k, y + u[1] * len * t + n[1] * w * k]; const tip = at(1, 0), base = [x, y], side = k => `C${pt(at(.2, k))} ${pt(at(.65, k * 1.05))} ${pt(tip)}`; if (!half) return `M${pt(base)}${side(1)}C${pt(at(.65, -1.05))} ${pt(at(.2, -1))} ${pt(base)}Z`; return `M${pt(base)}${side(half)}Z`; }
function leafPair(S, x, y, len, w, ang, g) { S.d(leaf(x, y, len, w, ang, 1), g + 'a'); S.d(leaf(x, y, len, w, ang, -1), g + 'b'); }
function flower(S, cx, cy, r, n, turn, g, layers = 2) { for (let l = 0; l < layers; l++) { const r2 = r * (1 - l * .32), off = turn + (l % 2 ? Math.PI / n : 0); for (let i = 0; i < n; i++) S.d(leaf(cx, cy, r2, r2 * (l ? .3 : .36), off + i * TAU / n), g + 'p' + l); } S.c(cx, cy, r * .26, g + 'c'); }
function cloud(cx, cy, w, h) { const x0 = cx - w / 2, b = cy + h / 2, pts = [[x0, b], [x0 + w * .1, cy + h * .05], [x0 + w * .3, cy - h * .3], [x0 + w * .58, cy - h * .5], [x0 + w * .82, cy - h * .12], [x0 + w, b]]; let d = 'M' + pt(pts[0]); for (let i = 1; i < pts.length; i++) { const c = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * .56; d += `A${f(c)} ${f(c)} 0 0 1 ${pt(pts[i])}`; } return d + 'Z'; }
const star = (cx, cy, ro, ri, n, turn = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => P(i % 2 ? ri : ro, turn + i * Math.PI / n, cx, cy));
const heart = (x, y, s) => `M${f(x)} ${f(y + s * .9)}C${f(x - s * 1.3)} ${f(y + s * .1)} ${f(x - s * .7)} ${f(y - s * .9)} ${f(x)} ${f(y - s * .3)}C${f(x + s * .7)} ${f(y - s * .9)} ${f(x + s * 1.3)} ${f(y + s * .1)} ${f(x)} ${f(y + s * .9)}Z`;
function blade(x, y, h, lean, w = 3) { return `M${f(x - w)} ${f(y)}Q${f(x + lean * .25)} ${f(y - h * .55)} ${f(x + lean)} ${f(y - h)}Q${f(x + lean * .25 + w * .6)} ${f(y - h * .5)} ${f(x + w)} ${f(y)}Z`; }
function tuft(S, x, y, h, n, r, g) { for (let i = 0; i < n; i++) S.d(blade(x + (i - n / 2) * 5, y, h * (.6 + r() * .5), (i - n / 2) * 6 + (r() - .5) * 8), g); }
function arch(cx, cy, r, yb, x1 = cx - r, x2 = cx + r) { const yA = x => cy - Math.sqrt(Math.max(0, r * r - (x - cx) * (x - cx))), out = [[x1, yb]]; for (let i = 0; i <= 12; i++) { const x = x1 + (x2 - x1) * i / 12; out.push([x, yA(x)]); } out.push([x2, yb]); return out; }
const Q = (a, c, b, t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
// A band along a quadratic curve whose half-width is wf(t), cut into n segments.
function bandF(a, c, b, n, wf) {
  const L = [], R = [], S = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = Q(a, c, b, t), q = Q(a, c, b, Math.min(1, t + .01)), o = Q(a, c, b, Math.max(0, t - .01)), dx = q[0] - o[0], dy = q[1] - o[1], m = Math.hypot(dx, dy) || 1, w = wf(t);
    L.push([p[0] - dy / m * w, p[1] + dx / m * w]); R.push([p[0] + dy / m * w, p[1] - dx / m * w]); S.push({ p, n: [-dy / m, dx / m], w, ang: Math.atan2(dy, dx) });
  }
  return { L, R, S, segs: Array.from({ length: n }, (_, i) => [L[i], L[i + 1], R[i + 1], R[i]]), outline: L.concat(R.slice().reverse()) };
}
const band = (a, c, b, w0, w1, n) => bandF(a, c, b, n, t => w0 + (w1 - w0) * t);
function stem(S, a, c, b, w, g = 'stem') { S.p(band(a, c, b, w, w * .6, 10).outline, g); }
// Lobed oak leaf, one half (k = 1 or -1) of the midrib.
function oakHalf(x, y, len, W, ang, k) {
  const u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]], out = [[x, y]];
  for (let i = 1; i < 40; i++) { const t = i / 40, w = W * Math.pow(Math.sin(Math.PI * t), .7) * (.66 + .34 * Math.abs(Math.cos(t * Math.PI * 4.5))); out.push([x + u[0] * len * t + n[0] * w * k, y + u[1] * len * t + n[1] * w * k]); }
  out.push([x + u[0] * len, y + u[1] * len]);
  return out;
}
function oak(S, x, y, len, ang, g) { S.p(oakHalf(x, y, len, len * .3, ang, 1), g + 'a'); S.p(oakHalf(x, y, len, len * .3, ang, -1), g + 'b'); }
function shroom(S, x, y, s, g) {
  S.d(rr(x - s * .22, y - s * .9, s * .44, s * .9, s * .15), 'mstem');
  S.d(`M${x - s} ${y - s * .8}C${x - s} ${y - s * 1.9} ${x + s} ${y - s * 1.9} ${x + s} ${y - s * .8}Q${x} ${y - s * .55} ${x - s} ${y - s * .8}Z`, g);
  [[-.5, -1.1, .14], [.1, -1.35, .17], [.55, -1.05, .12]].forEach(([dx, dy, k]) => S.c(x + dx * s, y + dy * s, s * k, 'mdot'));
}

// ---------- Owl at night ----------
function owl() {
  const S = Scene(), r = rng(61);
  S.p(rect(0, 0, 600, 600), 'sky');
  const stars = []; let guard = 0;
  while (stars.length < 22 && guard++ < 4000) { const x = 15 + r() * 570, y = 15 + r() * 380, s = 4 + r() * 6; if (Math.hypot(x - 455, y - 135) > 120 && !(x > 160 && x < 400 && y > 130) && stars.every(q => Math.hypot(q[0] - x, q[1] - y) > 40)) stars.push([x, y, s]); }
  stars.forEach(([x, y, s], i) => S.p(star(x, y, s, s * .42, i % 3 ? 5 : 4), 'star' + (i % 2)));
  S.c(455, 135, 104, 'halo'); S.c(455, 135, 86, 'moon');
  [[425, 105, 16], [490, 120, 11], [470, 175, 20], [415, 165, 8]].forEach(([x, y, s]) => S.c(x, y, s, 'crater'));
  S.d(cloud(110, 120, 160, 40), 'cloud'); S.d(cloud(530, 300, 120, 34), 'cloud');
  S.d('M0 540C120 505 260 520 380 500C470 488 540 500 600 492V600H0Z', 'hill');
  [[30, 528, 70, 18], [70, 520, 90, 22], [540, 500, 90, 22], [580, 506, 70, 18]].forEach(([x, y, h, w], i) => { for (let k = 0; k < 3; k++) S.p([[x - w * (1 - k * .25), y - k * h * .25], [x, y - h * .45 - k * h * .25], [x + w * (1 - k * .25), y - k * h * .25]], 'pine' + (i % 2)); });
  // branch with bark segments, a twig
  stem(S, [80, 476], [68, 420], [34, 372], 5, 'twig');
  stem(S, [520, 456], [540, 410], [580, 380], 4, 'twig');
  bandF([0, 470], [300, 500], [600, 440], 12, t => 17 - 7 * t).segs.forEach((q, i) => S.p(q, 'bark' + (i % 2)));
  // wings (feather rows, lowest first so upper rows overlap)
  for (let k = 3; k >= 0; k--) for (let j = 0; j < 3; j++) {
    const x = 196 + j * 9 + k * 5, y = 296 + k * 34, l = 58 - k * 5, a = Math.PI / 2 + .38 - j * .13;
    S.d(leaf(x, y, l, 13, a), 'wf' + (k % 2)); S.d(leaf(560 - x, y, l, 13, Math.PI - a), 'wf' + (k % 2));
  }
  S.d(ell(280, 362, 82, 100), 'body');
  const bellyP = ellPts(280, 382, 54, 64, 0, 40);
  S.p(bellyP, 'belly');
  const cells = [];
  for (let row = 8; row >= 0; row--) for (let i = -3; i <= 3; i++) cells.push(ellPts(280 + i * 20 + (row % 2) * 10, 322 + row * 15, 11, 12, 0, 16));
  pattern(S, bellyP, cells, i => 'sc' + (Math.floor(i / 7) % 2));
  [[250, 458], [310, 458]].forEach(([x, y]) => [[-9, 15], [0, 0], [9, -15]].forEach(([dx, d]) => S.d(ell(x + dx, y + 7, 4, 10, d), 'talon')));
  // head
  S.d(leaf(224, 188, 60, 16, -2.0), 'tuft'); S.d(leaf(336, 188, 60, 16, -1.14), 'tuft');
  S.d(leaf(226, 190, 40, 8, -2.0), 'tuft2'); S.d(leaf(334, 190, 40, 8, -1.14), 'tuft2');
  S.d(ell(280, 238, 94, 76), 'head');
  [[262, 178, -1.9], [280, 174, -1.57], [298, 178, -1.24]].forEach(([x, y, a]) => S.d(leaf(x, y + 14, 16, 4, a), 'hmark'));
  [[238, 248], [322, 248]].forEach(([x, y]) => {
    for (let i = 0; i < 16; i++) S.d(sector(x, y, 30, 44, i * TAU / 16, (i + 1) * TAU / 16), 'ring' + (i % 2));
    S.c(x, y, 30, 'disc'); S.c(x, y, 22, 'eye'); S.c(x, y, 15, 'iris'); S.c(x, y, 8, 'pupil'); S.c(x - 6, y - 6, 4, 'shine');
  });
  S.p([[236, 198], [280, 228], [324, 198], [326, 210], [280, 242], [234, 210]], 'brow');
  S.p([[280, 246], [268, 264], [280, 296]], 'beak1'); S.p([[280, 246], [292, 264], [280, 296]], 'beak2');
  // oak leaves and acorns
  [[40, 462, -1.9, 70], [110, 470, -1.05, 62], [160, 486, 1.25, 58], [420, 470, -1.7, 64], [470, 460, -.75, 70], [520, 466, 1.8, 62], [34, 372, -2.3, 52], [62, 410, -.8, 46], [580, 380, -.9, 50]].forEach(([x, y, a, l], i) => oak(S, x, y, l, a, 'oak' + (i % 2)));
  [[130, 494], [496, 478], [72, 486]].forEach(([x, y]) => {
    S.p(rect(x - 2, y - 4, 4, 8), 'acst');
    S.d(ell(x, y + 18, 10, 14), 'nut');
    const cap = ellPts(x, y + 8, 14, 10, 0, 16, Math.PI, TAU, false);
    S.p(cap, 'cap'); pattern(S, cap, grid(x - 16, y - 4, x + 16, y + 10, 6, 5, 3), i => 'cap' + (i % 2));
  });
  return S.done();
}

// ---------- Koi pond ----------
function koi() {
  const S = Scene(), r = rng(17);
  S.p(rect(0, 0, 600, 600), 'water');
  [[160, 170, [80, 62, 44]], [455, 430, [92, 72, 52]], [480, 80, [52, 36]], [80, 470, [62, 44]]].forEach(([x, y, rs]) => rs.forEach((R, k) => S.c(x, y, R, 'rip' + (k % 2))));
  const fish = (a, c, b, W, g) => {
    const body = bandF(a, c, b, 12, t => t < .2 ? W * (.62 + 1.9 * t) : W * (1 - (t - .2) / .8 * .84));
    const e = body.S[12], back = e.ang;
    S.d(leaf(b[0], b[1], W * 1.7, W * .55, back + .5), g + 'tail'); S.d(leaf(b[0], b[1], W * 1.7, W * .55, back - .5), g + 'tail');
    const s3 = body.S[3];
    [1, -1].forEach(k => S.d(leaf(s3.p[0] + s3.n[0] * s3.w * k * .8, s3.p[1] + s3.n[1] * s3.w * k * .8, W * 1.2, W * .42, s3.ang + k * 1.0), g + 'fin'));
    S.p(body.outline, g);
    for (let i = 4; i <= 10; i++) { const s = body.S[i]; [-.5, 0, .5].forEach(o => { const rr2 = s.w * .2; if (Math.abs(o) * s.w + rr2 < s.w * .9) S.d(ell(s.p[0] + s.n[0] * s.w * o, s.p[1] + s.n[1] * s.w * o, rr2, rr2 * .85, s.ang * 180 / Math.PI), g + 'sc'); }); }
    const h = body.S[0];
    S.d(ell(h.p[0] + Math.cos(h.ang) * W * .25, h.p[1] + Math.sin(h.ang) * W * .25, W * .8, W * .64, h.ang * 180 / Math.PI), g + 'head');
    [[.32, .32], [.5, -.3], [.7, .22]].forEach(([t, off]) => { const s = body.S[Math.round(t * 12)]; S.d(ell(s.p[0] + s.n[0] * s.w * off, s.p[1] + s.n[1] * s.w * off, W * .5, W * .32, s.ang * 180 / Math.PI), g + 'spot'); });
    [1, -1].forEach(k => S.c(h.p[0] + h.n[0] * W * .42 * k + Math.cos(h.ang) * W * .3, h.p[1] + h.n[1] * W * .42 * k + Math.sin(h.ang) * W * .3, 3.2, 'eye'));
  };
  fish([130, 250], [230, 340], [330, 280], 38, 'k1');
  fish([470, 186], [410, 80], [300, 120], 33, 'k2');
  fish([390, 470], [290, 545], [200, 470], 35, 'k3');
  // lily pads with lotus flowers
  const pad = (x, y, R, notch, g) => { const a0 = notch + .24, span = TAU - .48; for (let i = 0; i < 9; i++) S.d(sector(x, y, 0, R, a0 + i * span / 9, a0 + (i + 1) * span / 9), g + (i % 2)); };
  [[488, 300, 62, 2.4], [100, 335, 52, -.6], [560, 525, 48, 3.6], [255, 565, 40, -1.2], [62, 92, 46, .8], [330, 330, 34, 1.6]].forEach(([x, y, R, n], i) => pad(x, y, R, n, 'pad' + (i % 2 ? 'a' : 'b')));
  const lotus = (x, y, s) => {
    [-1.05, -.52, 0, .52, 1.05].forEach(a => S.d(leaf(x, y + 12 * s, 54 * s, 17 * s, -Math.PI / 2 + a), 'lp0'));
    S.d(ell(x, y - 8 * s, 13 * s, 7 * s), 'pod');
    [-.78, -.26, .26, .78].forEach(a => S.d(leaf(x, y + 18 * s, 44 * s, 15 * s, -Math.PI / 2 + a * 1.1), 'lp1'));
  };
  lotus(488, 296, 1); lotus(100, 332, .8);
  S.d(leaf(560, 530, 40, 12, -1.9), 'bud'); S.d(leaf(560, 530, 40, 12, -1.25), 'bud2');
  // pebbles around the edge
  for (let i = 0; i < 44; i++) {
    const side = i % 4, t = (Math.floor(i / 4) + r() * .6) / 11, len = 600 * t, x = side === 0 ? len : side === 1 ? 600 - r() * 14 : side === 2 ? 600 - len : r() * 14, y = side === 0 ? r() * 14 : side === 1 ? len : side === 2 ? 600 - r() * 14 : 600 - len;
    const rx = 16 + r() * 16; S.d(ell(x, y, rx, rx * (.6 + r() * .3), r() * 180), 'peb' + (i % 3));
  }
  [[300, 410, 5], [308, 396, 3.5], [300, 386, 2.5], [420, 250, 4], [426, 238, 3], [140, 90, 4.5], [148, 78, 3]].forEach(([x, y, s]) => S.c(x, y, s, 'bubble'));
  // dragonfly
  S.d(ell(190, 150, 34, 9, -20), 'dw'); S.d(ell(210, 152, 34, 9, 20), 'dw'); S.d(ell(188, 168, 28, 8, 10), 'dw2'); S.d(ell(214, 170, 28, 8, -10), 'dw2');
  S.d(ell(200, 172, 4, 34), 'dbody'); S.c(200, 136, 6, 'dhead');
  return S.done();
}

// ---------- Hot air balloons ----------
function balloon(S, cx, top, R, nG, g, kind) {
  const prof = [];
  for (let i = 0; i <= 12; i++) { const th = i / 12 * 1.95; prof.push([top + R - R * Math.cos(th), R * Math.sin(th)]); }
  const y0 = prof[12][0], h0 = prof[12][1], mouthY = top + R * 2.3, mouthW = R * .22;
  for (let i = 1; i <= 6; i++) { const t = i / 6; prof.push([y0 + (mouthY - y0) * t, h0 + (mouthW - h0) * Math.pow(t, 1.25)]); }
  const bands = [[0, 4], [4, 8], [8, 12], [12, 18]], u = i => Math.sin(-Math.PI / 2 + Math.PI * i / nG);
  for (let i = 0; i < nG; i++) bands.forEach(([j0, j1], b) => {
    const ps = [];
    for (let j = j0; j <= j1; j++) ps.push([cx + u(i) * prof[j][1], prof[j][0]]);
    for (let j = j1; j >= j0; j--) ps.push([cx + u(i + 1) * prof[j][1], prof[j][0]]);
    S.p(ps, g + (kind ? b % 2 : (i + b) % 2));
  });
  S.p([[cx - mouthW, mouthY], [cx + mouthW, mouthY], [cx + mouthW * .8, mouthY + R * .14], [cx - mouthW * .8, mouthY + R * .14]], 'skirt');
  const by = mouthY + R * .42, bw = R * .4, bh = R * .3;
  S.line(`M${f(cx - mouthW * .8)} ${f(mouthY + R * .14)}L${f(cx - bw / 2)} ${f(by)}`); S.line(`M${f(cx + mouthW * .8)} ${f(mouthY + R * .14)}L${f(cx + bw / 2)} ${f(by)}`);
  if (R > 60) S.d(leaf(cx, mouthY + R * .3, R * .14, R * .05, -Math.PI / 2), 'flame');
  const bk = rect(cx - bw / 2, by, bw, bh);
  S.p(bk, 'basket');
  if (R > 40) pattern(S, bk, grid(cx - bw / 2, by + bh * .3, cx + bw / 2, by + bh, bw / 6, bh * .23, bw / 12), i => 'weave' + (i % 2));
  S.p(rect(cx - bw / 2 - 2, by - 3, bw + 4, 5), 'rim');
}
function balloons() {
  const S = Scene(), r = rng(29);
  S.p(rect(0, 0, 600, 600), 'sky');
  S.d(cloud(90, 60, 130, 46), 'cloud'); S.d(cloud(330, 40, 110, 40), 'cloud'); S.d(cloud(540, 250, 110, 40), 'cloud'); S.d(cloud(220, 330, 90, 32), 'cloud');
  S.line('M400 60q8-8 16 0q8-8 16 0'); S.line('M40 210q7-7 14 0q7-7 14 0'); S.line('M560 160q7-7 14 0q7-7 14 0');
  S.d('M0 430C110 392 250 402 350 422C450 398 530 388 600 402V600H0Z', 'farhill');
  [[60, 418], [96, 412], [520, 398], [556, 404], [250, 412]].forEach(([x, y]) => { S.p(rect(x - 2, y - 2, 4, 10), 'trunk'); S.c(x, y - 8, 9, 'tree'); });
  S.p(rect(450, 398, 30, 22), 'barn'); S.p([[446, 400], [465, 384], [484, 400]], 'roof'); S.p(rect(460, 408, 10, 12), 'bdoor');
  // patchwork fields with crop rows
  const rows = [[448, 480], [480, 525], [525, 600]];
  rows.forEach(([y0, y1], k) => {
    const cuts = [-60]; let x = -60; while (x < 640) { x += 90 + r() * 90; cuts.push(Math.min(x, 680)); }
    const sp = (xx, yy) => 300 + (xx - 300) * (1 + (yy - 448) / 260);
    for (let i = 0; i < cuts.length - 1; i++) {
      const q = [[sp(cuts[i], y0), y0], [sp(cuts[i + 1], y0), y0], [sp(cuts[i + 1], y1), y1], [sp(cuts[i], y1), y1]];
      S.p(q, 'field' + ((i + k) % 3));
      if ((i + k) % 2 === 0) { const n = 7, lines = []; for (let j = 0; j < n; j++) { const a = lerp(q[0], q[1], (j + .3) / n), b = lerp(q[3], q[2], (j + .3) / n), a2 = lerp(q[0], q[1], (j + .6) / n), b2 = lerp(q[3], q[2], (j + .6) / n); lines.push([a, a2, b2, b]); } pattern(S, q, lines, 'crop' + (k % 2)); }
    }
    for (let i = 0; i < 9; i++) { const xx = 20 + i * 66 + r() * 30; S.c(xx, y0, 6 + k * 2 + r() * 3, 'hedge'); }
  });
  balloon(S, 420, 240, 22, 6, 'b4', 1);
  balloon(S, 120, 120, 56, 8, 'b2', 1);
  balloon(S, 490, 60, 48, 8, 'b3', 0);
  balloon(S, 290, 60, 104, 10, 'b1', 0);
  return S.done();
}

// ---------- Tea party ----------
function tea() {
  const S = Scene(), r = rng(83);
  S.p(rect(0, 0, 600, 600), 'wall');
  for (let j = 0; j < 11; j++) for (let i = -1; i < 9; i++) { const x = i * 80 + (j % 2) * 40, y = j * 40; S.p([[x, y - 40], [x + 40, y], [x, y + 40], [x - 40, y]], 'wp' + (j % 2)); }
  for (let j = 0; j < 11; j += 2) for (let i = 0; i < 9; i++) flower(S, i * 80, j * 40, 12, 4, Math.PI / 4, 'wf', 2);
  S.line('M0 30Q300 110 600 30');
  for (let i = 1; i < 12; i++) { const t = i / 12, p = Q([0, 30], [300, 110], [600, 30], t), q = Q([0, 30], [300, 110], [600, 30], t + .035); S.p([p, q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 30]], 'flag' + (i % 3)); }
  S.p(rect(0, 560, 600, 40), 'floor');
  S.p(rect(0, 380, 600, 140), 'cloth');
  pattern(S, rect(0, 380, 600, 140), grid(0, 380, 600, 520, 30, 20), i => 'gh' + ((Math.floor(i / 20) % 2) + (i % 2)));
  S.p(rect(0, 520, 600, 56), 'drop');
  for (let i = 0; i < 15; i++) { S.d(`M${i * 40} 575A20 20 0 0 0 ${i * 40 + 40} 575Z`, 'lace'); S.c(i * 40 + 20, 583, 4, 'hole'); S.c(i * 40 + 9, 580, 2.5, 'hole'); S.c(i * 40 + 31, 580, 2.5, 'hole'); }
  // teapot
  S.p(band([124, 432], [92, 428], [74, 372], 12, 6, 6).outline, 'spout');
  S.p(band([254, 396], [312, 420], [252, 458], 7, 7, 10).outline, 'handle');
  S.d(ell(190, 478, 42, 8), 'foot');
  const pot = ellPts(190, 422, 74, 58, 0, 48);
  S.p(pot, 'pot'); pattern(S, pot, [rect(100, 404, 200, 14)], 'potband');
  for (let i = 0; i < 8; i++) S.c(132 + i * 17, 411, 3, 'potdot');
  flower(S, 160, 444, 12, 5, 0, 'pf', 1); flower(S, 214, 448, 10, 5, .4, 'pf', 1); leafPair(S, 174, 452, 18, 6, .3, 'pl'); leafPair(S, 200, 456, 16, 5, 2.8, 'pl');
  S.d(ell(190, 366, 42, 10), 'lid'); S.d('M152 366Q190 330 228 366Z', 'lid2'); S.c(190, 340, 8, 'knob');
  // rose vase
  S.d(ell(310, 448, 18, 26), 'vase'); S.p(rect(303, 404, 14, 22), 'vneck');
  stem(S, [306, 410], [300, 390], [296, 372], 2); stem(S, [312, 410], [318, 392], [326, 380], 2); stem(S, [310, 408], [310, 380], [310, 352], 2);
  leafPair(S, 304, 396, 16, 5, -2.5, 'rl'); leafPair(S, 316, 392, 16, 5, -.5, 'rl');
  [[296, 370, 13], [326, 380, 12], [310, 350, 14]].forEach(([x, y, s]) => flower(S, x, y, s, 5, y / 40, 'rose', 2));
  // cake stand
  S.p(rect(437, 298, 6, 172), 'rod'); S.d(ell(440, 500, 30, 8), 'sfoot'); S.p(rect(434, 470, 12, 30), 'sstem');
  S.d(ell(440, 472, 92, 14), 'plate1');
  [380, 414, 466, 500].forEach((x, i) => { S.d(ell(x, 462, 15, 7), 'mac' + (i % 2)); S.d(ell(x, 456, 13, 4), 'fill' + (i % 2)); S.d(ell(x, 450, 15, 8), 'mac' + (i % 2)); });
  S.d(ell(440, 388, 72, 11), 'plate2');
  [408, 440, 472].forEach(x => { S.d(ell(x, 378, 18, 7), 'crust'); S.d(ell(x, 375, 13, 5), 'tartf'); [-5, 0, 5].forEach(dx => S.c(x + dx, 372 - Math.abs(dx) * .3, 3, 'berry')); });
  S.d(ell(440, 306, 52, 9), 'plate3');
  S.p(rect(418, 270, 44, 32), 'cake'); S.d(`M418 270H462V278Q456 286 451 278Q445 288 440 278Q434 286 429 278Q423 286 418 278Z`, 'icing');
  S.d(heart(440, 262, 9), 'straw'); S.p([[434, 254], [440, 248], [446, 254], [440, 258]], 'sleaf');
  // teacup and saucer
  S.d(ell(300, 512, 50, 11), 'saucer'); S.d(ell(300, 510, 30, 6), 'saucer2');
  S.p(band([336, 470], [362, 482], [332, 498], 5, 5, 8).outline, 'chandle');
  const cup = 'M262 462H338C336 500 318 508 300 508C282 508 264 500 262 462Z';
  S.d(cup, 'cup'); S.d(ell(300, 462, 38, 7), 'tea');
  [[282, 486], [300, 492], [318, 486]].forEach(([x, y], i) => S.d(heart(x, y, 5), 'cheart' + (i % 2)));
  S.line('M290 450Q284 438 292 428Q300 418 294 406'); S.line('M308 450Q302 440 310 432');
  // cake slice on a plate
  S.d(ell(545, 522, 48, 10), 'splate');
  const side = [[505, 514], [578, 504], [578, 470], [505, 480]];
  S.p(side, 'slice'); pattern(S, side, [0, 1, 2].map(i => rect(500, 482 + i * 11, 90, 5)), 'layer');
  S.p([[505, 480], [578, 470], [548, 458]], 'stop');
  S.d(heart(545, 452, 10), 'straw'); for (let i = 0; i < 4; i++) S.c(541 + (i % 2) * 7, 449 + Math.floor(i / 2) * 6, 1.2, 'seed');
  void r;
  return S.done();
}

// ---------- Treehouse ----------
function treehouse() {
  const S = Scene(), r = rng(47);
  S.p(rect(0, 0, 600, 600), 'sky');
  for (let i = 0; i < 14; i++) { const a = i * TAU / 14; S.p([P(42, a - .14, 540, 60), P(66, a, 540, 60), P(42, a + .14, 540, 60)], 'ray' + (i % 2)); }
  S.c(540, 60, 36, 'sun');
  S.d(cloud(80, 60, 120, 44), 'cloud'); S.d(cloud(330, 34, 100, 36), 'cloud');
  S.d('M0 520C200 492 400 492 600 520V600H0Z', 'grass');
  // swing ropes and seat
  S.p(rect(456, 276, 4, 196), 'rope'); S.p(rect(486, 262, 4, 210), 'rope'); S.d(rr(446, 468, 56, 10, 3), 'seat');
  // trunk with bark strips
  const Lt = [[272, 330], [270, 380], [268, 420], [266, 470], [262, 520], [250, 560], [232, 600]], Rt = Lt.map(([x, y]) => [600 - x, y]);
  for (let k = 0; k < 5; k++) {
    const wob = (p, kk) => kk === 0 || kk === 5 ? p : [p[0] + Math.sin(p[1] / 23 + kk) * 3, p[1]];
    const a = Lt.map((p, i) => wob(lerp(p, Rt[i], k / 5), k)), b = Lt.map((p, i) => wob(lerp(p, Rt[i], (k + 1) / 5), k + 1));
    S.p(a.concat(b.reverse()), 'bark' + (k % 2));
  }
  S.d(ell(300, 430, 15, 21), 'knot'); S.d(ell(300, 432, 8, 13), 'hole');
  S.d(leaf(250, 590, 62, 13, Math.PI + .12), 'root'); S.d(leaf(350, 590, 62, 13, -.12), 'root'); S.d(leaf(275, 596, 40, 9, Math.PI * .8), 'root');
  S.p(band([285, 340], [200, 320], [110, 230], 15, 5, 8).outline, 'branch');
  S.p(band([315, 340], [420, 320], [500, 236], 15, 5, 8).outline, 'branch');
  // foliage
  const blobs = []; let guard = 0;
  while (blobs.length < 26 && guard++ < 4000) { const a = r() * TAU, k = Math.sqrt(r()), x = 300 + Math.cos(a) * 240 * k, y = 168 + Math.sin(a) * 125 * k, s = 40 + r() * 26; if (blobs.every(b => Math.hypot(b[0] - x, b[1] - y) > 34)) blobs.push([x, y, s]); }
  blobs.sort((a, b) => a[1] - b[1]).forEach(([x, y, s], i) => S.c(x, y, s, 'leafy' + (i % 3)));
  blobs.forEach(([x, y, s], i) => { const a = Math.atan2(y - 168, x - 300); if (Math.hypot(x - 300, y - 168) > 120) S.d(leaf(x + Math.cos(a) * s * .7, y + Math.sin(a) * s * .7, 22, 7, a + (i % 2 ? .4 : -.4)), 'sprig'); });
  // supports, platform, house
  S.p(band([300, 420], [240, 400], [170, 344], 5, 5, 6).outline, 'beam'); S.p(band([300, 420], [360, 400], [430, 344], 5, 5, 6).outline, 'beam');
  for (let i = 0; i < 10; i++) S.p(rect(150 + i * 30, 330, 30, 14), 'plank' + (i % 2));
  S.p(rect(195, 220, 210, 112), 'wall');
  for (let i = 0; i < 10; i++) S.p(rect(195 + i * 21, 220, 21, 112), 'board' + (i % 2));
  const roof = [[178, 226], [300, 128], [422, 226]];
  S.p(roof, 'roof'); pattern(S, roof, grid(168, 128, 432, 226, 24, 14, 12), i => 'sh' + (i % 2));
  S.p(rect(298, 92, 4, 40), 'pole'); S.p([[302, 94], [338, 104], [302, 114]], 'flag');
  S.c(248, 266, 24, 'wframe'); for (let k = 0; k < 4; k++) S.d(sector(248, 266, 3, 19, k * TAU / 4 + .12, (k + 1) * TAU / 4 - .12), 'pane');
  S.p(arch(348, 270, 24, 330), 'dframe'); S.p(arch(348, 272, 18, 330), 'door'); S.c(358, 304, 3, 'knob');
  for (let x = 150; x <= 450; x += 50) S.p(rect(x - 3, 296, 6, 34), 'post');
  S.p(rect(146, 292, 308, 6), 'rail');
  S.line('M200 226L200 240'); S.p([[192, 240], [208, 240], [211, 262], [189, 262]], 'lantern'); S.p([[196, 245], [204, 245], [206, 258], [194, 258]], 'glow');
  // rope ladder
  S.p(rect(199, 344, 4, 222), 'lrope'); S.p(rect(225, 344, 4, 222), 'lrope');
  for (let y = 366; y < 560; y += 26) S.p(rect(197, y, 34, 6), 'rung');
  // garden
  shroom(S, 120, 560, 26, 'mcap0'); shroom(S, 150, 572, 16, 'mcap1'); shroom(S, 430, 566, 22, 'mcap1');
  [[60, 540, 14], [520, 548, 15], [560, 580, 12], [380, 586, 11]].forEach(([x, y, s], i) => { stem(S, [x, y], [x + 3, y + 20], [x, y + 50], 2); flower(S, x, y, s, 6, i, 'gf' + (i % 2), 2); });
  for (let i = 0; i < 12; i++) tuft(S, 20 + i * 50 + r() * 10, 600, 22 + r() * 12, 4, r, 'tuft' + (i % 2));
  S.line('M120 140q7-7 14 0q7-7 14 0'); S.line('M440 150q6-6 12 0q6-6 12 0');
  return S.done();
}

// ---------- Coral reef ----------
function reef() {
  const S = Scene(), r = rng(71);
  S.p(rect(0, 0, 600, 600), 'water');
  for (let i = 0; i < 4; i++) { const x = 20 + i * 160; S.p([[x, 0], [x + 50, 0], [x + 150, 380], [x + 70, 380]], 'beam'); }
  S.d('M0 430C80 392 160 410 220 384C300 402 380 372 450 396C520 376 570 392 600 382V600H0Z', 'far');
  S.d('M0 505C150 484 300 514 450 488C520 478 570 488 600 482V600H0Z', 'sand');
  [[30, 540, 260, 520, 560, 552], [60, 576, 300, 556, 590, 586]].forEach(([x0, y0, cx, cy, x1, y1]) => S.p(band([x0, y0], [cx, cy], [x1, y1], 3, 3, 16).outline, 'ripple'));
  // fan coral
  S.p(band([470, 540], [468, 500], [470, 470], 6, 4, 4).outline, 'fstem');
  const fan = [[470, 478]].concat(Array.from({ length: 16 }, (_, i) => P(150, -2.55 + i * 1.95 / 15, 470, 478)));
  S.p(fan, 'fan'); pattern(S, fan, grid(300, 300, 640, 480, 20, 20, 10).map(c => rot(c, 45, 470, 400)), i => 'fl' + (i % 2));
  // kelp
  [[220, 600, 30, 240], [380, 600, -26, 250], [585, 600, -20, 320]].forEach(([x, y, sw, top]) => {
    const a = [x, y], c = [x + sw * 2, (y + top) / 2], b = [x - sw, top];
    stem(S, a, c, b, 6, 'kelp');
    for (let i = 1; i < 8; i++) { const p = Q(a, c, b, i / 8); S.d(leaf(p[0], p[1], 52, 15, i % 2 ? -.55 : Math.PI + .55), 'kblade' + (i % 2)); }
  });
  // branching coral
  const branch = (x, y, ang, len, w, d) => {
    const e = [x + Math.cos(ang) * len, y + Math.sin(ang) * len], c = [x + Math.cos(ang + .25) * len * .5, y + Math.sin(ang + .25) * len * .5];
    S.p(band([x, y], c, e, w, w * .8, 6).outline, 'cor' + (d % 2));
    if (d < 3) { branch(e[0], e[1], ang - .5, len * .72, w * .72, d + 1); branch(e[0], e[1], ang + .45, len * .72, w * .72, d + 1); }
    else S.c(e[0], e[1], w * 1.1, 'ctip');
  };
  branch(130, 540, -1.6, 70, 11, 0); branch(360, 556, -1.45, 50, 8, 1);
  // tube sponges
  [[30, 470, 22, 90], [62, 486, 18, 74], [88, 500, 14, 56]].forEach(([x, y, w, h], i) => { S.d(rr(x - w / 2, y - h, w, h + 30, w / 2), 'tube' + (i % 2)); S.d(ell(x, y - h + 4, w / 2 - 2, 4), 'tubetop'); });
  // brain coral
  const dome = ellPts(270, 548, 70, 56, 0, 30, Math.PI, TAU, false);
  S.p(dome, 'boulder');
  const pol = []; for (let j = 0; j < 6; j++) for (let i = -6; i <= 6; i++) pol.push(Array.from({ length: 6 }, (_, k) => P(6, k * Math.PI / 3, 270 + i * 11 + (j % 2) * 5.5, 544 - j * 10)));
  pattern(S, dome, pol, i => 'polyp' + (i % 2));
  S.p([[20, 600], [24, 560], [70, 546], [118, 566], [124, 600]], 'rock'); S.p([[24, 560], [70, 546], [62, 580]], 'rock2');
  // anemone
  for (let i = 0; i < 13; i++) S.d(leaf(540, 540, 46 + (i % 3) * 8, 6, -Math.PI / 2 + (i - 6) * .19), 'tent' + (i % 2));
  S.d(ell(540, 548, 30, 14), 'abase');
  // starfish and shell
  [[240, 578, 22, 10], [430, 584, 18, -8]].forEach(([x, y, s, d]) => { S.p(rot(star(x, y, s, s * .42, 5), d, x, y), 'sf'); S.p(rot(star(x, y, s * .55, s * .24, 5), d, x, y), 'sf2'); });
  for (let k = 0; k < 7; k++) S.d(sector(500, 590, 0, 26, Math.PI + .2 + k * (Math.PI - .4) / 7, Math.PI + .2 + (k + 1) * (Math.PI - .4) / 7), 'shell' + (k % 2));
  // sea turtle
  S.d(leaf(250, 178, 84, 22, -2.65), 'flip'); S.d(leaf(350, 178, 84, 22, -.49), 'flip');
  S.d(leaf(262, 236, 46, 15, 2.3), 'flip'); S.d(leaf(338, 236, 46, 15, .84), 'flip');
  S.p([[294, 250], [306, 250], [300, 266]], 'ttail');
  S.d(ell(300, 120, 22, 27), 'thead'); S.c(291, 112, 4, 'teye'); S.c(309, 112, 4, 'teye');
  const outer = ellPts(300, 196, 82, 64, 0, 32), inner = ellPts(300, 196, 60, 46, 0, 32);
  for (let i = 0; i < 16; i++) S.p([outer[2 * i], outer[2 * i + 1], outer[(2 * i + 2) % 32], inner[(2 * i + 2) % 32], inner[2 * i + 1], inner[2 * i]], 'rim' + (i % 2));
  S.p(inner, 'shell');
  const hexes = []; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { const cx = 300 + i * 26 + (j % 2 ? 13 : 0), cy = 196 + j * 22; hexes.push(Array.from({ length: 6 }, (_, k) => P(15, Math.PI / 6 + k * Math.PI / 3, cx, cy))); }
  pattern(S, inner, hexes, i => 'scute' + (i % 3));
  // fish
  const fish = (x, y, L, H, dir, g) => {
    S.p([[x - dir * L * .45, y], [x - dir * L * .8, y - H * .45], [x - dir * L * .75, y], [x - dir * L * .8, y + H * .45]], g + 'tail');
    S.d(leaf(x, y - H * .3, L * .4, H * .18, dir > 0 ? -2.6 : -.54), g + 'fin');
    const body = ellPts(x, y, L / 2, H / 2, 0, 30);
    S.p(body, g); pattern(S, body, [-.15, .12].map(k => rect(x + dir * k * L - L * .05, y - H, L * .1, H * 2)), g + 'stripe');
    S.c(x + dir * L * .3, y - H * .1, H * .12, 'feye'); S.c(x + dir * L * .31, y - H * .1, H * .05, 'fpupil');
  };
  fish(120, 290, 64, 32, 1, 'fa'); fish(480, 300, 56, 30, -1, 'fb'); fish(150, 140, 44, 22, -1, 'fc'); fish(470, 120, 46, 24, 1, 'fa'); fish(80, 390, 38, 20, 1, 'fb'); fish(520, 400, 36, 18, -1, 'fc');
  [[540, 470, 5], [546, 452, 4], [538, 436, 3], [330, 90, 5], [336, 74, 4], [328, 60, 3], [200, 360, 4], [205, 346, 3]].forEach(([x, y, s]) => S.c(x, y, s, 'bubble'));
  void r;
  return S.done();
}

const SCENES = {
  owl: { name: 'Owl at night', make: owl },
  koi: { name: 'Koi pond', make: koi },
  balloons: { name: 'Hot air balloons', make: balloons },
  tea: { name: 'Tea party', make: tea },
  treehouse: { name: 'Treehouse', make: treehouse },
  reef: { name: 'Coral reef', make: reef }
};
// Listed right after the first set of scenes, before the patterns.
const ids = Object.keys(SCENES);
for (const k of ids) { const p = SCENES[k], m = p.make(); CT.PICS[k] = { name: p.name, make: p.make, regs: m.regs, deco: m.deco }; }
CT.PIC_IDS.splice(CT.PIC_IDS.indexOf('shelf') + 1, 0, ...ids);
})();
