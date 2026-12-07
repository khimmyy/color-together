// Color Together: lobby, page chooser, coloring studio, drawing input,
// live sync through CT.platform.net and saving through CT.platform.store.
(function () {
'use strict';
const CT = window.CT, { PICS, PIC_IDS, WHITE, TOOLS, validColor, strokeAttrs, clipSvg, validStroke, cleanFills, pageSvg, hitStroke } = CT;
const $ = id => document.getElementById(id);
const FAM = [
  ['#5c0f1a', '#9b1b30', '#d7263d', '#f25c66', '#f7a1a8', '#fbd5d8'], ['#6b2e0a', '#b4501a', '#f07c28', '#f7a35c', '#fbc89a', '#fde6cf'],
  ['#6b5300', '#b38f00', '#f2c200', '#ffd84d', '#ffe88f', '#fff5cc'], ['#10331f', '#1e5e38', '#2f8f55', '#63b97a', '#a5d9a8', '#dcf1dc'],
  ['#073b3a', '#0e6662', '#159a8f', '#4cc3b5', '#96e0d6', '#d4f4ef'], ['#0b1f4d', '#1d3f9e', '#2f6fdb', '#6a9ef0', '#a9c7f7', '#dde9fc'],
  ['#2b0f4c', '#5b2a86', '#8e4fc9', '#b083e0', '#d2b7ef', '#eee2fa'], ['#4d0a33', '#8f1661', '#c9318f', '#e56bb5', '#f2a8d4', '#fadcef'],
  ['#3b2314', '#6b4226', '#8f5e3b', '#b88a5e', '#d9bd96', '#f1e4cf'], ['#1a1a1a', '#4a4a4a', '#7d7d7d', '#b5b5b5', '#e2e2e2', '#ffffff']];
const PCOL = ['#e4572e', '#17808e', '#7d7d7d'];
const ME = Math.random().toString(36).slice(2, 6);
let idCount = 0;
const newId = () => Date.now().toString(36) + '-' + ME + '-' + (idCount++).toString(36);


// ---------- state ----------
const S = {
  key: '', pic: null, fills: {}, strokes: new Map(), undo: [], role: 'host', peers: [], session: null,
  tool: 'fill', color: '#d7263d', size: 3, recent: [], sym: false, inside: true, finger: true, penSeen: false, z: 1,
  choice: null, seed: null,
  // Side-by-side ("duo") mode: each player colors their own copy. Boards are 'h' (host) and 'p' (player 2).
  // S.fills/S.strokes is always the board shown big on the left; S.other is the one on the right.
  mode: 'together', choiceMode: 'together', mainKey: 'h', other: { fills: {}, strokes: new Map() }
};
const boardOf = role => role === 'player' ? 'p' : 'h';   // watchers follow the host's board
const NS = 'http://www.w3.org/2000/svg';
let P = { net: null, store: null, files: null, kind: 'none' }, gallery = [];
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
$('nm').value = store.get('ct-name') || '';
try { const rc = JSON.parse(store.get('ct-recent') || '[]'); if (Array.isArray(rc)) S.recent = rc.filter(validColor).slice(0, 10); } catch (e) { }
const lastKey = store.get('ct-key');
if (lastKey) { const n = $('last'); n.hidden = false; n.textContent = 'Last key you used: ' + lastKey + ' (tap to fill in)'; n.onclick = () => { $('kin').value = lastKey; }; }

const W1 = ['quiet', 'amber', 'misty', 'velvet', 'golden', 'silver', 'gentle', 'hidden', 'wild', 'lunar', 'dusky', 'ivory'];
const W2 = ['heron', 'fern', 'lotus', 'willow', 'comet', 'harbor', 'meadow', 'ember', 'cedar', 'lantern', 'orchid', 'tide'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const newKey = () => `${pick(W1)}-${pick(W2)}-${Math.floor(100 + Math.random() * 900)}`;
const cleanKey = s => String(s).toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const myName = () => ($('nm').value.trim() || 'Player').slice(0, 20);
const say = t => { $('msg').textContent = t; };
const show = id => { for (const s of ['lobby', 'choose', 'game']) $(s).hidden = s !== id; window.scrollTo(0, 0); };
const canEdit = () => S.pic && S.role !== 'watcher';
let askYes = null;
function ask(text, yesLabel, fn) { $('cfText').textContent = text; $('yes').textContent = yesLabel; askYes = fn; $('confirm').hidden = false; $('no').focus(); }

// lobby art: a partly colored lotus
{
  const sch = ['#0b1f4d', '#159a8f', '#f2c200', '#d7263d', '#fbc89a', '#5b2a86', '#4cc3b5', '#f7a35c', '#2f6fdb', '#fadcef'], fl = {}, seen = [];
  PICS.lotus.regs.forEach((r, i) => { if (!seen.includes(r.g)) seen.push(r.g); const gi = seen.indexOf(r.g); if (gi < 14) fl[i] = sch[gi % sch.length]; });
  $('lobbyArt').innerHTML = pageSvg('lotus', fl, [], 'thumb', 'la');
}

// ---------- gallery ----------
const fmt = t => t ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
function cleanItem(x) {
  if (!x || !PIC_IDS.includes(x.pic)) return null;
  return { id: String(x.id || ''), pic: x.pic, f: cleanFills(x.pic, x.f), s: (Array.isArray(x.s) ? x.s : []).map(s => validStroke(s, x.pic)).filter(Boolean),
    at: +x.at || 0, key: typeof x.key === 'string' ? cleanKey(x.key) : '', auto: !!x.auto, mode: x.mode === 'duo' ? 'duo' : 'together',
    o: x.mode === 'duo' && x.o && typeof x.o === 'object' ? { f: cleanFills(x.pic, x.o.f), s: (Array.isArray(x.o.s) ? x.o.s : []).map(s => validStroke(s, x.pic)).filter(Boolean) } : null };
}
function renderGallery() {
  $('galNote').textContent = gallery.length ? P.store.note : 'Nothing saved yet. Rooms you color in are autosaved here on this device, and "Save to gallery" keeps a copy.';
  if (!P.store.available) $('galNote').textContent = P.store.note;
  $('gallery').innerHTML = gallery.map((g, n) => {
    const tot = PICS[g.pic].regs.length, done = Object.values(g.f).filter(c => c !== WHITE).length;
    return `<div class="art-card">${pageSvg(g.pic, g.f, g.s, 'thumb', 'g' + n + '-')}<div><b>${PICS[g.pic].name}</b>${g.auto ? ' <span class="tag">Autosaved room</span>' : ''}${g.mode === 'duo' ? ' <span class="tag">Side by side</span>' : ''}<br><small>${fmt(g.at)} · ${Math.round(done / tot * 100)}% filled${g.s.length ? ' · ' + g.s.length + ' strokes' : ''}</small></div>
    <div class="row"><button type="button" data-a="open" data-n="${n}">Continue</button><button type="button" data-a="png" data-n="${n}">PNG</button><button type="button" data-a="json" data-n="${n}">File</button><button type="button" data-a="del" data-n="${n}">Delete</button></div></div>`;
  }).join('');
}
$('gallery').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const g = gallery[+b.dataset.n]; if (!g) return;
  const a = b.dataset.a;
  if (a === 'open') { S.seed = { f: g.f, s: g.s, o: g.o }; enter('host', g.auto && g.key ? g.key : newKey(), { pic: g.pic, resume: g.auto, mode: g.mode }); }
  if (a === 'png') exportPng(g.pic, g.f, g.s);
  if (a === 'json') exportJson(g.pic, g.f, g.s);
  if (a === 'del') ask('Delete this ' + PICS[g.pic].name + ' from your gallery? This cannot be undone.', 'Delete it', () => P.store.remove(g.id).catch(() => { }));
});
$('imp').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const it = cleanItem(JSON.parse(await file.text()));
    if (!it) throw new Error('bad');
    await P.store.save({ ...it, id: 'art-' + Date.now(), at: Date.now(), auto: false });
    $('galNote').textContent = 'Imported into your gallery.';
  } catch (err) { $('galNote').textContent = 'That file is not a Color Together artwork.'; }
});

// ---------- exports ----------
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function exportPng(pid, fills, strokes) {
  const note = t => { if (!$('game').hidden) say(t); else $('galNote').textContent = t; };
  try {
    const url = URL.createObjectURL(new Blob([pageSvg(pid, fills, strokes, 'file', 'x')], { type: 'image/svg+xml' })), img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const cv = document.createElement('canvas'); cv.width = cv.height = 2000;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 2000, 2000); cx.drawImage(img, 0, 0, 2000, 2000); URL.revokeObjectURL(url);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    await P.files.save(`${PICS[pid].name} ${stamp()}.png`, blob);
    note('Downloaded your artwork as a PNG.');
  } catch (e) { if (e && e.code === 'declined') return; note('The download did not go through. Please try again.'); }
}
async function exportJson(pid, fills, strokes) {
  try { await P.files.save(`${PICS[pid].name} ${stamp()}.json`, JSON.stringify({ app: 'color-together', v: 1, pic: pid, f: fills, s: strokes.map(({ bb, ...s }) => s), at: Date.now() })); }
  catch (e) { if (e && e.code === 'declined') return; }
}

// ---------- template chooser ----------
function renderTemplates() {
  if (!$('tpls').children.length) $('tpls').innerHTML = PIC_IDS.map(p => `<button type="button" class="tpl" data-p="${p}" aria-pressed="false">${pageSvg(p, null, [], 'thumb', 't')}<b>${PICS[p].name}</b><small>${PICS[p].regs.length} shapes</small></button>`).join('');
  $('tpls').querySelectorAll('.tpl').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === S.choice));
  $('mk').disabled = !S.choice; $('chosen').textContent = S.choice ? 'Chosen: ' + PICS[S.choice].name : 'No page chosen yet.';
  $('modes').hidden = P.kind !== 'web';   // side by side needs the web version's live play
  if ($('modes').hidden) S.choiceMode = 'together';
  $('modes').querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === S.choiceMode));
}
$('modes').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) { S.choiceMode = b.dataset.mode; renderTemplates(); } });
$('host').onclick = () => { S.choice = null; S.seed = null; show('choose'); renderTemplates(); };
$('back').onclick = () => show('lobby');
$('tpls').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { S.choice = b.dataset.p; renderTemplates(); } });
$('mk').onclick = () => { if (S.choice) enter('host', newKey(), { pic: S.choice, mode: S.choiceMode }); };

// ---------- studio rendering ----------
const svgEl = () => $('inner').querySelector('svg');
function renderPage() {
  if (!S.pic) {
    const err = S.joinErr, note = err || S.joinNote || 'Waiting for the host\'s page…';
    $('inner').innerHTML = `<div class="wait"><div><p${err ? ' class="err"' : ''}></p>${err ? '<p class="row"><button class="main" type="button" id="retry">Try again</button> <button type="button" id="toLobby">Back</button></p>' : '<p>This can take up to 30 seconds.</p>'}</div></div>`;
    $('inner').querySelector('p').textContent = note;
    if (err) { $('retry').onclick = () => enter('join', S.key); $('toLobby').onclick = () => leave(false); }
    $('tname').textContent = ''; renderOther(); return;
  }
  $('tname').textContent = PICS[S.pic].name + ' · ' + PICS[S.pic].regs.length + ' shapes' + (S.mode === 'duo' ? ' · Side by side' : '');
  $('inner').innerHTML = pageSvg(S.pic, S.fills, [...S.strokes.values()], 'live', 'm') + '<div id="curs"></div>';
  $('ink').querySelectorAll('path').forEach((el, i) => { el.dataset.s = [...S.strokes.keys()][i]; });
  renderOther();
  updateProg(); renderCursors(); fitLines();
}
// The partner's copy in side-by-side mode: a live view you can't draw on.
function renderOther() {
  const duo = S.mode === 'duo' && !!S.pic;
  $('boards').classList.toggle('duo', duo); $('oboard').hidden = !duo; $('mlabel').hidden = !duo;
  if (!duo) { $('oinner').innerHTML = ''; return; }
  $('oinner').innerHTML = pageSvg(S.pic, S.other.fills, [...S.other.strokes.values()], 'live', 'o') + '<div id="ocurs"></div>';
  $('oink').querySelectorAll('path').forEach((el, i) => { el.dataset.s = [...S.other.strokes.keys()][i]; });
  renderLabels(); fitLines();
}
function renderLabels() {
  if (S.mode !== 'duo') return;
  const host = S.peers.find(p => p.role === 'host'), pl = S.peers.find(p => p.role === 'player');
  const label = (el, who, col, note) => { el.innerHTML = ''; const i = document.createElement('i'), s = document.createElement('span'), m = document.createElement('small'); i.style.background = col; s.textContent = who; m.textContent = note; el.append(i, s, m); };
  const hostName = S.role === 'host' ? 'You' : (host ? host.name : 'Host'), plName = S.role === 'player' ? 'You' : (pl ? pl.name : 'Player 2');
  const names = { h: [hostName, PCOL[0]], p: [plName, PCOL[1]] }, ok = S.mainKey === 'h' ? 'p' : 'h';
  label($('mlabel'), names[S.mainKey][0], names[S.mainKey][1], S.role === 'watcher' ? ' · watching' : " · your copy");
  label($('olabel'), names[ok][0], names[ok][1], (ok === 'p' && !pl) ? ' · waiting to join' : ' · live');
}
// Keep the hidden-line mask about as thin as the drawn lines (1.1 screen px) at any zoom.
function fitLines() {
  for (const [gid, box] of [['moccg', 'inner'], ['ooccg', 'oinner']]) {
    const g = document.getElementById(gid), svg = $(box).querySelector('svg'), w = svg && svg.getBoundingClientRect().width;
    if (g && w) g.setAttribute('stroke-width', (1.7 * 600 / w).toFixed(3));
  }
}
window.addEventListener('resize', () => fitLines());
function paintLocal(i, c) { S.fills[i] = c; const el = $('inner').querySelector(`[data-i="${i}"]`); if (el) el.setAttribute('fill', c); }
function ensureClip(r) { if (r >= 0 && !document.getElementById('m' + r)) $('mdefs').insertAdjacentHTML('beforeend', clipSvg(S.pic, r, 'm')); }
function drawStrokeEl(s, el) {
  if (!$('ink')) return null;
  ensureClip(s.r);
  el = el || document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const a = strokeAttrs(s, 'm'); for (const k of ['opacity', 'style', 'filter', 'mask']) el.removeAttribute(k);
  for (const k in a) el.setAttribute(k, a[k]);
  if (s.id) el.dataset.s = s.id;
  if (!el.parentNode) $('ink').appendChild(el);
  return el;
}
function addStrokeLocal(s) { if (S.strokes.has(s.id)) return; S.strokes.set(s.id, s); drawStrokeEl(s); }
function removeStrokeLocal(id) { if (!S.strokes.delete(id)) return; const el = $('ink') && $('ink').querySelector(`[data-s="${id}"]`); if (el) el.remove(); }
// partner's board
function otherPaint(i, c) { S.other.fills[i] = c; const el = $('oinner').querySelector(`[data-i="${i}"]`); if (el) el.setAttribute('fill', c); }
function otherAdd(s) {
  if (S.other.strokes.has(s.id)) return; S.other.strokes.set(s.id, s);
  const ink = $('oink'); if (!ink) return;
  if (s.r >= 0 && !document.getElementById('o' + s.r)) $('odefs').insertAdjacentHTML('beforeend', clipSvg(S.pic, s.r, 'o'));
  const el = document.createElementNS(NS, 'path'), a = strokeAttrs(s, 'o'); for (const k in a) el.setAttribute(k, a[k]); el.dataset.s = s.id; ink.appendChild(el);
}
function otherRemove(id) { if (!S.other.strokes.delete(id)) return; const el = $('oink') && $('oink').querySelector(`[data-s="${id}"]`); if (el) el.remove(); }
function updateProg() {
  if (!S.pic) return;
  const n = PICS[S.pic].regs.length, d = Object.keys(S.fills).filter(k => S.fills[k] !== WHITE).length;
  $('pb').style.width = (d / n * 100).toFixed(1) + '%';
}
function renderTray() {
  const sw = c => `<button class="cr" type="button" data-c="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${c === S.color}"></button>`;
  $('sw').innerHTML = FAM.flat().map(sw).join('');
  $('recent').innerHTML = S.recent.length ? S.recent.map(sw).join('') : '<span class="note">Your recent colors appear here.</span>';
  $('nowSw').style.background = S.color;
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === S.tool));
  $('sym').setAttribute('aria-pressed', S.sym); $('inside').setAttribute('aria-pressed', S.inside); $('finger').setAttribute('aria-pressed', S.finger);
  $('sym').hidden = S.tool !== 'fill'; $('inside').hidden = !TOOLS[S.tool];
  $('sizeRow').hidden = !(TOOLS[S.tool] || S.tool === 'eraser');
  $('page').classList.toggle('drop', S.tool === 'eye'); $('page').classList.toggle('draw', !!TOOLS[S.tool] || S.tool === 'eraser');
  $('szv').textContent = S.size;
}
function useColor(c) { S.color = c; $('cust').value = c; if (S.tool === 'eye' || S.tool === 'eraser') S.tool = 'fill'; renderTray(); }
function remember(c) { if (c === WHITE) return; if (S.recent[0] === c) return; S.recent = [c, ...S.recent.filter(x => x !== c)].slice(0, 10); store.set('ct-recent', JSON.stringify(S.recent)); renderTray(); }
function setZoom(z, anchor) {
  const page = $('page'), inner = $('inner'), old = inner.offsetWidth || 1, pr = page.getBoundingClientRect();
  const ax = anchor ? anchor.x - pr.left : page.clientWidth / 2, ay = anchor ? anchor.y - pr.top : page.clientHeight / 2;
  const cx = page.scrollLeft + ax, cy = page.scrollTop + ay;
  S.z = Math.max(1, Math.min(8, z)); inner.style.setProperty('--z', S.z); $('zl').textContent = Math.round(S.z * 100) + '%';
  const k = inner.offsetWidth / old; page.scrollLeft = cx * k - ax; page.scrollTop = cy * k - ay;
  fitLines();
}

// ---------- players ----------
function renderPlayers() {
  const box = $('players'); box.innerHTML = '';
  const ps = S.session ? S.peers : [{ me: true, name: myName(), role: 'host' }];
  const main = ps.filter(p => p.role !== 'watcher'), watchers = ps.length - main.length;
  for (let i = 0; i < 2; i++) {
    const p = main[i], d = document.createElement('div'); d.className = 'pl' + (p ? '' : ' empty');
    const dot = document.createElement('i'); dot.style.background = p ? PCOL[i] : ''; dot.textContent = i + 1;
    const s = document.createElement('span'); s.textContent = p ? (p.name + (p.me ? ' (you)' : '') + (p.role === 'host' ? ' · host' : '')) : 'Waiting for player 2…';
    d.append(dot, s); box.append(d);
  }
  if (watchers) { const d = document.createElement('div'); d.className = 'pl empty'; d.textContent = watchers + ' watching'; box.append(d); }
  $('page').classList.toggle('watch', S.role === 'watcher');
  renderLabels();
}
function followRole() {
  if (S.mode !== 'duo' || boardOf(S.role) === S.mainKey) return;
  const mine = { fills: S.fills, strokes: S.strokes };
  S.fills = S.other.fills; S.strokes = S.other.strokes; S.other = mine; S.mainKey = boardOf(S.role); S.undo = [];
  renderPage();
}
let curRaf = 0;
function renderCursors() {
  if (curRaf) return;
  curRaf = requestAnimationFrame(() => {
    curRaf = 0; const c = $('curs'); if (!c) return; c.innerHTML = '';
    const oc = $('ocurs'); if (oc) oc.innerHTML = '';
    const main = S.peers.filter(p => p.role !== 'watcher');
    S.peers.forEach(p => {
      if (p.me || typeof p.x !== 'number' || typeof p.y !== 'number') return;
      let box = c;
      if (S.mode === 'duo') { if (p.role === 'watcher') return; box = boardOf(p.role) === S.mainKey ? c : oc; if (!box) return; }
      const i = main.indexOf(p), col = PCOL[i < 0 ? 2 : i], d = document.createElement('div'); d.className = 'cur';
      d.style.left = (Math.max(0, Math.min(1, p.x)) * 100) + '%'; d.style.top = (Math.max(0, Math.min(1, p.y)) * 100) + '%';
      const b = document.createElement('b'), s = document.createElement('span'); b.style.background = col; s.style.background = col; s.textContent = p.name; d.append(b, s); box.append(d);
    });
  });
}

// ---------- shared operations (local and remote) ----------
const boardOut = (fills, strokes) => ({ f: { ...fills }, s: [...strokes.values()].map(({ bb, ...s }) => s) });
// What the host sends to people who join.
function exportState() {
  if (S.mode !== 'duo') return { pic: S.pic, ...boardOut(S.fills, S.strokes) };
  return { pic: S.pic, mode: 'duo', boards: { [S.mainKey]: boardOut(S.fills, S.strokes), [S.mainKey === 'h' ? 'p' : 'h']: boardOut(S.other.fills, S.other.strokes) } };
}
// What goes into your gallery: your own copy (plus your partner's in side-by-side mode).
function artState() { return { pic: S.pic, ...boardOut(S.fills, S.strokes), mode: S.mode, o: S.mode === 'duo' ? boardOut(S.other.fills, S.other.strokes) : null }; }
const strokesFrom = (pid, list) => { const m = new Map(); (Array.isArray(list) ? list : []).forEach(x => { const s = validStroke(x, pid); if (s) m.set(s.id, s); }); return m; };
function applyState(st, full) {
  if (!st) return;
  let later = null;
  if (!S.pic && PIC_IDS.includes(st.pic)) { S.pic = st.pic; full = true; later = S.waiting; S.waiting = []; }
  if (!S.pic) { (S.waiting = S.waiting || []).push(st); return; }
  if (st.boards && typeof st.boards === 'object') {   // a side-by-side room
    S.mode = 'duo'; S.mainKey = boardOf(S.role);
    const mine = st.boards[S.mainKey] || {}, theirs = st.boards[S.mainKey === 'h' ? 'p' : 'h'] || {};
    S.fills = cleanFills(S.pic, mine.f); S.strokes = strokesFrom(S.pic, mine.s); S.undo = [];
    S.other = { fills: cleanFills(S.pic, theirs.f), strokes: strokesFrom(S.pic, theirs.s) };
    renderPage(); autosaveSoon(); return;
  }
  if (full) { S.fills = {}; S.strokes = new Map(); }
  if (later) later.forEach(w => applyState({ ...w, pic: undefined }, false));
  const fl = cleanFills(S.pic, st.f);
  Object.assign(S.fills, fl);
  if (Array.isArray(st.s)) st.s.forEach(x => { const s = validStroke(x, S.pic); if (s && !S.strokes.has(s.id)) S.strokes.set(s.id, s); });
  else if (st.s && typeof st.s === 'object') for (const id in st.s) { if (st.s[id] === null) S.strokes.delete(id); else { const s = validStroke({ ...st.s[id], id }, S.pic); if (s && !S.strokes.has(id)) S.strokes.set(id, s); } }
  renderPage(); autosaveSoon();
}
function onRemote(type, d) {
  if (!d || typeof d !== 'object') return;
  if (type === 'state') return applyState(d, !!d.full);
  if (!S.pic) return;
  if (S.mode === 'duo') {
    if (S.role === 'host') d.b = 'p';   // only player 2 can send changes to the host
    if (d.b !== 'h' && d.b !== 'p') return;
    if (d.b !== S.mainKey) return applyOther(type, d);
  }
  if (type === 'paint') {
    const n = PICS[S.pic].regs.length, ids = Array.isArray(d.i) ? d.i : [d.i];
    ids.forEach((v, k) => { const i = +v, c = Array.isArray(d.cs) ? d.cs[k] : d.c; if (Number.isInteger(i) && i >= 0 && i < n && validColor(c)) paintLocal(i, c); });
    updateProg();
  } else if (type === 'stroke') { const s = validStroke(d.s, S.pic); if (s) addStrokeLocal(s); }
  else if (type === 'unstroke') { (Array.isArray(d.ids) ? d.ids : []).forEach(id => typeof id === 'string' && removeStrokeLocal(id)); }
  else if (type === 'clear') { S.fills = {}; S.strokes = new Map(); renderPage(); }
  autosaveSoon();
}
function applyOther(type, d) {
  if (type === 'paint') {
    const n = PICS[S.pic].regs.length, ids = Array.isArray(d.i) ? d.i : [d.i];
    ids.forEach((v, k) => { const i = +v, c = Array.isArray(d.cs) ? d.cs[k] : d.c; if (Number.isInteger(i) && i >= 0 && i < n && validColor(c)) otherPaint(i, c); });
  } else if (type === 'stroke') { const s = validStroke(d.s, S.pic); if (s) otherAdd(s); }
  else if (type === 'unstroke') { (Array.isArray(d.ids) ? d.ids : []).forEach(id => typeof id === 'string' && otherRemove(id)); }
  else if (type === 'clear') { S.other = { fills: {}, strokes: new Map() }; renderOther(); }
  autosaveSoon();
}
const send = (type, data) => { if (S.session) try { S.session.send(type, S.mode === 'duo' ? { ...data, b: S.mainKey } : data); } catch (e) { } autosaveSoon(); };
function setColors(ids, cols) {
  ids.forEach((k, n) => paintLocal(k, cols[n])); updateProg();
  for (let s = 0; s < ids.length; s += 250) {
    const part = ids.slice(s, s + 250), pc = cols.slice(s, s + 250);
    send('paint', pc.every(x => x === pc[0]) ? { i: part, c: pc[0] } : { i: part, cs: pc });
  }
}
function addStrokes(list) { list.forEach(s => { addStrokeLocal(s); const { bb, ...out } = s; send('stroke', { s: out }); }); }
function eraseStrokes(ids) { ids = ids.filter(id => S.strokes.has(id)); const objs = ids.map(id => S.strokes.get(id)); ids.forEach(removeStrokeLocal); for (let i = 0; i < ids.length; i += 150) send('unstroke', { ids: ids.slice(i, i + 150) }); return objs; }

// ---------- autosave ----------
let saveT = 0;
function autosaveSoon() {
  if (!S.pic || !P.store || !P.store.autosave) return;
  clearTimeout(saveT); $('saved').textContent = 'Saving…';
  saveT = setTimeout(async () => {
    try { await P.store.autosave({ id: 'auto-' + S.key, key: S.key, auto: true, at: Date.now(), ...artState() }); $('saved').textContent = 'Autosaved'; }
    catch (e) { $('saved').textContent = e && e.code === 'too_large' ? 'Too large to autosave' : 'Not saved'; }
  }, 1200);
}

// ---------- fill tool ----------
function targets(i) { if (!S.sym) return [i]; const g = PICS[S.pic].regs[i].g; if (g == null) return [i]; return PICS[S.pic].regs.map((r, k) => r.g === g ? k : -1).filter(k => k >= 0); }
function fillAt(i, c) {
  const ids = targets(i).filter(k => (S.fills[k] || WHITE) !== c); if (!ids.length) return;
  S.undo.push({ k: 'fill', items: ids.map(k => [k, S.fills[k] || WHITE]) }); if (S.undo.length > 200) S.undo.shift();
  setColors(ids, ids.map(() => c)); remember(c);
}

// ---------- drawing input (pen, finger, mouse) ----------
const page = $('page'), inner = $('inner');
const touches = new Map(); let pinch = null, drawing = null, panMoved = 0, suppressClick = false, curT = 0;
const isDrawTool = () => !!TOOLS[S.tool] || S.tool === 'eraser';
function toPage(e) { const r = svgEl().getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 600, (e.clientY - r.top) / r.height * 600]; }
function startDraw(e) {
  const [x, y] = toPage(e);
  if (S.tool === 'eraser') { drawing = { id: e.pointerId, erase: true, x0: x, y0: y, moved: false, hit: [], target: e.target, touch: e.pointerType === 'touch' }; eraseAt(x, y); return; }
  const t = e.target.closest && e.target.closest('[data-i]');
  drawing = { id: e.pointerId, touch: e.pointerType === 'touch', pen: e.pointerType === 'pen', t: S.tool, c: S.color, w: +(S.size * TOOLS[S.tool].k).toFixed(2), r: S.inside && t ? +t.dataset.i : -1, pts: [], ids: [], pr: 50, el: null, raf: 0 };
  addPoint(e, x, y);
}
function addPoint(e, x, y) {
  const d = drawing, raw = d.pen ? Math.round((e.pressure || .5) * 100) : 50;
  d.pr = d.pts.length ? d.pr * .6 + raw * .4 : raw;
  const n = d.pts.length;
  if (n && Math.hypot(x - d.pts[n - 3], y - d.pts[n - 2]) < .6 / S.z) return;
  d.pts.push(+x.toFixed(1), +y.toFixed(1), Math.round(d.pr));
  if (d.pts.length >= 360) commitChunk(true);
  else if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; if (drawing === d && d.pts.length) d.el = drawStrokeEl({ t: d.t, c: d.c, w: d.w, r: d.r, p: d.pts }, d.el); });
}
function commitChunk(keepLast, d = drawing) {
  if (!d || !d.pts.length) return;
  const s = { id: newId(), t: d.t, c: d.c, w: d.w, r: d.r, p: d.pts.slice() };
  if (d.el) d.el.remove(); d.el = null; if (d.raf) { cancelAnimationFrame(d.raf); d.raf = 0; }
  addStrokes([s]); d.ids.push(s.id);
  d.pts = keepLast ? d.pts.slice(-3) : [];
}
function endDraw(cancel) {
  const d = drawing; drawing = null; if (!d) return;
  if (d.erase) {
    if (!cancel && !d.moved && !d.hit.length) { const t = d.target.closest && d.target.closest('[data-i]'); if (t) fillAt(+t.dataset.i, WHITE); }
    if (d.hit.length) { S.undo.push({ k: 'erase', strokes: d.hit }); }
    return;
  }
  if (cancel) { if (d.el) d.el.remove(); if (d.ids.length) eraseStrokes(d.ids); return; }
  if (d.pts.length > 3 || !d.ids.length) commitChunk(false, d); else if (d.el) d.el.remove();
  if (d.ids.length) { S.undo.push({ k: 'add', ids: d.ids }); if (S.undo.length > 200) S.undo.shift(); remember(d.c); }
}
function eraseAt(x, y) {
  const rad = S.size * 2.2 + 2, ids = [];
  for (const s of S.strokes.values()) if (hitStroke(s, x, y, rad)) ids.push(s.id);
  if (ids.length) drawing.hit.push(...eraseStrokes(ids));
}
inner.addEventListener('pointerdown', e => {
  if (!S.pic) return;
  if (e.pointerType === 'pen' && !S.penSeen) { S.penSeen = true; S.finger = false; renderTray(); say('Pen detected: your finger now moves and zooms the page, the pen draws. Turn "Draw with finger" back on in the tray if you like.'); }
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); panMoved = 0;
    if (touches.size >= 2) {
      if (drawing && drawing.touch) endDraw(true);
      const [a, b] = [...touches.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: S.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      return;
    }
    if (!isDrawTool() || !S.finger) return;
  }
  if (drawing && drawing.id !== e.pointerId && !drawing.touch) endDraw(false);
  if (isDrawTool() && canEdit() && !drawing) { e.preventDefault(); try { inner.setPointerCapture(e.pointerId); } catch (err) { } startDraw(e); }
});
inner.addEventListener('pointermove', e => {
  if (S.session && S.pic && e.timeStamp - curT > 50) { curT = e.timeStamp; const r = svgEl() && svgEl().getBoundingClientRect(); if (r) S.session.setCursor(+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)); }
  if (e.pointerType === 'touch' && touches.has(e.pointerId) && !(drawing && drawing.id === e.pointerId)) {
    const t = touches.get(e.pointerId), dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY;
    if (pinch && touches.size >= 2) {
      const [a, b] = [...touches.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      setZoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, { x: mx, y: my });
      page.scrollLeft -= mx - pinch.mx; page.scrollTop -= my - pinch.my; pinch.mx = mx; pinch.my = my; suppressClick = true;
    } else if (touches.size === 1) { page.scrollLeft -= dx; page.scrollTop -= dy; panMoved += Math.abs(dx) + Math.abs(dy); if (panMoved > 8) suppressClick = true; }
    return;
  }
  if (!drawing || e.pointerId !== drawing.id) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of (evs.length ? evs : [e])) {
    const [x, y] = toPage(ev);
    if (drawing.erase) { if (Math.hypot(x - drawing.x0, y - drawing.y0) > 3) drawing.moved = true; eraseAt(x, y); }
    else addPoint(ev, x, y);
  }
});
const up = e => {
  touches.delete(e.pointerId); if (touches.size < 2) pinch = null;
  if (drawing && e.pointerId === drawing.id) endDraw(e.type === 'pointercancel');
};
// Listen on window too: a pen lifted outside the page must still end its stroke.
window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
inner.addEventListener('pointerleave', e => { if (S.session && e.pointerType !== 'touch') S.session.setCursor(null, null); });
inner.addEventListener('click', e => {
  if (suppressClick) { suppressClick = false; return; }
  const r = e.target.closest('[data-i]'); if (!r || !S.pic) return; const i = +r.dataset.i;
  if (S.tool === 'eye') { const c = S.fills[i] || WHITE; S.color = c; $('cust').value = c; S.tool = 'fill'; renderTray(); say(c === WHITE ? 'That shape is still white.' : 'Picked up ' + c + '.'); return; }
  if (S.tool !== 'fill') return;
  if (!canEdit()) { say('Only the two players can color. You are watching.'); return; }
  fillAt(i, S.color);
});
$('oinner').addEventListener('click', e => {
  const r = e.target.closest('[data-i]'); if (!r || !S.pic || S.tool !== 'eye') return;
  const c = S.other.fills[+r.dataset.i] || WHITE; if (c === WHITE) { say('That shape is still white.'); return; }
  S.color = c; $('cust').value = c; S.tool = 'fill'; renderTray(); say('Picked up ' + c + ' from your partner\'s page.');
});
page.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(S.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), { x: e.clientX, y: e.clientY }); }, { passive: false });

// ---------- rooms ----------
async function enter(mode, key, opt = {}) {
  key = cleanKey(key);
  if (key.length < 3) { $('lerr').textContent = 'Keys are at least 3 letters or numbers, like quiet-heron-427.'; return; }
  $('lerr').textContent = ''; store.set('ct-name', $('nm').value.trim()); store.set('ct-key', key);
  await leave(true);
  S.key = key; S.undo = []; S.role = mode === 'host' ? 'host' : 'player'; S.peers = []; S.joinErr = ''; S.joinNote = '';
  S.pic = mode === 'host' ? opt.pic : null; S.fills = {}; S.strokes = new Map(); S.waiting = [];
  S.mode = mode === 'host' && opt.mode === 'duo' && P.kind === 'web' ? 'duo' : 'together'; S.mainKey = boardOf(S.role); S.other = { fills: {}, strokes: new Map() };
  if (S.seed) {
    S.fills = { ...S.seed.f }; S.seed.s.forEach(s => S.strokes.set(s.id, { ...s }));
    if (S.mode === 'duo' && S.seed.o) { S.other.fills = { ...S.seed.o.f }; S.seed.o.s.forEach(s => S.other.strokes.set(s.id, { ...s })); }
    S.seed = null;
  }
  $('keyChip').textContent = key; $('saved').textContent = ''; show('game');
  renderTray(); renderPage(); renderPlayers(); setZoom(1);
  say(mode === 'host' ? 'Opening your room…' : 'Joining your partner\'s room…');
  const net = P.net;
  if (!net || !net.available) { say('Live play is not available here, so you are coloring on your own. Your work is still saved.'); return; }
  try {
    const handlers = { message: onRemote, peers: list => { S.peers = list; const me = list.find(p => p.me); if (me) S.role = me.role; followRole(); renderPlayers(); renderCursors(); }, end: msg => { S.session = null; S.peers = []; renderPlayers(); say(msg); } };
    S.session = mode === 'host' ? await net.host(key, { name: myName(), pic: S.pic }, exportState, handlers) : await net.join(key, { name: myName() }, handlers, note => { S.joinNote = note; if (!S.pic) renderPage(); });
    const relayNote = S.session.via === 'relay' ? ' through the relay' : '';
    const duoNote = S.mode === 'duo' ? ' Side by side: you each color your own copy and see each other\'s live.' : '';
    say(mode === 'host' ? 'Your room is ready. Copy the key and send it to your partner.' + duoNote : 'Joined' + relayNote + '.' + (duoNote || ' Color together!'));
    renderPlayers();
    if (mode === 'host') autosaveSoon();
  } catch (e) {
    S.session = null;
    if (e && e.code === 'taken' && mode === 'host' && !opt.resume) { S.seed = { f: { ...S.fills }, s: [...S.strokes.values()], o: { f: { ...S.other.fills }, s: [...S.other.strokes.values()] } }; return enter('host', newKey(), opt); }
    say(e && e.message ? e.message : 'Could not connect. You can keep coloring on your own; your work is saved.');
    if (mode === 'join') { S.pic = null; S.joinErr = e && e.message ? e.message : 'Could not connect.'; renderPage(); }
  }
}
async function leave(quiet) {
  clearTimeout(saveT);
  if (S.pic && P.store && P.store.autosave && S.key) { try { await P.store.autosave({ id: 'auto-' + S.key, key: S.key, auto: true, at: Date.now(), ...artState() }); } catch (e) { } }
  if (S.session) { try { await S.session.leave(); } catch (e) { } }
  S.session = null; S.peers = []; drawing = null;
  if (!quiet) { S.pic = null; show('lobby'); }
}

// ---------- tray & buttons ----------
$('jn').onclick = () => enter('join', $('kin').value);
$('kin').addEventListener('keydown', e => { if (e.key === 'Enter') enter('join', $('kin').value); });
$('lv').onclick = () => leave(false);
$('cp').onclick = async () => { try { await navigator.clipboard.writeText(S.key); say('Key copied. Send it to your partner.'); } catch (e) { say('Copy did not work here. Your key is: ' + S.key); } };
document.querySelector('.tray').addEventListener('click', e => {
  const c = e.target.closest('[data-c]'); if (c) { useColor(c.dataset.c); return; }
  const t = e.target.closest('[data-tool]');
  if (t) {
    S.tool = t.dataset.tool; renderTray();
    say({ fill: 'Fill: tap a shape to fill it with color.', pen: 'Pen: fine lines that follow your pen pressure.', brush: 'Brush: broad strokes for shading large areas.', marker: 'Marker: see-through ink that layers like a real marker.', pencil: 'Pencil: grainy, soft texture for blending.', eraser: 'Eraser: drag over strokes to erase them, or tap a filled shape to clear its fill.', eye: 'Eyedropper: tap a shape to pick up its color.' }[S.tool]);
  }
});
$('cust').addEventListener('input', e => { if (validColor(e.target.value)) { S.color = e.target.value; renderTray(); } });
$('size').addEventListener('input', e => { S.size = +e.target.value; $('szv').textContent = S.size; });
$('sym').onclick = () => { S.sym = !S.sym; renderTray(); };
$('inside').onclick = () => { S.inside = !S.inside; renderTray(); say(S.inside ? 'Strokes stay inside the shape you start in.' : 'Strokes can go anywhere on the page.'); };
$('finger').onclick = () => { S.finger = !S.finger; renderTray(); say(S.finger ? 'Your finger draws. Use two fingers to move and zoom.' : 'Your finger moves and zooms the page; only the pen draws.'); };
$('un').onclick = () => {
  const u = S.undo.pop(); if (!u || !S.pic) { say('Nothing of yours to undo.'); return; }
  if (u.k === 'fill') setColors(u.items.map(x => x[0]), u.items.map(x => x[1]));
  else if (u.k === 'add') eraseStrokes(u.ids);
  else if (u.k === 'erase') addStrokes(u.strokes);
};
$('sv').onclick = async () => {
  if (!S.pic) return; $('sv').disabled = true;
  try { await P.store.save({ id: 'art-' + Date.now(), key: S.key, auto: false, at: Date.now(), ...artState() }); say('Saved a copy to your gallery. Find it on the start screen.'); }
  catch (e) { say(e && e.code === 'too_large' ? 'This piece is too large for the gallery. Use "Save file" instead.' : (e && e.message) || 'Could not save right now. Please try again.'); }
  $('sv').disabled = false;
};
$('dl').onclick = () => { if (S.pic) exportPng(S.pic, S.fills, [...S.strokes.values()]); };
$('fj').onclick = () => { if (S.pic) exportJson(S.pic, S.fills, [...S.strokes.values()]); };
$('clr').onclick = () => { if (!canEdit()) return; ask(S.mode === 'duo' ? 'Wipe every color and stroke off your copy of this page?' : 'Wipe every color and stroke off this page for both players?', 'Clear it', () => { S.fills = {}; S.strokes = new Map(); S.undo = []; renderPage(); send('clear', { n: PICS[S.pic].regs.length }); }); };
$('zi').onclick = () => setZoom(S.z * 1.5); $('zo').onclick = () => setZoom(S.z / 1.5); $('zf').onclick = () => setZoom(1);
$('yes').onclick = () => { $('confirm').hidden = true; const fn = askYes; askYes = null; if (fn) fn(); };
$('no').onclick = () => { $('confirm').hidden = true; askYes = null; };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') $('confirm').hidden = true;
  if (!$('game').hidden && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); $('un').click(); }
});
window.addEventListener('pagehide', () => { if (S.pic && P.store && P.store.autosave) P.store.autosave({ id: 'auto-' + S.key, key: S.key, auto: true, at: Date.now(), ...artState() }).catch(() => { }); });

// ---------- start ----------
CT.platform.ready.then(p => {
  P = p;
  $('liveNote').textContent = p.net && p.net.available ? p.net.note : 'Live play is not available here; you can still color and save on your own.';
  if (p.store && p.store.onChange) p.store.onChange(list => { gallery = list.map(cleanItem).filter(Boolean).sort((a, b) => b.at - a.at); renderGallery(); });
  else $('galNote').textContent = (p.store && p.store.note) || 'Saving is not available here.';
});
})();
