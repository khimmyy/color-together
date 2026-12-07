// Coloring pages. Every page is generated from code with a fixed seed,
// so both players always get exactly the same shapes in the same order.
// A shape's position in `regs` is its id: never reorder an existing page,
// or saved artwork will no longer line up. Add new pages at the end.
(function () {
'use strict';
const TAU = Math.PI * 2, C = 300;
const f = n => n.toFixed(1), pt = p => f(p[0]) + ' ' + f(p[1]);
const P = (r, a, cx = C, cy = C) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const poly = ps => 'M' + ps.map(pt).join('L') + 'Z';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const BG = { d: 'M0 0H600V600H0Z', g: 'bg' };

function sector(r1, r2, a1, a2, cx = C, cy = C) {
  const L = a2 - a1 > Math.PI ? 1 : 0;
  return r1 <= 0
    ? `M${f(cx)} ${f(cy)}L${pt(P(r2, a1, cx, cy))}A${r2} ${r2} 0 ${L} 1 ${pt(P(r2, a2, cx, cy))}Z`
    : `M${pt(P(r2, a1, cx, cy))}A${r2} ${r2} 0 ${L} 1 ${pt(P(r2, a2, cx, cy))}L${pt(P(r1, a2, cx, cy))}A${r1} ${r1} 0 ${L} 0 ${pt(P(r1, a1, cx, cy))}Z`;
}
function shape(k, r1, r2, a, hw) {
  if (k === 'spikes') return poly([P(r1, a - hw), P(r2, a), P(r1, a + hw)]);
  if (k === 'kites') { const m = r1 + (r2 - r1) * .4; return poly([P(r1, a), P(m, a - hw), P(r2, a), P(m, a + hw)]); }
  const m = r1 + (r2 - r1) * .5;
  return `M${pt(P(r1, a))}C${pt(P(m, a - hw))} ${pt(P(r2 * .96, a - hw * .45))} ${pt(P(r2, a))}C${pt(P(r2 * .96, a + hw * .45))} ${pt(P(m, a + hw))} ${pt(P(r1, a))}Z`;
}
function mandala(ops) {
  const R = [BG];
  ops.forEach((o, oi) => {
    const [k, ...a] = o;
    if (k === 'circle') R.push({ c: [C, C, a[0]], g: oi });
    else if (k === 'band') { const [r1, r2, n, off] = a; for (let i = 0; i < n; i++) { const a1 = (i + off) * TAU / n - Math.PI / 2; R.push({ d: sector(r1, r2, a1, a1 + TAU / n), g: oi }); } }
    else if (k === 'dots') { const [r, n, s, off] = a; for (let i = 0; i < n; i++) { const p = P(r, (i + off) * TAU / n - Math.PI / 2); R.push({ c: [p[0], p[1], s], g: oi }); } }
    else {
      const [r1, r2, n, off, wf, nest = 0] = a;
      for (let l = 0; l <= nest; l++) for (let i = 0; i < n; i++) {
        const an = (i + off) * TAU / n - Math.PI / 2, hw = Math.PI / n * wf * (1 - .28 * l);
        R.push({ d: shape(k, r1 + (r2 - r1) * .16 * l, r2 - (r2 - r1) * .14 * l, an, hw), g: oi + '.' + l });
      }
    }
  });
  return { regs: R, deco: [] };
}
function clip(ps, nx, ny, c) {
  const out = [];
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i], b = ps[(i + 1) % ps.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
    if (da <= 0) out.push(a);
    if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function voronoi(sites, bound) {
  return sites.map((p, i) => {
    let ps = bound;
    for (let j = 0; j < sites.length && ps.length > 2; j++) {
      if (j === i) continue;
      const q = sites[j], dx = q[0] - p[0], dy = q[1] - p[1];
      ps = clip(ps, dx, dy, (q[0] * q[0] + q[1] * q[1] - p[0] * p[0] - p[1] * p[1]) / 2);
    }
    return ps;
  });
}
const shrink = (ps, k) => { const cx = ps.reduce((s, p) => s + p[0], 0) / ps.length, cy = ps.reduce((s, p) => s + p[1], 0) / ps.length; return ps.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]); };
const ellipse = (cx, cy, rx, ry, rot, n = 44) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, x = rx * Math.cos(t), y = ry * Math.sin(t); return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; });
const SQ = [[0, 0], [600, 0], [600, 600], [0, 600]];
function hexGrid(s, fn) {
  const w = Math.sqrt(3) * s;
  for (let row = -1; row * 1.5 * s < 640; row++) for (let col = -1; col * w < 640; col++) {
    const cx = col * w + (row & 1 ? w / 2 : 0), cy = row * 1.5 * s;
    fn(cx, cy, k => P(s, -Math.PI / 2 + k * Math.PI / 3, cx, cy));
  }
}

// ---------- the original nine ----------
function glass() {
  const r = rng(11), base = [];
  for (let i = 0; i < 18; i++) base.push([34 + Math.sqrt(r()) * 400, .05 + r() * (Math.PI / 8 - .1)]);
  const sites = [[C, C]], grp = ['c'];
  for (let k = 0; k < 8; k++) for (const m of [1, -1]) base.forEach(([rad, a], bi) => { sites.push(P(rad, k * TAU / 8 + m * a)); grp.push(bi); });
  const cells = voronoi(sites, SQ), R = [];
  cells.forEach((c, i) => { if (c.length > 2) R.push({ d: poly(c), g: 'o' + grp[i] }); });
  cells.forEach((c, i) => { if (c.length > 2) R.push({ d: poly(shrink(c, .5)), g: 'i' + grp[i] }); });
  return { regs: R, deco: [] };
}
function butterfly() {
  const r = rng(5), R = [BG];
  [[0, 150, 24], [150, 280, 36], [280, 430, 48]].forEach(([a, b, n], ri) => { for (let i = 0; i < n; i++) { const a1 = i * TAU / n; R.push({ d: sector(a, b, a1, a1 + TAU / n), g: 's' + ri }); } });
  [[395, 215, 168, 118, -.35, 62], [372, 410, 112, 92, .5, 40]].forEach(([cx, cy, rx, ry, rot, n], wi) => {
    // Keep each wing right of the body, and split fore and hind wings along one seam,
    // so no wing overlaps another.
    let bound = clip(ellipse(cx, cy, rx, ry, rot, 72), -1, 0, -320);
    bound = wi === 0 ? clip(bound, -23, 195, 52031) : clip(bound, 23, -195, -52031);
    const sites = []; let guard = 0;
    while (sites.length < n && guard++ < 5000) {
      const x = cx + (r() * 2 - 1) * rx, y = cy + (r() * 2 - 1) * ry, dx = x - cx, dy = y - cy;
      const u = dx * Math.cos(-rot) - dy * Math.sin(-rot), v = dx * Math.sin(-rot) + dy * Math.cos(-rot);
      if ((u / rx) ** 2 + (v / ry) ** 2 < .92 && sites.every(s => Math.hypot(s[0] - x, s[1] - y) > 24)) sites.push([x, y]);
    }
    const cells = voronoi(sites, bound);
    for (const k of [1, .5]) for (const side of [1, -1]) cells.forEach((c, i) => {
      if (c.length < 3) return;
      const s = k < 1 ? shrink(c, k) : c;
      R.push({ d: poly(side > 0 ? s : s.map(p => [600 - p[0], p[1]])), g: 'w' + wi + k + '-' + i });
    });
  });
  R.push({ d: poly(ellipse(300, 335, 17, 118, 0, 30)), g: 'body' });
  for (let i = 0; i < 6; i++) R.push({ d: poly(ellipse(300, 250 + i * 30, 11, 9, 0, 16)), g: 'seg' });
  R.push({ c: [300, 205, 21], g: 'head' }); R.push({ c: [222, 96, 8], g: 'tip' }); R.push({ c: [378, 96, 8], g: 'tip' });
  return { regs: R, deco: ['M294 188Q270 118 228 100', 'M306 188Q330 118 372 100'] };
}
function hex() {
  const R = [], H = [], s = 40;
  hexGrid(s, (cx, cy, v) => {
    for (let k = 0; k < 6; k++) R.push({ d: poly([[cx, cy], v(k), v(k + 1)]), g: 't' + k });
    H.push({ d: poly(Array.from({ length: 6 }, (_, k) => P(s * .42, -Math.PI / 2 + k * Math.PI / 3, cx, cy))), g: 'h' });
  });
  return { regs: R.concat(H), deco: [] };
}
function quilt() {
  const R = [], S = 75;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = i * S, y = j * S, m = S / 2, cx = x + m, cy = y + m, edge = i === 0 || j === 0 || i === 7 || j === 7, t = edge ? 3 : (i + j) % 2 ? 2 : (i % 4 < 2 ? 0 : 1);
    if (t === 3) {
      for (let k = 0; k < 3; k++) {
        const a = m - k * m / 3, b = m - (k + 1) * m / 3;
        [[[-a, -a], [a, -a], [b, -b], [-b, -b]], [[a, -a], [a, a], [b, b], [b, -b]], [[a, a], [-a, a], [-b, b], [b, b]], [[-a, a], [-a, -a], [-b, -b], [-b, b]]]
          .forEach((q, qi) => R.push({ d: poly(q.map(p => [cx + p[0], cy + p[1]])), g: 'lc' + k + qi }));
      }
      R.push({ d: poly([[cx - m / 3, cy - m / 3], [cx + m / 3, cy - m / 3], [cx + m / 3, cy + m / 3], [cx - m / 3, cy + m / 3]]), g: 'lcc' });
    } else if (t === 2) {
      const c = [[x, y], [x + S, y], [x + S, y + S], [x, y + S]], mid = [[cx, y], [x + S, cy], [cx, y + S], [x, cy]];
      c.forEach((p, k) => R.push({ d: poly([p, mid[k], mid[(k + 3) % 4]]), g: 'sq0' }));
      R.push({ d: poly(mid), g: 'sq1' });
      R.push({ d: poly([[cx - m / 2, cy - m / 2], [cx + m / 2, cy - m / 2], [cx + m / 2, cy + m / 2], [cx - m / 2, cy + m / 2]]), g: 'sq2' });
      R.push({ d: poly([[cx, cy - m / 2], [cx + m / 2, cy], [cx, cy + m / 2], [cx - m / 2, cy]]), g: 'sq3' });
      R.push({ c: [cx, cy, m / 5], g: 'sq4' });
    } else {
      for (let q = 0; q < 4; q++) {
        const qx = x + (q & 1) * m, qy = y + (q >> 1) * m, c = [[qx, qy], [qx + m, qy], [qx + m, qy + m], [qx, qy + m]], o = t === 0 ? [0, 1, 3, 2][q] : q % 3 ? 1 : 0;
        const a = c[o], b = c[(o + 1) % 4], d = c[(o + 2) % 4], e = c[(o + 3) % 4];
        R.push({ d: poly([a, b, d]), g: 'pw' + t + 'a' }); R.push({ d: poly([a, d, e]), g: 'pw' + t + 'b' });
      }
    }
  }
  return { regs: R, deco: [] };
}
function scales() {
  const R = [];
  for (let row = 21; row >= 0; row--) {
    const y = row * 30 - 10, off = row & 1 ? 30 : 0;
    for (let x = -30 + off; x <= 630; x += 60) { R.push({ c: [x, y, 30], g: 's' + (row % 3) }); R.push({ c: [x, y + 9, 15], g: 'm' + (row % 3) }); R.push({ c: [x, y + 9, 5], g: 'd' }); }
  }
  return { regs: R, deco: [] };
}

// ---------- six newer pages ----------
function starTiles() {
  const R = [], S = 100, q = Math.PI / 4;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    const x = i * S, y = j * S, cx = x + 50, cy = y + 50;
    R.push({ d: poly([[x, y], [x + S, y], [x + S, y + S], [x, y + S]]), g: 'cell' });
    for (let k = 0; k < 8; k++) R.push({ d: poly([P(25, (k - .5) * q, cx, cy), P(46, k * q, cx, cy), P(25, (k + .5) * q, cx, cy)]), g: 'sp' + (k % 2) });
    R.push({ d: poly(Array.from({ length: 8 }, (_, k) => P(25, (k + .5) * q, cx, cy))), g: 'oct' });
    R.push({ d: poly(Array.from({ length: 8 }, (_, k) => P(15, k * q, cx, cy))), g: 'oct2' });
    for (let k = 0; k < 4; k++) R.push({ d: poly([P(5, (2 * k - 1) * q, cx, cy), P(13, k * 2 * q, cx, cy), P(5, (2 * k + 1) * q, cx, cy)]), g: 'st' });
    R.push({ c: [cx, cy, 4], g: 'dot' });
  }
  for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) { const X = i * S, Y = j * S; R.push({ d: poly([[X, Y - 12], [X + 12, Y], [X, Y + 12], [X - 12, Y]]), g: 'dia' }); }
  return { regs: R, deco: [] };
}
function sunflower() {
  const R = mandala([['circle', 296], ['petals', 150, 290, 34, .5, 1.1, 0], ['petals', 150, 280, 34, 0, .9, 1], ['circle', 152]]).regs;
  const ga = Math.PI * (3 - Math.sqrt(5)), sites = [];
  for (let i = 0; i < 240; i++) sites.push(P(9.4 * Math.sqrt(i + .5), i * ga));
  voronoi(sites, ellipse(C, C, 150, 150, 0, 64)).forEach((c, i) => { if (c.length > 2) R.push({ d: poly(c), g: 'f' + (i % 21) }); });
  return { regs: R, deco: [] };
}
function waves() {
  const R = [];
  for (let row = 0; row < 26; row++) {
    const y = row * 24 - 12, off = row & 1 ? 40 : 0;
    for (let x = -40 + off; x <= 640; x += 80) for (const r of [40, 30, 20, 10]) R.push({ c: [x, y, r], g: 'w' + r + (row % 2) });
  }
  return { regs: R, deco: [] };
}
function blocks() {
  const R = [], I = [];
  hexGrid(40, (cx, cy, v) => {
    for (let q = 0; q < 3; q++) {
      const ps = [[cx, cy], v(2 * q), v(2 * q + 1), v(2 * q + 2)];
      R.push({ d: poly(ps), g: 'b' + q }); I.push({ d: poly(shrink(ps, .45)), g: 'i' + q });
    }
  });
  return { regs: R.concat(I), deco: [] };
}
function dreamcatcher() {
  const R = [BG], cx = 300, cy = 230, deco = [];
  [[230, 330, 36], [330, 520, 54]].forEach(([a, b, n], ri) => { for (let i = 0; i < n; i++) { const a1 = i * TAU / n; R.push({ d: sector(a, b, a1, a1 + TAU / n, cx, cy), g: 'bg' + ri }); } });
  for (let i = 0; i < 48; i++) { const a1 = i * TAU / 48; R.push({ d: sector(200, 224, a1, a1 + TAU / 48, cx, cy), g: 'hoop' }); }
  R.push({ c: [cx, cy, 200], g: 'webbg' });
  const rad = [22, 48, 76, 106, 138, 170, 200], n = 16, dl = Math.PI / 16;
  for (let k = 0; k < rad.length - 1; k++) for (let i = 0; i < n; i++) {
    const a = i * TAU / n;
    R.push({ d: poly([P(rad[k], a + k * dl, cx, cy), P(rad[k], a + TAU / n + k * dl, cx, cy), P(rad[k + 1], a + TAU / n + (k + 1) * dl, cx, cy), P(rad[k + 1], a + (k + 1) * dl, cx, cy)]), g: 'web' + k });
  }
  R.push({ c: [cx, cy, 22], g: 'core' });
  for (let i = 0; i < 8; i++) { const p = P(91, i * TAU / 8 + .2, cx, cy); R.push({ c: [p[0], p[1], 6], g: 'bead' }); }
  const feather = (x, y, len, w) => {
    const pathAt = k => { const m = y + len / 2, sy = v => m + (v - m) * k, sx = v => x + (v - x) * k;
      return `M${f(sx(x))} ${f(sy(y))}C${f(sx(x + w))} ${f(sy(y + len * .25))} ${f(sx(x + w * .8))} ${f(sy(y + len * .8))} ${f(sx(x))} ${f(sy(y + len))}C${f(sx(x - w * .8))} ${f(sy(y + len * .8))} ${f(sx(x - w))} ${f(sy(y + len * .25))} ${f(sx(x))} ${f(sy(y))}Z`; };
    R.push({ d: pathAt(1), g: 'fe0' }); R.push({ d: pathAt(.72), g: 'fe1' }); R.push({ d: pathAt(.42), g: 'fe2' });
    R.push({ c: [x, y - 14, 8], g: 'fb' });
    deco.push(`M${f(x)} ${f(y + 6)}L${f(x)} ${f(y + len * .92)}`);
  };
  [[-0.5, 120], [0, 150], [0.5, 120]].forEach(([da, len]) => {
    const top = P(224, Math.PI / 2 + da, cx, cy), fx = top[0], fy = top[1] + (da ? 40 : 60);
    deco.push(`M${pt(top)}L${f(fx)} ${f(fy - 22)}`);
    feather(fx, fy, len, 32);
  });
  return { regs: R, deco };
}
function truchet() {
  const r = rng(23), R = [], S = 60, r1 = 18, r2 = 38;
  for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
    const x = i * S, y = j * S, cs = [[x, y], [x + S, y], [x + S, y + S], [x, y + S]], arcs = r() < .5 ? [0, 2] : [1, 3];
    let d = '';
    cs.forEach((c, k) => {
      if (arcs.includes(k)) {
        const pv = cs[(k + 3) % 4], nx = cs[(k + 1) % 4];
        const u = [(pv[0] - c[0]) / S * r2, (pv[1] - c[1]) / S * r2], v = [(nx[0] - c[0]) / S * r2, (nx[1] - c[1]) / S * r2];
        d += (d ? 'L' : 'M') + pt([c[0] + u[0], c[1] + u[1]]) + `A${r2} ${r2} 0 0 ${u[0] * v[1] - u[1] * v[0] > 0 ? 1 : 0} ` + pt([c[0] + v[0], c[1] + v[1]]);
      } else d += (d ? 'L' : 'M') + pt(c);
    });
    R.push({ d: d + 'Z', g: 'm' });
    arcs.forEach(k => {
      const c = cs[k], dx = k === 0 || k === 3 ? 1 : -1, dy = k < 2 ? 1 : -1, sw = dx * dy > 0 ? 1 : 0;
      const A = rr => [c[0] + dx * rr, c[1]], B = rr => [c[0], c[1] + dy * rr];
      R.push({ d: `M${pt(A(r2))}A${r2} ${r2} 0 0 ${sw} ${pt(B(r2))}L${pt(B(r1))}A${r1} ${r1} 0 0 ${1 - sw} ${pt(A(r1))}Z`, g: 'ring' });
      R.push({ d: `M${pt(c)}L${pt(A(r1))}A${r1} ${r1} 0 0 ${sw} ${pt(B(r1))}Z`, g: 'disk' });
    });
  }
  return { regs: R, deco: [] };
}

const PICS = {
  lotus: { name: 'Lotus mandala', make: () => mandala([['circle', 296], ['band', 272, 296, 48, 0], ['dots', 284, 48, 5, .5], ['petals', 185, 270, 24, .5, 1.15, 1], ['petals', 178, 262, 24, 0, 1, 2],
    ['band', 158, 182, 48, 0], ['dots', 170, 48, 5, .5], ['petals', 95, 165, 16, .5, 1.2, 1], ['petals', 90, 158, 16, 0, 1, 2], ['band', 74, 94, 32, 0], ['petals', 38, 82, 12, 0, 1, 1], ['band', 24, 40, 12, .5], ['circle', 24], ['circle', 10]]) },
  sun: { name: 'Sunburst mandala', make: () => mandala([['circle', 295], ['spikes', 200, 292, 36, 0, 1], ['spikes', 190, 252, 36, .5, 1], ['band', 176, 200, 36, 0], ['dots', 188, 36, 5, .5],
    ['petals', 112, 180, 18, 0, 1.1, 2], ['spikes', 100, 150, 18, .5, 1], ['band', 86, 106, 36, 0], ['band', 66, 86, 18, .5], ['petals', 30, 70, 9, 0, 1, 1], ['circle', 30], ['band', 14, 30, 9, 0], ['circle', 14]]) },
  snow: { name: 'Snow crystal', make: () => mandala([['kites', 120, 294, 8, 0, .55, 2], ['kites', 110, 244, 8, .5, .7, 1], ['kites', 252, 294, 8, .5, .42, 0], ['band', 100, 126, 32, 0], ['dots', 150, 16, 7, .5],
    ['petals', 50, 102, 16, 0, 1, 1], ['band', 35, 50, 16, .5], ['circle', 35], ['spikes', 12, 35, 8, 0, 1], ['circle', 12]]) },
  rose: { name: 'Rose window', make: () => mandala([['circle', 296], ['band', 262, 296, 32, 0], ['dots', 279, 32, 9, .5], ['band', 232, 262, 48, 0], ['dots', 202, 16, 28, 0], ['dots', 202, 16, 16, 0], ['dots', 202, 16, 6, 0],
    ['band', 150, 172, 32, .5], ['spikes', 92, 150, 16, 0, 1], ['petals', 92, 148, 16, .5, .8, 1], ['band', 62, 92, 16, 0], ['band', 42, 62, 8, .5], ['circle', 42], ['dots', 27, 8, 8, 0], ['circle', 12]]) },
  glass: { name: 'Stained glass', make: glass },
  butterfly: { name: 'Butterfly mosaic', make: butterfly },
  hex: { name: 'Kaleidoscope', make: hex },
  quilt: { name: 'Patchwork quilt', make: quilt },
  scales: { name: 'Dragon scales', make: scales },
  stars: { name: 'Star tiles', make: starTiles },
  sunflower: { name: 'Sunflower', make: sunflower },
  waves: { name: 'Ocean waves', make: waves },
  blocks: { name: 'Tumbling blocks', make: blocks },
  dream: { name: 'Dreamcatcher', make: dreamcatcher },
  truchet: { name: 'Truchet loops', make: truchet }
};
const PIC_IDS = Object.keys(PICS);
for (const k of PIC_IDS) { const p = PICS[k], m = p.make(); p.regs = m.regs; p.deco = m.deco; }

window.CT = window.CT || {};
// VERSION: raise it whenever pages change, so players with different copies are told to reload.
Object.assign(window.CT, { PICS, PIC_IDS, fmtNum: f, fmtPt: pt, VERSION: 4 });
})();
