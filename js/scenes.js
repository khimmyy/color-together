// Illustrated scene pages. Like pages.js, every shape is built from code with a
// fixed seed, so both players get the same page. Shapes are listed back to front:
// a later shape covers the ones under it, and only the edges you can see are drawn.
// A shape's position in its list is its id: never reorder or edit a published scene,
// or saved artwork will stop lining up. Add new scenes at the end of SCENES.
(function () {
'use strict';
const CT = window.CT, TAU = Math.PI * 2, f = CT.fmtNum, pt = CT.fmtPt;
const poly = ps => 'M' + ps.map(pt).join('L') + 'Z';
const P = (r, a, cx, cy) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const mirror = ps => ps.map(p => [600 - p[0], p[1]]);

// ---------- shape helpers ----------
function Scene() {
  const R = [], D = [];
  return {
    d(d, g) { R.push({ d, g }); },
    p(ps, g) { R.push({ d: poly(ps), g }); },
    c(x, y, r, g) { R.push({ c: [x, y, r], g }); },
    line(d) { D.push(d); },
    done() { return { regs: R, deco: D }; }
  };
}
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const rr = (x, y, w, h, r) => `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${r} ${r} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${r} ${r} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${r} ${r} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${r} ${r} 0 0 1 ${f(x + r)} ${f(y)}Z`;
const ell = (cx, cy, rx, ry, deg = 0) => {
  const a = deg * Math.PI / 180, p1 = [cx + rx * Math.cos(a), cy + rx * Math.sin(a)], p2 = [cx - rx * Math.cos(a), cy - rx * Math.sin(a)];
  return `M${pt(p1)}A${f(rx)} ${f(ry)} ${f(deg)} 0 1 ${pt(p2)}A${f(rx)} ${f(ry)} ${f(deg)} 0 1 ${pt(p1)}Z`;
};
const ellPts = (cx, cy, rx, ry, deg = 0, n = 48) => { const a = deg * Math.PI / 180; return Array.from({ length: n }, (_, i) => { const t = i / n * TAU, x = rx * Math.cos(t), y = ry * Math.sin(t); return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]; }); };
function sector(cx, cy, r1, r2, a1, a2) {
  const L = a2 - a1 > Math.PI ? 1 : 0;
  return r1 <= 0
    ? `M${pt([cx, cy])}L${pt(P(r2, a1, cx, cy))}A${r2} ${r2} 0 ${L} 1 ${pt(P(r2, a2, cx, cy))}Z`
    : `M${pt(P(r2, a1, cx, cy))}A${r2} ${r2} 0 ${L} 1 ${pt(P(r2, a2, cx, cy))}L${pt(P(r1, a2, cx, cy))}A${r1} ${r1} 0 ${L} 0 ${pt(P(r1, a1, cx, cy))}Z`;
}
// Clip a polygon to a convex polygon (for patterns inside a shape).
function halfClip(ps, nx, ny, c) {
  const out = [];
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i], b = ps[(i + 1) % ps.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
    if (da <= 0) out.push(a);
    if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function inside(ps, convex) {
  const cx = convex.reduce((s, p) => s + p[0], 0) / convex.length, cy = convex.reduce((s, p) => s + p[1], 0) / convex.length;
  for (let i = 0; i < convex.length && ps.length > 2; i++) {
    const a = convex[i], b = convex[(i + 1) % convex.length];
    let nx = b[1] - a[1], ny = a[0] - b[0], c = nx * a[0] + ny * a[1];
    if (nx * cx + ny * cy > c) { nx = -nx; ny = -ny; c = -c; }
    ps = halfClip(ps, nx, ny, c);
  }
  return ps;
}
const area = ps => Math.abs(ps.reduce((s, p, i) => { const q = ps[(i + 1) % ps.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
function pattern(S, convex, cells, g) { cells.forEach((c, i) => { const q = inside(c, convex); if (q.length > 2 && area(q) > 6) S.p(q, typeof g === 'function' ? g(i) : g); }); }
const rot = (ps, deg, cx, cy) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return ps.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
const grid = (x0, y0, x1, y1, w, h, offset = 0) => { const out = []; let row = 0; for (let y = y0; y < y1; y += h, row++) for (let x = x0 - (row % 2 ? offset : 0); x < x1; x += w) out.push(rect(x, y, w, h)); return out; };

// A leaf from base (x, y) pointing at angle ang. half: 0 whole, 1 or -1 one side of the midrib.
function leaf(x, y, len, w, ang, half = 0) {
  const u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]], at = (t, k) => [x + u[0] * len * t + n[0] * w * k, y + u[1] * len * t + n[1] * w * k];
  const tip = at(1, 0), base = [x, y];
  const side = k => `C${pt(at(.2, k))} ${pt(at(.65, k * 1.05))} ${pt(tip)}`;
  if (!half) return `M${pt(base)}${side(1)}C${pt(at(.65, -1.05))} ${pt(at(.2, -1))} ${pt(base)}Z`;
  return `M${pt(base)}${side(half)}Z`;
}
function leafPair(S, x, y, len, w, ang, g) { S.d(leaf(x, y, len, w, ang, 1), g + 'a'); S.d(leaf(x, y, len, w, ang, -1), g + 'b'); }
function flower(S, cx, cy, r, n, turn, g, layers = 2) {
  for (let l = 0; l < layers; l++) {
    const rr2 = r * (1 - l * .32), off = turn + (l % 2 ? Math.PI / n : 0);
    for (let i = 0; i < n; i++) S.d(leaf(cx, cy, rr2, rr2 * (l ? .3 : .36), off + i * TAU / n), g + 'p' + l);
  }
  S.c(cx, cy, r * .26, g + 'c');
  if (r > 18) for (let i = 0; i < 8; i++) { const p = P(r * .17, i * TAU / 8, cx, cy); S.c(p[0], p[1], r * .035 + .8, g + 'd'); }
}
function cloud(cx, cy, w, h) {
  const x0 = cx - w / 2, b = cy + h / 2, pts = [[x0, b], [x0 + w * .1, cy + h * .05], [x0 + w * .3, cy - h * .3], [x0 + w * .58, cy - h * .5], [x0 + w * .82, cy - h * .12], [x0 + w, b]];
  let d = 'M' + pt(pts[0]);
  for (let i = 1; i < pts.length; i++) { const c = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * .56; d += `A${f(c)} ${f(c)} 0 0 1 ${pt(pts[i])}`; }
  return d + 'Z';
}
const star = (cx, cy, ro, ri, n, turn = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => P(i % 2 ? ri : ro, turn + i * Math.PI / n, cx, cy));
const heart = (x, y, s) => `M${f(x)} ${f(y + s * .9)}C${f(x - s * 1.3)} ${f(y + s * .1)} ${f(x - s * .7)} ${f(y - s * .9)} ${f(x)} ${f(y - s * .3)}C${f(x + s * .7)} ${f(y - s * .9)} ${f(x + s * 1.3)} ${f(y + s * .1)} ${f(x)} ${f(y + s * .9)}Z`;
function blade(x, y, h, lean, w = 3) { return `M${f(x - w)} ${f(y)}Q${f(x + lean * .25)} ${f(y - h * .55)} ${f(x + lean)} ${f(y - h)}Q${f(x + lean * .25 + w * .6)} ${f(y - h * .5)} ${f(x + w)} ${f(y)}Z`; }
function tuft(S, x, y, h, n, r, g) { for (let i = 0; i < n; i++) S.d(blade(x + (i - n / 2) * 5, y, h * (.6 + r() * .5), (i - n / 2) * 6 + (r() - .5) * 8), g); }
// Points along an arch (vertical sides, round top), for doors and windows.
function arch(cx, cy, r, yb, x1 = cx - r, x2 = cx + r) {
  const yA = x => cy - Math.sqrt(Math.max(0, r * r - (x - cx) * (x - cx))), out = [[x1, yb]];
  for (let i = 0; i <= 12; i++) { const x = x1 + (x2 - x1) * i / 12; out.push([x, yA(x)]); }
  out.push([x2, yb]);
  return out;
}
// A tapering band along a quadratic curve, cut into segments.
function band(a, c, b, w0, w1, n) {
  const at = t => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
  const L = [], R = [], S = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = at(t), q = at(Math.min(1, t + .01)), o = at(Math.max(0, t - .01)), dx = q[0] - o[0], dy = q[1] - o[1], m = Math.hypot(dx, dy) || 1, w = w0 + (w1 - w0) * t;
    L.push([p[0] - dy / m * w, p[1] + dx / m * w]); R.push([p[0] + dy / m * w, p[1] - dx / m * w]); S.push({ p, n: [-dy / m, dx / m], w });
  }
  return { L, R, S, segs: Array.from({ length: n }, (_, i) => [L[i], L[i + 1], R[i + 1], R[i]]), outline: L.concat(R.slice().reverse()) };
}
// A thin stem (a fillable shape, drawn before what grows on it).
function stem(S, a, c, b, w, g = 'stem') { S.p(band(a, c, b, w, w * .6, 10).outline, g); }
function pine(S, x, yb, h, w, g) {
  S.p(rect(x - 5, yb - h * .2, 10, h * .2), g + 't');
  for (let k = 0; k < 4; k++) { const y = yb - h * .15 - k * h * .2, ww = w * (1 - k * .2); S.p([[x - ww, y], [x, y - h * .38], [x + ww, y]], g + k); }
}

// ---------- 1. Mushroom cottage ----------
function cottage() {
  const S = Scene(), r = rng(31);
  S.p(rect(0, 0, 600, 600), 'sky');
  for (let i = 0; i < 18; i++) { const a = i * TAU / 18; S.p([P(58, a - .1, 92, 92), P(86 + (i % 2) * 12, a, 92, 92), P(58, a + .1, 92, 92)], 'ray' + (i % 2)); }
  S.c(92, 92, 52, 'sun'); S.c(92, 92, 38, 'sun2');
  S.d(cloud(290, 70, 140, 52), 'cloud'); S.d(cloud(505, 55, 120, 44), 'cloud'); S.d(cloud(200, 175, 86, 32), 'cloud');
  S.d('M0 395C90 330 190 330 285 375C370 325 480 300 600 350V600H0Z', 'hill1');
  [[38, 352, 1], [545, 330, 1.1], [470, 345, .8]].forEach(([x, y, k]) => { S.p(rect(x - 4 * k, y, 8 * k, 30 * k), 'trunk'); S.c(x - 12 * k, y - 4 * k, 15 * k, 'tree'); S.c(x + 12 * k, y - 6 * k, 15 * k, 'tree'); S.c(x, y - 20 * k, 18 * k, 'tree'); });
  S.d('M0 450C120 405 220 412 300 440C400 410 500 402 600 432V600H0Z', 'hill2');
  S.d('M0 478C150 462 450 462 600 478V600H0Z', 'ground');
  // stem with stones
  const hw = y => 58 + (y - 300) / 188 * 27;
  S.d('M215 488C228 430 238 360 242 300H358C362 360 372 430 385 488C330 500 270 500 215 488Z', 'stem');
  const stones = []; let guard = 0;
  while (stones.length < 22 && guard++ < 3000) {
    const y = 360 + r() * 120, x = 300 + (r() * 2 - 1) * (hw(y) - 14), rx = 7 + r() * 6;
    if (stones.every(s => Math.hypot(s[0] - x, s[1] - y) > rx + s[2] + 5)) stones.push([x, y, rx]);
  }
  stones.forEach(([x, y, rx]) => S.d(ell(x, y, rx, rx * .62, (r() - .5) * 20), 'stone'));
  // gills under the cap, then the cap with spots
  for (let i = 0; i < 30; i++) { const a1 = i / 30 * Math.PI, a2 = (i + 1) / 30 * Math.PI, ps = [[300, 318]]; for (let k = 0; k <= 3; k++) { const a = a1 + (a2 - a1) * k / 3; ps.push([300 + 176 * Math.cos(a), 318 + 48 * Math.sin(a)]); } S.p(ps, 'gill' + (i % 2)); }
  S.d('M112 322C108 175 222 100 300 100C378 100 492 175 488 322C430 352 170 352 112 322Z', 'cap');
  S.p([[392, 152], [424, 140], [440, 196], [408, 206]], 'chim');
  const A = [392, 152], B = [424, 140], C2 = [440, 196], D2 = [408, 206];
  for (let k = 0; k < 3; k++) S.p([lerp(A, D2, k / 3), lerp(B, C2, k / 3), lerp(B, C2, (k + 1) / 3), lerp(A, D2, (k + 1) / 3)], 'brick' + (k % 2));
  S.p([[386, 140], [428, 126], [432, 140], [390, 155]], 'chimtop');
  [[430, 108, 11], [442, 82, 14], [436, 50, 17]].forEach(([x, y, s]) => S.d(ell(x, y, s, s * .8), 'smoke'));
  const spots = []; guard = 0;
  while (spots.length < 15 && guard++ < 4000) {
    const s = 10 + r() * 17, x = 300 + (r() * 2 - 1) * 175, y = 120 + r() * 190, dx = (x - 300) / 176, dy = (y - 322) / 220;
    if (Math.hypot(dx, dy) + s / 150 < .93 && y < 300 && !(x > 375 && x < 450 && y < 215) && spots.every(q => Math.hypot(q[0] - x, q[1] - y) > s + q[2] + 9)) spots.push([x, y, s]);
  }
  spots.forEach(([x, y, s], i) => { S.c(x, y, s, 'spot'); if (i % 2 === 0) S.c(x, y, s * .5, 'spot2'); });
  // round windows, door and step
  [[252, 390, 18], [350, 378, 16]].forEach(([x, y, s]) => {
    S.c(x, y, s, 'wframe');
    for (let k = 0; k < 4; k++) S.d(sector(x, y, 2.5, s - 4, k * TAU / 4 + .12, (k + 1) * TAU / 4 - .12), 'pane');
    S.d(rr(x - s - 4, y + s - 2, s * 2 + 8, 7, 3), 'sill');
  });
  S.p(arch(300, 422, 34, 490), 'dframe');
  for (let k = 0; k < 3; k++) S.p(arch(300, 424, 27, 490, 273 + k * 18, 291 + k * 18), 'plank' + (k % 2));
  S.c(300, 432, 8, 'dwin'); S.c(300, 432, 4.5, 'dwin2'); S.c(318, 462, 3.5, 'knob');
  S.d(ell(300, 494, 48, 9), 'step');
  // lantern by the door
  S.line('M228 420Q212 420 212 432');
  S.p([[203, 432], [221, 432], [224, 456], [200, 456]], 'lantern'); S.p([[207, 438], [217, 438], [219, 452], [205, 452]], 'flame');
  S.p([[200, 428], [224, 428], [218, 432], [206, 432]], 'lcap');
  // stepping stones
  [[300, 516, 22, 6], [282, 536, 27, 8], [318, 560, 33, 10], [292, 589, 40, 12]].forEach(([x, y, a, b]) => S.d(ell(x, y, a, b), 'path'));
  // butterfly
  S.d(ell(510, 262, 15, 10, -35), 'bw1'); S.d(ell(534, 262, 15, 10, 35), 'bw1'); S.d(ell(514, 278, 10, 7, 30), 'bw2'); S.d(ell(530, 278, 10, 7, -30), 'bw2'); S.d(ell(522, 270, 3, 13), 'bbody');
  S.line('M521 258Q516 246 510 244'); S.line('M523 258Q528 246 534 244');
  // garden: flowers with leaves, then grass
  [[60, 520, 22, 6, 'fa'], [120, 548, 18, 8, 'fb'], [170, 510, 15, 5, 'fc'], [440, 515, 17, 8, 'fb'], [495, 545, 22, 6, 'fa'], [555, 505, 16, 5, 'fc'], [40, 585, 14, 7, 'fc'], [560, 585, 15, 7, 'fc']].forEach(([x, y, s, n, g], i) => {
    stem(S, [x, y], [x + 6, y + 40], [x, y + 80], 2.2);
    leafPair(S, x + 3, y + 40, 26, 9, -.5 - (i % 2) * .3, 'leaf'); leafPair(S, x + 2, y + 52, 24, 8, Math.PI + .5, 'leaf');
    flower(S, x, y, s, n, i * .4, g);
  });
  for (let i = 0; i < 14; i++) tuft(S, 20 + i * 44 + r() * 14, 600, 30 + r() * 16, 5, r, 'grass' + (i % 2));
  return S.done();
}

// ---------- 2. Reading nook ----------
function nook() {
  const S = Scene(), r = rng(7);
  for (let i = 0; i < 12; i++) S.p(rect(i * 50, 0, 50, 470), 'wall' + (i % 2));
  for (let i = 1; i < 12; i += 2) for (let y = 40; y < 470; y += 60) S.p([[i * 50 + 25, y - 8], [i * 50 + 32, y], [i * 50 + 25, y + 8], [i * 50 + 18, y]], 'wd');
  S.p(rect(0, 462, 600, 10), 'skirt');
  for (let y = 472, row = 0; y < 600; y += 26, row++) { let x = -r() * 80; while (x < 600) { const w = 90 + r() * 90; S.p(rect(x, y, w, 26), 'floor' + ((row + Math.round(x)) % 2 ? 0 : 1)); x += w; } }
  // rug
  S.d(ell(300, 556, 238, 46), 'rug0'); S.d(ell(300, 556, 214, 38), 'rug1'); S.d(ell(300, 556, 186, 30), 'rug2');
  const rugIn = ellPts(300, 556, 160, 24);
  pattern(S, rugIn, Array.from({ length: 26 }, (_, i) => { const x = 140 + i * 13; return [[x, 556 - 26], [x + 13, 556], [x, 556 + 26], [x - 13, 556]]; }), i => 'rd' + (i % 2));
  for (let i = 0; i < 9; i++) { S.line(`M${62 - i * .2} ${540 + i * 4}l-12 0`); S.line(`M${538} ${540 + i * 4}l12 0`); }
  // window with fan panes
  S.p(arch(300, 190, 128, 384), 'frame');
  S.p(arch(300, 190, 112, 372), 'mull');
  S.d(sector(300, 190, 0, 28, Math.PI, TAU), 'hub');
  for (let k = 0; k < 5; k++) S.d(sector(300, 190, 36, 104, Math.PI + k * Math.PI / 5 + .035, Math.PI + (k + 1) * Math.PI / 5 - .035), 'fan');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) S.p(rect(196 + i * 70, 198 + j * 58, 64, 52), 'pane');
  S.c(246, 140, 13, 'moon'); S.c(253, 135, 11, 'fan');
  [[352, 128, 6], [330, 150, 4], [228, 230, 5], [372, 222, 4], [300, 120, 3.5]].forEach(([x, y, s]) => S.p(star(x, y, s, s * .38, 4), 'star'));
  // curtains, rod
  S.p(rect(128, 50, 344, 8), 'rod'); S.c(126, 54, 8, 'fin'); S.c(474, 54, 8, 'fin');
  const curtain = (side) => {
    for (let k = 0; k < 4; k++) {
      const xs = [138 + k * 20, 158 + k * 20], tie = [140 + k * 8, 148 + k * 8], bot = [122 + k * 26, 148 + k * 26];
      let d = `M${xs[0]} 58C${xs[0]} 160 ${tie[0]} 200 ${tie[0]} 262C${tie[0]} 330 ${bot[0]} 380 ${bot[0]} 440L${bot[1]} 440C${bot[1]} 380 ${tie[1]} 330 ${tie[1]} 262C${tie[1]} 200 ${xs[1]} 160 ${xs[1]} 58Z`;
      if (side < 0) d = d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (m, x, y) => `${600 - x} ${y}`);
      S.d(d, 'cur' + (k % 2));
    }
    const x = side > 0 ? 160 : 440;
    S.d(ell(x, 262, 26, 9), 'tie');
  };
  curtain(1); curtain(-1);
  // window seat
  S.p(rect(158, 414, 284, 56), 'seat');
  for (let k = 0; k < 3; k++) S.d(rr(170 + k * 90, 424, 80, 36, 5), 'panel');
  S.d(rr(146, 380, 308, 36, 12), 'cush');
  // pillows
  const pillow = (cx, cy, deg, kind) => {
    const body = rot(ellPts(cx, cy, 40, 34, 0, 40), deg, cx, cy);
    S.p(body, 'pil' + kind);
    const cells = kind === 0
      ? grid(cx - 60, cy - 60, cx + 60, cy + 60, 12, 12).map(c => rot(c, deg, cx, cy))
      : Array.from({ length: 10 }, (_, i) => rot(rect(cx - 60 + i * 12, cy - 60, 6, 120), deg, cx, cy));
    const inner = rot(ellPts(cx, cy, 32, 26, 0, 40), deg, cx, cy);
    if (kind === 0) pattern(S, inner, cells, i => 'chk' + ((i + Math.floor(i / 10)) % 2));
    else pattern(S, inner, cells, 'str');
  };
  pillow(196, 360, -12, 0); pillow(404, 362, 10, 1);
  // sleeping cat
  S.d(`M352 382C380 384 392 368 380 356C374 350 366 356 372 362`, 'tail');
  S.d(ell(306, 362, 52, 22), 'cat');
  [[296, 346, 14, 4, -80], [316, 346, 14, 4, -90], [336, 350, 12, 4, -100]].forEach(([x, y, l, w, a]) => S.d(leaf(x, y, l, w, a * Math.PI / 180), 'tabby'));
  S.p([[246, 338], [252, 318], [262, 334]], 'ear'); S.p([[268, 334], [280, 318], [282, 340]], 'ear');
  S.p([[251, 335], [253, 325], [259, 333]], 'ear2'); S.p([[271, 334], [278, 325], [279, 337]], 'ear2');
  S.c(264, 352, 21, 'cathead');
  S.d(`M346 380C350 390 320 392 296 386C280 382 270 378 262 372C290 380 330 382 346 380Z`, 'paws');
  S.line('M252 350Q256 354 260 350'); S.line('M268 350Q272 354 276 350'); S.p([[261, 358], [267, 358], [264, 362]], 'nose');
  S.line('M256 362L238 360'); S.line('M256 365L240 368'); S.line('M272 362L290 360'); S.line('M272 365L288 368');
  // bookshelf on the right
  S.p(rect(492, 100, 108, 372), 'shelf'); S.p(rect(504, 112, 96, 350), 'shelfback');
  [[112, 190], [200, 280], [290, 370], [380, 462]].forEach(([y0, y1], k) => {
    let x = 506;
    while (x < 590) {
      const w = 9 + r() * 9, h = (y1 - y0) * (.62 + r() * .32);
      if (r() < .12 && x > 520) { S.p(rot(rect(x, y1 - h, w, h), 14, x, y1), 'book' + (k % 3)); x += w + 12; continue; }
      S.p(rect(x, y1 - h, w, h), 'book' + ((k + Math.round(x)) % 3)); S.p(rect(x, y1 - h + 8, w, 6), 'bband');
      x += w + .5;
    }
    if (k < 3) S.p(rect(492, y1, 108, 10), 'board');
  });
  // plant on the left
  S.p([[30, 470], [100, 470], [110, 400], [20, 400]], 'pot'); S.p(rect(14, 392, 102, 14), 'potrim');
  pattern(S, [[30, 470], [100, 470], [110, 406], [20, 406]], Array.from({ length: 8 }, (_, i) => [[10 + i * 16, 406], [18 + i * 16, 438], [26 + i * 16, 406]]), 'potz');
  [[60, 395, 150, -1.9], [70, 395, 170, -1.45], [55, 395, 130, -2.4], [75, 395, 120, -1.0], [65, 395, 100, -1.7]].forEach(([x, y, l, a], i) => leafPair(S, x, y, l, l * .3, a, 'pl' + (i % 2)));
  // string lights
  S.line('M0 18Q150 74 300 30Q450 74 600 18');
  for (let i = 1; i < 12; i++) {
    const t = (i % 6) / 6, seg = i < 6 ? [[0, 18], [150, 74], [300, 30]] : [[300, 30], [450, 74], [600, 18]];
    if (i === 6) continue;
    const x = (1 - t) ** 2 * seg[0][0] + 2 * (1 - t) * t * seg[1][0] + t * t * seg[2][0], y = (1 - t) ** 2 * seg[0][1] + 2 * (1 - t) * t * seg[1][1] + t * t * seg[2][1];
    S.p(rect(x - 3, y, 6, 5), 'bcap'); S.d(ell(x, y + 12, 5, 8), 'bulb' + (i % 3));
  }
  // books and a mug on the floor
  [[86, 528, 90, 14, -2], [92, 514, 80, 14, 3], [84, 500, 86, 13, -1]].forEach(([x, y, w, h, d], i) => { S.p(rot(rect(x, y, w, h), d, x + w / 2, y + h / 2), 'fb' + i); S.p(rot(rect(x + w - 10, y, 5, h), d, x + w / 2, y + h / 2), 'fbs'); });
  S.d('M150 470C164 470 164 488 150 490', 'mugh'); S.d(rr(118, 462, 32, 38, 5), 'mug'); S.d(ell(134, 464, 16, 4), 'tea');
  S.line('M128 452Q122 442 130 434Q138 426 132 416'); S.line('M140 452Q134 444 142 436');
  return S.done();
}

// ---------- 3. Fox in the woods ----------
function fox() {
  const S = Scene(), r = rng(53);
  S.p(rect(0, 0, 600, 600), 'sky');
  const stars = []; let guard = 0;
  while (stars.length < 26 && guard++ < 3000) { const x = 15 + r() * 570, y = 15 + r() * 300, s = 4 + r() * 6; if (Math.hypot(x - 300, y - 170) > 125 && stars.every(q => Math.hypot(q[0] - x, q[1] - y) > 34)) stars.push([x, y, s]); }
  stars.forEach(([x, y, s], i) => S.p(star(x, y, s, s * .42, i % 3 ? 5 : 4), 'star' + (i % 2)));
  S.c(300, 170, 112, 'halo'); S.c(300, 170, 96, 'moon');
  [[250, 120, 14], [345, 110, 10], [365, 205, 16], [228, 210, 9], [318, 245, 8]].forEach(([x, y, s]) => S.c(x, y, s, 'crater'));
  [[40, 470, 210, 46], [112, 480, 260, 56], [190, 475, 170, 40], [560, 470, 220, 46], [488, 480, 250, 54], [410, 476, 160, 38]].forEach(([x, y, h, w], i) => pine(S, x, y, h, w, 'pine' + (i % 2)));
  S.d('M0 440C150 410 450 410 600 440V600H0Z', 'hill');
  [[20, 446, 30], [70, 440, 24], [150, 436, 28], [212, 442, 20], [390, 442, 20], [450, 436, 28], [530, 440, 24], [585, 446, 30]].forEach(([x, y, s], i) => { S.c(x - s * .6, y + 4, s * .7, 'bush' + (i % 2)); S.c(x + s * .6, y + 4, s * .7, 'bush' + (i % 2)); S.c(x, y - s * .2, s * .8, 'bush' + (i % 2)); S.c(x - s * .2, y - s * .1, s * .14, 'berry'); S.c(x + s * .3, y + s * .2, s * .12, 'berry'); });
  S.d('M0 520C160 500 440 500 600 520V600H0Z', 'ground');
  // tail behind the body
  S.d('M350 470C450 480 520 420 488 330C474 296 432 290 420 324C446 382 420 438 350 440Z', 'tail');
  S.d('M488 330C474 296 432 290 420 324C428 340 452 352 488 330Z', 'tailtip');
  // body, chest, legs
  S.d('M256 292C232 360 220 430 236 478C270 492 330 492 364 478C380 430 368 360 344 292Z', 'body');
  [[250, 400, 22, 5, -1.2], [254, 430, 22, 5, -1.1], [346, 400, 22, 5, -1.95], [342, 430, 22, 5, -2.05]].forEach(([x, y, l, w, a]) => S.d(leaf(x, y, l, w, a), 'fur'));
  S.p([[262, 288], [338, 288], [334, 344], [317, 332], [300, 356], [283, 332], [266, 344]], 'chest');
  S.d(rr(270, 380, 24, 104, 10), 'leg'); S.d(rr(306, 380, 24, 104, 10), 'leg');
  S.d(ell(280, 484, 18, 9), 'paw'); S.d(ell(320, 484, 18, 9), 'paw');
  // head facets (left side, then mirrored)
  const L = {
    earO: [[240, 160], [274, 212], [233, 240]], earI: [[245, 178], [264, 211], [239, 231]],
    brow: [[274, 212], [300, 204], [300, 262]], cheek: [[233, 240], [274, 212], [300, 262], [268, 270]],
    ruff: [[233, 240], [268, 270], [284, 302], [218, 286]], muz: [[268, 270], [300, 262], [300, 318], [284, 302]]
  };
  for (const k of ['earO', 'earI', 'brow', 'cheek', 'ruff', 'muz']) { S.p(L[k], k); S.p(mirror(L[k]), k); }
  S.p([[300, 204], [289, 222], [300, 262], [311, 222]], 'blaze');
  [[278, 248], [322, 248]].forEach(([x, y], i) => { S.d(leaf(x - 12 * (i ? -1 : 1), y + 2, 24, 6, i ? Math.PI + .12 : -.12), 'eye'); S.c(x, y + 1, 3.6, 'pupil'); });
  S.p([[289, 306], [311, 306], [300, 320]], 'nose');
  // ferns and mushrooms
  const fern = (x, y, h, lean, g) => {
    const a = [x, y], b = [x + lean, y - h], c = [x + lean * .2, y - h * .6];
    stem(S, a, c, b, 2.4, 'frond');
    for (let i = 1; i < 10; i++) {
      const t = i / 10, p = [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]], l = 26 * (1 - t) + 6;
      S.d(leaf(p[0], p[1], l, l * .28, -Math.PI / 2 - 1.1 + lean / 300), g); S.d(leaf(p[0], p[1], l, l * .28, -Math.PI / 2 + 1.1 + lean / 300), g);
    }
  };
  fern(70, 600, 170, -30, 'fern0'); fern(130, 600, 130, 20, 'fern1'); fern(530, 600, 170, 30, 'fern0'); fern(470, 600, 130, -20, 'fern1');
  const shroom = (x, y, s, g) => {
    S.d(rr(x - s * .22, y - s * .9, s * .44, s * .9, s * .15), 'mstem');
    S.d(`M${x - s} ${y - s * .8}C${x - s} ${y - s * 1.9} ${x + s} ${y - s * 1.9} ${x + s} ${y - s * .8}Q${x} ${y - s * .55} ${x - s} ${y - s * .8}Z`, g);
    [[-.5, -1.1, .14], [.1, -1.35, .17], [.55, -1.05, .12]].forEach(([dx, dy, k]) => S.c(x + dx * s, y + dy * s, s * k, 'mdot'));
  };
  shroom(180, 560, 34, 'mcap0'); shroom(218, 572, 22, 'mcap1'); shroom(410, 566, 30, 'mcap1'); shroom(380, 578, 18, 'mcap0');
  [[150, 590], [450, 592], [300, 560]].forEach(([x, y], i) => flower(S, x, y, 13, 5, i, 'ff', 1));
  for (let i = 0; i < 8; i++) tuft(S, 30 + i * 78 + r() * 20, 600, 26 + r() * 10, 5, r, 'grass');
  // fireflies
  [[118, 330], [470, 250], [196, 300], [436, 196], [84, 226]].forEach(([x, y]) => { S.c(x, y, 9, 'glow'); S.c(x, y, 3.5, 'fly'); });
  return S.done();
}

// ---------- 4. Little dragon ----------
function dragon() {
  const S = Scene(), r = rng(77);
  S.p(rect(0, 0, 600, 600), 'sky');
  for (let i = 0; i < 14; i++) { const a = i * TAU / 14; S.p([P(52, a - .13, 520, 80), P(84, a, 520, 80), P(52, a + .13, 520, 80)], 'ray' + (i % 2)); }
  S.c(520, 80, 46, 'sun');
  S.d(cloud(110, 80, 130, 50), 'cloud'); S.d(cloud(330, 60, 110, 40), 'cloud'); S.d(cloud(470, 200, 90, 34), 'cloud');
  S.line('M180 140q10-10 20 0q10-10 20 0'); S.line('M240 170q8-8 16 0q8-8 16 0'); S.line('M60 200q8-8 16 0q8-8 16 0');
  S.d('M0 470C200 430 400 430 600 470V600H0Z', 'hill');
  // big leaves behind
  [[60, 500, 150, -1.25], [100, 500, 120, -.8], [30, 520, 110, -1.7], [540, 500, 150, -1.9], [500, 500, 120, -2.35], [570, 520, 110, -1.45]].forEach(([x, y, l, a], i) => leafPair(S, x, y, l, l * .32, a, 'bl' + (i % 2)));
  // tail with spikes and bands
  const tail = band([360, 460], [520, 520], [520, 380], 30, 7, 10);
  tail.S.forEach((s, i) => { if (i % 2 || i === 0 || i === 10) return; const p = s.p, n = s.n, w = s.w; S.p([[p[0] + n[0] * (w - 2) - n[1] * 9, p[1] + n[1] * (w - 2) + n[0] * 9], [p[0] + n[0] * (w + 20), p[1] + n[1] * (w + 20)], [p[0] + n[0] * (w - 2) + n[1] * 9, p[1] + n[1] * (w - 2) - n[0] * 9]], 'spike'); });
  tail.segs.forEach((q, i) => S.p(q, 'tail' + (i % 2)));
  S.d(heart(520, 362, 20), 'tip');
  // back spikes, wing
  for (let i = 0; i < 9; i++) { const a = -2.1 + i * .3; S.p([P(104, a - .13, 300, 330), P(134, a, 300, 330), P(104, a + .13, 300, 330)], 'spike'); }
  const wb = [212, 330], tips = [[100, 250], [118, 196], [160, 168], [208, 170]];
  for (let i = 0; i < 3; i++) { const v = lerp(lerp(tips[i], tips[i + 1], .5), wb, .28); S.p([wb, tips[i], v, tips[i + 1]], 'wing' + (i % 2)); }
  S.p([wb, [208, 170], [236, 236]], 'wing1');
  // body, belly bands, spots
  S.d(ell(300, 392, 94, 100), 'body');
  const bellyP = ellPts(300, 410, 56, 76, 0, 40);
  const spots = []; let guard = 0;
  while (spots.length < 9 && guard++ < 3000) { const s = 6 + r() * 9, a = r() * TAU, k = .5 + r() * .4, x = 300 + Math.cos(a) * 94 * k, y = 392 + Math.sin(a) * 100 * k; if (Math.hypot((x - 300) / 56, (y - 410) / 76) > 1 + s / 40 && y > 330 && spots.every(q => Math.hypot(q[0] - x, q[1] - y) > s + q[2] + 6)) spots.push([x, y, s]); }
  S.p(bellyP, 'belly');
  pattern(S, bellyP, Array.from({ length: 9 }, (_, i) => rect(240, 336 + i * 17, 120, 17)), i => 'bb' + (i % 2));
  spots.forEach(([x, y, s]) => { S.c(x, y, s, 'spot'); S.c(x, y, s * .45, 'spot2'); });
  S.d(ell(244, 384, 14, 26, 30), 'arm'); S.d(ell(356, 384, 14, 26, -30), 'arm');
  [[244, 478], [356, 478]].forEach(([x, y]) => { S.d(ell(x, y, 36, 16), 'foot'); [-18, 0, 18].forEach(dx => S.c(x + dx, y + 10, 6, 'toe')); });
  // head
  const horn = (x, y, dir) => { const b = band([x, y], [x + dir * 6, y - 40], [x + dir * 36, y - 62], 12, 2, 4); b.segs.forEach((q, i) => S.p(q, 'horn' + (i % 2))); };
  horn(255, 186, -1); horn(345, 186, 1);
  S.p([[214, 216], [190, 196], [222, 232]], 'frill'); S.p([[386, 216], [410, 196], [378, 232]], 'frill');
  S.d(ell(300, 238, 92, 74), 'head');
  [[300, 182, 7], [282, 190, 5], [318, 190, 5]].forEach(([x, y, s]) => S.c(x, y, s, 'hspot'));
  S.d(ell(300, 272, 46, 28), 'snout'); S.d(ell(288, 266, 4, 3), 'nostril'); S.d(ell(312, 266, 4, 3), 'nostril');
  S.line('M282 288Q300 302 318 288');
  [[258, 228], [342, 228]].forEach(([x, y]) => { S.d(ell(x, y, 21, 25), 'eyew'); S.d(ell(x + 2, y + 4, 14, 17), 'iris'); S.c(x + 2, y + 6, 7, 'pupil'); S.c(x - 4, y - 2, 4, 'shine'); });
  S.d(ell(228, 268, 13, 7), 'blush'); S.d(ell(372, 268, 13, 7), 'blush');
  // flowers, rocks, grass
  [[160, 520, 18, 6], [440, 525, 18, 6], [90, 570, 14, 5], [520, 570, 14, 5], [250, 560, 12, 8], [360, 568, 12, 8]].forEach(([x, y, s, n], i) => flower(S, x, y, s, n, i * .5, 'f' + (i % 3)));
  S.p([[20, 600], [30, 556], [70, 545], [100, 570], [104, 600]], 'rock'); S.p([[30, 556], [70, 545], [60, 575]], 'rock2');
  for (let i = 0; i < 10; i++) tuft(S, 130 + i * 40 + r() * 10, 600, 22 + r() * 10, 4, r, 'grass');
  [[150, 300], [450, 290], [470, 150]].forEach(([x, y], i) => i === 2 ? S.p(star(x, y, 10, 4, 5), 'twinkle') : S.d(heart(x, y, 11), 'heart'));
  return S.done();
}

// ---------- 5. Corner bakery ----------
function bakery() {
  const S = Scene(), r = rng(99);
  S.p(rect(0, 0, 600, 600), 'sky');
  S.d(cloud(90, 60, 120, 44), 'cloud'); S.d(cloud(510, 50, 120, 44), 'cloud');
  S.p(rect(60, 108, 480, 434), 'wall');
  for (let y = 108, row = 0; y < 542; y += 16, row++) for (let x = 60 - (row % 2 ? 18 : 0); x < 540; x += 36) { const x1 = Math.max(60, x), x2 = Math.min(540, x + 36); if (x2 - x1 > 4) S.p(rect(x1, y, x2 - x1, Math.min(16, 542 - y)), 'brick' + ((row + Math.round(x / 36)) % 3)); }
  S.p(rect(60, 108, 18, 434), 'pil'); S.p(rect(522, 108, 18, 434), 'pil');
  S.p([[190, 92], [300, 36], [410, 92]], 'ped'); S.c(300, 70, 14, 'oculus');
  for (let k = 0; k < 4; k++) S.d(sector(300, 70, 2, 10, k * TAU / 4 + .15, (k + 1) * TAU / 4 - .15), 'opane');
  S.p(rect(46, 90, 508, 22), 'cornice');
  for (let x = 56; x < 546; x += 16) S.p(rect(x, 112, 9, 8), 'dentil');
  // sign with a croissant and wheat
  S.d(rr(150, 130, 300, 58, 12), 'sign'); S.d(rr(160, 138, 280, 42, 8), 'sign2');
  for (let k = 0; k < 5; k++) S.d(sector(300, 176, 10, 30, Math.PI + .25 + k * (Math.PI - .5) / 5, Math.PI + .25 + (k + 1) * (Math.PI - .5) / 5), 'cro' + (k % 2));
  [[200, 166, -1], [400, 166, 1]].forEach(([x, y, d]) => { stem(S, [x - d * 40, y + 6], [x - d * 5, y - 1], [x + d * 30, y - 8], 1.6); for (let i = 0; i < 5; i++) { const px = x - d * 20 + d * i * 11, py = y + 2 - i * 2.2; S.d(leaf(px, py, 13, 4, d > 0 ? -.9 : Math.PI + .9), 'wheat'); S.d(leaf(px, py, 13, 4, d > 0 ? .5 : Math.PI - .5), 'wheat'); } });
  // awning
  S.p(rect(64, 198, 472, 12), 'awrod');
  const n = 11, w = 472 / n;
  for (let i = 0; i < n; i++) { const x1 = 64 + i * w, x2 = x1 + w, b1 = x1 + (x1 - 300) * .05, b2 = x2 + (x2 - 300) * .05; S.d(`M${f(x1)} 210H${f(x2)}L${f(b2)} 252A${f((b2 - b1) / 2)} ${f((b2 - b1) / 2)} 0 0 1 ${f(b1)} 252Z`, 'aw' + (i % 2)); }
  // shop window
  S.p(rect(84, 286, 252, 192), 'wframe'); S.p(rect(96, 298, 228, 168), 'glass');
  for (let k = 0; k < 5; k++) S.p(rect(98 + k * 45.2, 300, 42, 22), 'tran');
  S.p(rect(96, 322, 228, 6), 'wbar');
  S.p(rect(96, 382, 228, 6), 'wshelf');
  // cake
  S.d(ell(150, 382, 42, 5), 'plate'); S.p(rect(118, 352, 64, 30), 'tier1'); S.p(rect(128, 334, 44, 18), 'tier2');
  const drip = (x, y, w2, g) => { let d = `M${x} ${y}H${x + w2}V${y + 6}`; const k = 5, s = w2 / k; for (let i = 0; i < k; i++) d += `Q${f(x + w2 - s * (i + .5))} ${f(y + (i % 2 ? 12 : 9))} ${f(x + w2 - s * (i + 1))} ${f(y + 6)}`; S.d(d + 'Z', g); };
  drip(118, 352, 64, 'icing'); drip(128, 334, 44, 'icing'); S.c(150, 329, 5, 'cherry');
  // cupcakes
  [215, 255, 295].forEach((x, i) => {
    const wr = [[x - 13, 382], [x + 13, 382], [x + 16, 360], [x - 16, 360]];
    for (let k = 0; k < 4; k++) S.p([lerp(wr[0], wr[1], k / 4), lerp(wr[0], wr[1], (k + 1) / 4), lerp(wr[3], wr[2], (k + 1) / 4), lerp(wr[3], wr[2], k / 4)], 'wrap' + (k % 2));
    S.d(ell(x, 356, 19, 7), 'fr' + i); S.d(ell(x, 348, 15, 6.5), 'fr' + i); S.d(ell(x, 341, 10, 5.5), 'fr' + i); S.c(x, 333, 4, 'cherry');
  });
  // bread: loaves in a basket, baguettes, croissants
  [[0, 120, 420, 26, 13, -25], [1, 138, 418, 30, 15, 10], [2, 172, 422, 26, 13, 20]].forEach(([i, x, y, a, b, d]) => { S.d(ell(x, y, a, b, d), 'loaf'); for (let k = -1; k <= 1; k++) S.d(leaf(x + k * 10 - 4, y + 4, 10, 2.5, (d - 60) * Math.PI / 180), 'score'); });
  S.d(rr(108, 428, 94, 34, 8), 'basket');
  pattern(S, rect(112, 432, 86, 26), grid(112, 432, 198, 458, 10, 7, 5), i => 'weave' + (i % 2));
  [[232, 440, -60], [250, 440, -70]].forEach(([x, y, d]) => { S.d(ell(x, y, 46, 7, d), 'bag'); for (let k = -2; k <= 2; k++) { const a = d * Math.PI / 180; S.d(ell(x + Math.cos(a) * k * 14, y + Math.sin(a) * k * 14, 5, 2, d + 50), 'score'); } });
  S.d(ell(296, 462, 30, 5), 'plate');
  [[284, 452], [306, 446]].forEach(([x, y]) => { for (let k = 0; k < 5; k++) S.d(sector(x, y + 14, 6, 17, Math.PI + .2 + k * (Math.PI - .4) / 5, Math.PI + .2 + (k + 1) * (Math.PI - .4) / 5), 'cro' + (k % 2)); });
  // door
  S.p(rect(370, 280, 124, 198), 'dframe'); S.p(rect(382, 292, 100, 186), 'door');
  S.p(arch(432, 332, 36, 378), 'dglass'); S.p(rect(430, 298, 4, 80), 'dbar'); S.p(rect(396, 346, 72, 4), 'dbar');
  S.d(rr(392, 392, 36, 74, 4), 'dpanel'); S.d(rr(436, 392, 36, 74, 4), 'dpanel'); S.c(474, 410, 4.5, 'handle');
  S.d(rr(404, 352, 56, 22, 4), 'open'); S.line('M418 352L432 336L446 352');
  S.p(rect(362, 478, 140, 10), 'step');
  // lamp
  S.p(rect(346, 300, 4, 22), 'lampb'); S.p([[338, 322], [358, 322], [362, 352], [334, 352]], 'lamp'); S.p([[342, 328], [354, 328], [356, 346], [340, 346]], 'lampg'); S.p([[334, 316], [362, 316], [354, 322], [342, 322]], 'lampc');
  // window box with flowers
  for (let i = 0; i < 8; i++) { const x = 98 + i * 32; leafPair(S, x, 480, 22, 7, -2.2 + (i % 2) * 1.2, 'wl'); }
  [[104, 462, 13], [136, 470, 11], [168, 460, 13], [200, 468, 11], [232, 460, 13], [264, 470, 11], [296, 462, 13], [326, 470, 10]].forEach(([x, y, s], i) => flower(S, x, y, s, 6, i * .3, 'bf' + (i % 2), 1));
  S.p(rect(80, 478, 260, 24), 'box'); for (let k = 0; k < 4; k++) S.p(rect(88 + k * 63, 483, 55, 14), 'boxp');
  // topiary
  S.p(rect(512, 470, 6, 40), 'stem'); for (let i = 0; i < 12; i++) { const p = P(30, i * TAU / 12, 515, 452); S.c(p[0], p[1], 10, 'topi2'); }
  S.c(515, 452, 31, 'topi');
  S.p([[494, 540], [536, 540], [542, 504], [488, 504]], 'tpot'); S.p(rect(484, 500, 62, 9), 'tpotrim');
  // sidewalk
  for (let y = 542, row = 0; y < 600; y += 29, row++) for (let x = row % 2 ? -40 : 0; x < 600; x += 80) S.p(rect(x, y, 80, 29), 'walk' + ((row + x / 80) % 2 ? 1 : 0));
  return S.done();
}

// ---------- 6. Plant shelf ----------
function shelf() {
  const S = Scene(), r = rng(41);
  for (let i = 0; i < 15; i++) S.p(rect(i * 40, 0, 40, 600), 'wall' + (i % 2));
  // hanging planter
  S.line('M560 0L534 52'); S.line('M560 0L586 52');
  for (let i = 0; i < 5; i++) { const x = 540 + (i % 2) * 7, y = 82 + i * 16; S.d(heart(x, y, 8), 'hang' + (i % 2)); }
  for (let i = 0; i < 4; i++) { const x = 580 - (i % 2) * 7, y = 82 + i * 15; S.d(heart(x, y, 8), 'hang' + (i % 2)); }
  S.d('M530 52H590L582 80Q560 90 538 80Z', 'hpot');
  // shelves
  [200, 380, 560].forEach(y => { S.p(rect(30, y, 540, 14), 'board'); [80, 520].forEach(x => S.p([[x - 6, y + 14], [x + 22, y + 14], [x - 6, y + 46]], 'bracket')); });
  // ---- top shelf (stands on y = 200)
  // snake plant
  [[100, 158, 150, -1.75], [112, 158, 170, -1.55], [124, 158, 140, -1.3], [92, 158, 110, -2.1], [130, 158, 100, -1.0]].forEach(([x, y, l, a], i) => { S.d(leaf(x, y, l, 10, a), 'snake' + (i % 2)); S.d(leaf(x, y + 2, l * .8, 4, a), 'snakeb'); });
  const sp = [[80, 200], [140, 200], [146, 158], [74, 158]];
  S.p(sp, 'pot1'); pattern(S, sp, Array.from({ length: 8 }, (_, i) => [[66 + i * 12, 172], [72 + i * 12, 184], [78 + i * 12, 172]]), 'zig');
  // books
  [[172, 12, 92, 0], [184, 14, 104, 1], [198, 10, 84, 2], [208, 16, 98, 0]].forEach(([x, w, h, k]) => { S.p(rect(x, 200 - h, w, h), 'bk' + k); S.p(rect(x, 200 - h + 10, w, 5), 'bkb'); S.p(rect(x, 200 - 20, w, 5), 'bkb'); });
  S.p(rot(rect(226, 108, 13, 92), 16, 226, 200), 'bk1');
  // jar with lid
  S.d(rr(276, 128, 52, 72, 12), 'jar'); S.d(rr(282, 116, 40, 14, 4), 'lid'); S.d(rr(284, 150, 36, 26, 4), 'label');
  [[292, 186, 6], [306, 190, 5], [316, 182, 5]].forEach(([x, y, s]) => S.c(x, y, s, 'candy'));
  // succulent bowl
  for (let l = 0; l < 3; l++) for (let i = 0; i < 9; i++) S.d(leaf(390, 172, 34 - l * 9, 9 - l * 2, Math.PI + .15 + i * (Math.PI - .3) / 8 + (l % 2) * .15), 'suc' + l);
  S.d('M352 170H428Q426 200 390 200Q354 200 352 170Z', 'bowl');
  for (let k = 0; k < 4; k++) S.d(ell(368 + k * 15, 186, 4, 4), 'bdot');
  // trailing pothos
  S.d('M456 160H520L512 200H464Z', 'pot2'); S.p(rect(452, 154, 72, 9), 'pot2rim');
  [[470, 158, -1], [505, 160, 1]].forEach(([x, y, d], vi) => {
    stem(S, [x, y], [x + d * 20, y + 100], [x + d * 8, y + 180], 1.8, 'vine');
    for (let i = 0; i < 9; i++) { const t = i / 9, px = x + d * 20 * 2 * t * (1 - t) + d * 8 * t * t, py = y + 200 * t * (1 - t) + 180 * t * t; S.d(heart(px + (i % 2 ? 7 : -7), py + 6, 8), 'pothos' + ((i + vi) % 2)); }
  });
  // ---- middle shelf (stands on y = 380)
  // cactus
  const cac = ellPts(110, 300, 28, 66, 0, 40);
  S.d(ell(76, 290, 11, 26, -20), 'cact1'); S.d(ell(146, 300, 10, 22, 20), 'cact1');
  S.p(cac, 'cact'); pattern(S, cac, [0, 1, 2, 3, 4].map(i => rect(82 + i * 11.2, 230, 11.2, 140)), i => 'rib' + (i % 2));
  flower(S, 110, 236, 12, 6, 0, 'cf', 1);
  S.p([[80, 380], [140, 380], [146, 340], [74, 340]], 'pot3'); S.p(rect(70, 334, 80, 10), 'pot3rim');
  [[92, 360], [110, 366], [128, 360], [100, 352], [120, 352]].forEach(([x, y]) => S.c(x, y, 3.5, 'pdot'));
  // monstera-style plant
  [[230, 320, 90, -1.95], [236, 320, 96, -1.2], [226, 320, 70, -2.6], [240, 320, 72, -.6], [232, 320, 84, -1.58]].forEach(([x, y, l, a], i) => leafPair(S, x, y, l, l * .42, a, 'mon' + (i % 2)));
  S.d('M196 320H268L262 380H202Z', 'pot4'); S.p(rect(192, 314, 80, 10), 'pot4rim');
  pattern(S, [[196, 324], [268, 324], [262, 380], [202, 380]], [0, 1, 2].map(i => rect(190, 334 + i * 16, 90, 8)), 'pband');
  // lantern
  S.d('M324 268Q340 248 356 268', 'lring'); S.p(rect(316, 268, 48, 10), 'ltop');
  S.p(rect(320, 278, 40, 92), 'lframe'); S.p(rect(326, 284, 28, 80), 'lglass');
  S.d(rr(333, 330, 14, 34, 3), 'candle'); S.d(leaf(340, 330, 16, 5, -Math.PI / 2), 'flame'); S.p(rect(316, 370, 48, 10), 'lbase');
  // stacked books with a mug
  [[392, 358, 110, 22, 0], [398, 338, 98, 20, 1], [388, 320, 106, 18, 2]].forEach(([x, y, w, h, k]) => { S.p(rect(x, y, w, h), 'bk' + k); S.p(rect(x + w - 16, y + 3, 12, h - 6), 'pages'); });
  S.d('M452 290C466 290 466 306 452 308', 'mugh'); S.d(rr(422, 284, 32, 36, 5), 'mug'); S.d(heart(438, 302, 6), 'mugheart');
  // ---- bottom shelf (stands on y = 560)
  const fern = (x, y, h, lean) => { const a = [x, y], c = [x + lean * .3, y - h * .7], b = [x + lean, y - h]; stem(S, a, c, b, 2.2, 'frond'); for (let i = 1; i < 9; i++) { const t = i / 9, p = [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]], l = 20 * (1 - t) + 6; S.d(leaf(p[0], p[1], l, l * .3, -Math.PI / 2 - 1.2 + lean / 200), 'fern'); S.d(leaf(p[0], p[1], l, l * .3, -Math.PI / 2 + 1.2 + lean / 200), 'fern'); } };
  fern(110, 512, 110, -70); fern(120, 512, 120, 0); fern(130, 512, 110, 70);
  S.d(rr(64, 506, 112, 54, 10), 'basket');
  pattern(S, rect(70, 512, 100, 44), grid(70, 512, 170, 556, 14, 11, 7), i => 'weave' + (i % 2));
  // three small pots: tulips, a round cactus, a daisy
  [[256, 1], [330, 2], [404, 3]].forEach(([x, k]) => {
    if (k === 1) for (let i = 0; i < 3; i++) { const tx = x - 16 + i * 16, ty = 452 - (i % 2) * 14; stem(S, [x - 6 + i * 6, 520], [(x - 6 + i * 6 + tx) / 2, (520 + ty) / 2 + 6], [tx, ty + 12], 2); S.d(`M${tx - 10} ${ty}Q${tx - 10} ${ty + 20} ${tx} ${ty + 20}Q${tx + 10} ${ty + 20} ${tx + 10} ${ty}L${tx + 5} ${ty + 6}L${tx} ${ty - 4}L${tx - 5} ${ty + 6}Z`, 'tulip' + (i % 2)); }
    if (k === 2) { const ball = ellPts(x, 496, 26, 26, 0, 36); S.p(ball, 'ball'); pattern(S, ball, [0, 1, 2, 3, 4, 5].map(i => rect(x - 26 + i * 8.7, 460, 8.7, 70)), i => 'brib' + (i % 2)); flower(S, x, 470, 9, 5, 0, 'bf', 1); }
    if (k === 3) { stem(S, [x, 520], [x + 2, 495], [x, 470], 2); leafPair(S, x, 500, 22, 7, -.6, 'dl'); leafPair(S, x, 506, 22, 7, Math.PI + .6, 'dl'); flower(S, x, 466, 22, 10, 0, 'daisy', 2); }
    S.p([[x - 26, 560], [x + 26, 560], [x + 30, 518], [x - 30, 518]], 'spot' + k); S.p(rect(x - 34, 512, 68, 9), 'srim');
  });
  // lemon jar
  S.d(rr(458, 474, 80, 86, 14), 'jar2');
  [[478, 540, 0], [506, 540, 1], [492, 512, 0], [520, 510, 1], [478, 500, 1]].forEach(([x, y, k]) => S.d(ell(x, y, 15, 11, k ? 20 : -20), 'lemon' + k));
  S.d(rr(464, 460, 68, 16, 5), 'lid2'); S.d(rr(476, 448, 44, 14, 4), 'lid3');
  return S.done();
}

const SCENES = {
  cottage: { name: 'Mushroom cottage', make: cottage },
  nook: { name: 'Reading nook', make: nook },
  fox: { name: 'Fox in the woods', make: fox },
  dragon: { name: 'Little dragon', make: dragon },
  bakery: { name: 'Corner bakery', make: bakery },
  shelf: { name: 'Plant shelf', make: shelf }
};
// Scenes are listed first in the page chooser.
const ids = Object.keys(SCENES);
for (const k of ids) { const p = SCENES[k], m = p.make(); CT.PICS[k] = { name: p.name, make: p.make, regs: m.regs, deco: m.deco }; }
CT.PIC_IDS.unshift(...ids);
})();
