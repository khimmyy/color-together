// claude.ai artifact platform: only used when this app is published as a
// Claude artifact (see README). Live play uses the artifact "room", rooms and
// galleries are saved with its "db", files go through "downloads".
// The GitHub Pages build does not load this file.
(function () {
'use strict';
const CT = window.CT = window.CT || {};
const use = n => (window.claude && window.claude.use) ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const WRITER = Math.random().toString(36).slice(2, 8);

function merge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) { a[k] = a[k] && typeof a[k] === 'object' ? a[k] : {}; merge(a[k], b[k]); } else a[k] = b[k]; } return a; }
// One write at a time per document; bursts are merged into one write.
function writer(ref, exists) {
  let pending = null, busy = false, created = exists;
  async function flush() {
    if (busy || !pending) return; busy = true; const p = pending; pending = null;
    try { if (created) await ref.update(p); else { await ref.set(p); created = true; } }
    catch (e) { if (created && e && e.code === 'invalid_argument') { try { await ref.set(p); } catch (e2) { } } }
    busy = false; if (pending) flush();
  }
  return { put(patch) { pending = merge(pending || {}, patch); flush(); } };
}

async function start(api, key, me, role, getState, h) {
  const { room, db } = api; if (!room && !db) throw new Error('Live play is not available in this view.');
  const t0 = Date.now(), unsub = [];
  let named = null, gotPic = !!me.pic;
  const roomRef = db ? db.doc('rooms/' + key) : null, inkCol = db ? db.collection('rooms/' + key + '/ink') : null;
  const pkOf = new Map(), packs = new Map();
  let packN = 0, packBytes = 0;
  const packW = pk => { if (!packs.has(pk)) packs.set(pk, writer(inkCol.doc(pk), !pk.startsWith(WRITER))); return packs.get(pk); };
  const roomW = roomRef ? writer(roomRef, true) : null;

  if (roomRef) {
    const g = await roomRef.get().catch(() => null);
    const d = g && g.exists ? g.data() || {} : null;
    if (role === 'host') {
      if (d && d.pic && d.pic !== me.pic) throw Object.assign(new Error('That key is already in use.'), { code: 'taken' });
      if (!d) {
        const st = getState();
        await roomRef.set({ pic: st.pic, f: st.f, made: Date.now() }).catch(() => { });
        st.s.forEach(s => send('stroke', { s }, true));
      }
    }
  }
  if (room) {
    try {
      named = await room.join(key);
      named.presence({ n: me.name, t: t0, p: me.pic || null }).catch(() => { });
      const people = () => named.peers().filter(p => p.kind === 'viewer')
        .map(p => ({ id: p.peer, me: p.sameTab, name: String(p.presence.n || 'Player').slice(0, 20), t: +p.presence.t || Infinity, x: p.presence.x, y: p.presence.y, p: p.presence.p }))
        .sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1))
        .map((p, i) => ({ ...p, role: i === 0 ? 'host' : i === 1 ? 'player' : 'watcher' }));
      unsub.push(named.onPeers(() => {
        const list = people(); h.peers(list);
        if (!gotPic) { const src = list.find(p => !p.me && typeof p.p === 'string'); if (src) { gotPic = true; h.message('state', { pic: src.p }); } }
      }, () => { }));
      for (const topic of ['paint', 'stroke', 'unstroke', 'clear']) unsub.push(named.on(topic, m => { if (!m.sameTab) { if (topic === 'stroke' && m.data && m.data.pk && m.data.s) pkOf.set(m.data.s.id, m.data.pk); h.message(topic, m.data); } }));
    } catch (e) { named = null; }
  }
  if (roomRef) {
    unsub.push(roomRef.onSnapshot(s => { if (!s.exists) return; const d = s.data() || {}; if (d.pic) gotPic = true; h.message('state', { pic: d.pic, f: d.f }); }, () => { }));
    unsub.push(inkCol.onSnapshot(snap => {
      const map = {};
      snap.docChanges().forEach(ch => { if (ch.type === 'removed') return; const d = ch.doc.data() || {}; if (d.s && typeof d.s === 'object') for (const id in d.s) { pkOf.set(id, ch.doc.id); map[id] = d.s[id]; } });
      if (Object.keys(map).length) h.message('state', { s: map });
    }, () => { }));
  }
  function send(type, data, quiet) {
    let pk = null;
    if (type === 'stroke' && data && data.s) {
      const size = JSON.stringify(data.s).length;
      if (packBytes + size > 180000) { packN++; packBytes = 0; }
      packBytes += size; pk = WRITER + '-' + packN; pkOf.set(data.s.id, pk);
      if (inkCol) packW(pk).put({ s: { [data.s.id]: data.s } });
    }
    if (named && !quiet) named.emit(type, pk ? { ...data, pk } : data).catch(() => { });
    if (!db) return;
    if (type === 'paint') { const f = {}; (Array.isArray(data.i) ? data.i : [data.i]).forEach((i, k) => { f[i] = Array.isArray(data.cs) ? data.cs[k] : data.c; }); roomW.put({ f }); }
    if (type === 'unstroke') { const by = {}; data.ids.forEach(id => { const p = pkOf.get(id); if (p) (by[p] = by[p] || {})[id] = null; }); for (const p in by) packW(p).put({ s: by[p] }); }
    if (type === 'clear') {
      const f = {}; for (let i = 0; i < (data.n || 0); i++) f[i] = '#ffffff'; roomW.put({ f });
      const by = {}; pkOf.forEach((p, id) => { (by[p] = by[p] || {})[id] = null; }); for (const p in by) packW(p).put({ s: by[p] });
    }
  }
  return {
    send: (type, data) => send(type, data, false),
    setCursor(x, y) { if (named) named.presence({ x, y }).catch(() => { }); },
    async leave() { unsub.forEach(u => { try { u(); } catch (e) { } }); if (named) await named.leave().catch(() => { }); }
  };
}

CT.platform = {
  kind: 'claude',
  ready: Promise.all([use('room'), use('db'), use('user'), use('downloads')]).then(async ([room, db, user, dl]) => {
    let uid = null; if (user) { try { uid = await user.id(); } catch (e) { } }
    const api = { room, db };
    const col = db && uid ? db.collection('data/users/' + uid) : null;
    const net = {
      available: !!(room || db),
      note: 'Share this page with your partner as a Contributor so they can color too.',
      host: (key, me, getState, h) => start(api, key, me, 'host', getState, h),
      join: (key, me, h) => start(api, key, me, 'join', null, h)
    };
    const store = col ? {
      available: true,
      note: 'Only you can see this gallery. Rooms are also autosaved to their key.',
      onChange(fn) { col.orderBy('at', 'desc').limit(48).onSnapshot(s => fn(s.docs.filter(d => d.id.startsWith('art-')).map(d => ({ ...d.data(), id: d.id }))), () => fn([])); },
      async save(item) {
        const body = JSON.parse(JSON.stringify(item)); delete body.id;
        if (JSON.stringify(body).length > 240000) throw Object.assign(new Error('too large'), { code: 'too_large' });
        await col.doc(String(item.id).replace(/[^a-z0-9-]/g, '').slice(0, 120)).set(body);
      },
      async remove(id) { await col.doc(id).delete(); }
    } : { available: false, note: 'Your gallery works on the published page when you are signed in.', async save() { throw new Error('Saving to a gallery needs the published page and a signed-in account.'); }, async remove() { } };
    const files = { async save(name, data) { if (!dl) throw new Error('Downloads are not available here.'); await dl.save({ filename: name, data }); } };
    return { kind: 'claude', net, store, files };
  })
};
})();
