// Drawing tools and SVG rendering: turns pen strokes into filled outlines
// (so pressure can vary the width) and builds the layered page SVG.
(function () {
'use strict';
const { PICS, PIC_IDS, fmtNum: f, fmtPt: pt } = window.CT;
const WHITE = '#ffffff';
const validColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c);

// k = width multiplier of the size slider; pr = follows pen pressure.
const TOOLS = {
  pen:    { name: 'Pen',    k: .9,  pr: true,  op: 1 },
  brush:  { name: 'Brush',  k: 3,   pr: true,  op: 1 },
  marker: { name: 'Marker', k: 3.4, pr: false, op: .5, mul: true },
  pencil: { name: 'Pencil', k: .8,  pr: true,  op: .85, grain: true }
};
const GRAIN = '<filter id="ctgrain" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.2 0 0 0 -.35" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>';

// p is a flat list [x, y, pressure(0-100), x, y, pressure, ...] in page units (0-600).
function outline(p, w, pr) {
  const n = p.length / 3, X = i => p[3 * i], Y = i => p[3 * i + 1];
  const rad = i => Math.max(.25, w / 2 * (pr ? (.3 + 1.2 * p[3 * i + 2] / 100) : 1));
  if (n < 2) { const r = rad(0); return `M${f(X(0) - r)} ${f(Y(0))}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`; }
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let tx = X(b) - X(a), ty = Y(b) - Y(a); const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    const r = rad(i), nx = -ty * r, ny = tx * r;
    L.push([X(i) + nx, Y(i) + ny]); R.push([X(i) - nx, Y(i) - ny]);
  }
  const side = A => { let s = ''; for (let i = 1; i < A.length - 1; i++) s += `Q${pt(A[i])} ${pt([(A[i][0] + A[i + 1][0]) / 2, (A[i][1] + A[i + 1][1]) / 2])}`; return s + 'L' + pt(A[A.length - 1]); };
  const re = rad(n - 1), rs = rad(0); R.reverse();
  return `M${pt(L[0])}${side(L)}A${f(re)} ${f(re)} 0 0 0 ${pt(R[0])}${side(R)}A${f(rs)} ${f(rs)} 0 0 0 ${pt(L[0])}Z`;
}
function strokeAttrs(s, clipPrefix) {
  const T = TOOLS[s.t], a = { d: outline(s.p, s.w, T.pr), fill: s.c };
  if (T.op < 1) a.opacity = T.op;
  if (T.mul) a.style = 'mix-blend-mode:multiply';
  if (T.grain) a.filter = 'url(#ctgrain)';
  if (s.r >= 0 && clipPrefix) a.mask = `url(#${clipPrefix}${s.r})`;
  return a;
}
const attrStr = a => Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ');
const strokeSvg = (s, clipPrefix) => `<path ${attrStr(strokeAttrs(s, clipPrefix))}/>`;
const regShape = r => r.c ? `<circle cx="${f(r.c[0])}" cy="${f(r.c[1])}" r="${f(r.c[2])}"` : `<path fill-rule="evenodd" d="${r.d}"`;
// Shapes are stacked in order, so a later shape can cover part of an earlier one.
// Bounding boxes (measured once per page) tell which later shapes may cover a shape.
function boxes(pid) {
  const pic = PICS[pid];
  if (pic.bb) return pic.bb;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:600px;height:600px;visibility:hidden');
  svg.innerHTML = pic.regs.map(r => regShape(r) + '/>').join('');
  document.body.appendChild(svg);
  pic.bb = [...svg.children].map(el => { const b = el.getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; });
  svg.remove();
  return pic.bb;
}
const coverers = (pid, r) => {
  const bb = boxes(pid), a = bb[r], out = [];
  for (let j = r + 1; j < bb.length; j++) { const b = bb[j]; if (b[0] < a[2] && b[2] > a[0] && b[1] < a[3] && b[3] > a[1]) out.push(j); }
  return out;
};
// "Stay inside lines": the visible part of shape r, i.e. the shape minus everything stacked on it.
const MBOX = 'maskUnits="userSpaceOnUse" x="-50" y="-50" width="700" height="700"';
const clipSvg = (pid, r, prefix) => {
  const regs = PICS[pid].regs;
  return `<mask id="${prefix}${r}" ${MBOX}><g fill="#fff">${regShape(regs[r])}/></g><g fill="#000">${coverers(pid, r).map(j => regShape(regs[j]) + '/>').join('')}</g></mask>`;
};
// Outlines: only the edges you can see. Each shape blacks out the lines under it,
// then whitens its own edge, so hidden parts of covered shapes don't show through.
const occlusionSvg = (pid, prefix, w) => `<mask id="${prefix}occ" ${MBOX}><g id="${prefix}occg" fill="#000" stroke="#fff" stroke-width="${w}" stroke-linejoin="round">${PICS[pid].regs.map(r => regShape(r) + '/>').join('')}</g></mask>`;

function validStroke(s, pid) {
  if (!s || typeof s !== 'object' || !TOOLS[s.t] || !validColor(s.c)) return null;
  if (typeof s.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(s.id)) return null;
  const w = +s.w, r = s.r == null ? -1 : +s.r, n = PICS[pid] ? PICS[pid].regs.length : 0;
  if (!(w > 0 && w <= 80) || !Number.isInteger(r) || r < -1 || r >= n) return null;
  if (!Array.isArray(s.p) || !s.p.length || s.p.length % 3 || s.p.length > 900) return null;
  for (const v of s.p) if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) > 2000) return null;
  return { id: s.id, t: s.t, c: s.c, w, r, p: s.p.slice() };
}
const cleanFills = (pid, src) => {
  const out = {};
  if (src && typeof src === 'object') for (const k in src) { const i = +k; if (Number.isInteger(i) && i >= 0 && i < PICS[pid].regs.length && validColor(src[k])) out[i] = src[k]; }
  return out;
};

// mode: 'thumb' (outlined shapes, strokes on top), 'live' (layers with data-i ids),
// 'file' (standalone for PNG export, all styling inline).
function pageSvg(pid, fills, strokes, mode, prefix) {
  const pic = PICS[pid], line = 'stroke="#1c2230" stroke-width="1.1" stroke-linejoin="round"';
  const used = [...new Set((strokes || []).filter(s => s.r >= 0).map(s => s.r))];
  const defs = used.map(r => clipSvg(pid, r, prefix)).join('') + GRAIN + (mode === 'thumb' ? '' : occlusionSvg(pid, prefix, 1.8));
  const ink = (strokes || []).map(s => strokeSvg(s, prefix)).join('');
  const regs = pic.regs.map((r, i) => `${regShape(r)} ${mode === 'live' ? `class="r" data-i="${i}"` : mode === 'thumb' ? line : ''} fill="${(fills && fills[i]) || WHITE}"/>`).join('');
  const deco = pic.deco.map(d => `<path d="${d}" ${mode === 'live' ? 'class="ln"' : 'fill="none" ' + line.replace('1.1', '1.6')}/>`).join('');
  const lines = mode === 'thumb' ? '' : pic.regs.map(r => `${regShape(r)} ${mode === 'live' ? 'class="ln"' : 'fill="none" ' + line}/>`).join('');
  const size = mode === 'file' ? ' xmlns="http://www.w3.org/2000/svg" width="2000" height="2000"' : '';
  return `<svg viewBox="0 0 600 600"${size} role="img" aria-label="${pic.name}"><defs${mode === 'live' ? ` id="${prefix}defs"` : ''}>${defs}</defs>${mode === 'file' ? '<rect width="600" height="600" fill="#fff"/>' : ''}<g>${regs}</g><g${mode === 'live' ? ` id="${prefix === 'm' ? 'ink' : prefix + 'ink'}"` : ''}>${ink}</g><g pointer-events="none"><g mask="url(#${prefix}occ)">${lines}</g>${deco}</g></svg>`;
}
function hitStroke(s, x, y, rad) {
  if (!s.bb) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < s.p.length; i += 3) { a = Math.min(a, s.p[i]); b = Math.min(b, s.p[i + 1]); c = Math.max(c, s.p[i]); d = Math.max(d, s.p[i + 1]); } s.bb = [a, b, c, d]; }
  const m = rad + s.w;
  if (x < s.bb[0] - m || x > s.bb[2] + m || y < s.bb[1] - m || y > s.bb[3] + m) return false;
  for (let i = 0; i < s.p.length; i += 3) if ((s.p[i] - x) ** 2 + (s.p[i + 1] - y) ** 2 <= m * m) return true;
  return false;
}

Object.assign(window.CT, { WHITE, TOOLS, GRAIN, validColor, outline, strokeAttrs, clipSvg, validStroke, cleanFills, pageSvg, hitStroke, PIC_IDS });
})();
