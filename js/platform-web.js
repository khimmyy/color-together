// Web platform: live play over WebRTC with PeerJS (free public broker,
// no server of your own), artwork saved in this browser with IndexedDB,
// and files downloaded the normal way.
(function () {
'use strict';
const CT = window.CT = window.CT || {};
const PREFIX = 'color-together-v1-';   // keys become PeerJS ids: PREFIX + key
const TIMEOUT = 15000;

// ---------- live play ----------
function withTimeout(p, ms, msg) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]); }
function openPeer(id) {
  return new Promise((ok, no) => {
    const peer = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 });
    peer.once('open', () => ok(peer));
    peer.once('error', err => { peer.destroy(); no(err && err.type === 'unavailable-id' ? Object.assign(new Error('That key is already in use.'), { code: 'taken' }) : new Error('Could not reach the connection service. Check your internet and try again.')); });
  });
}

async function host(key, me, getState, h) {
  const peer = await withTimeout(openPeer(PREFIX + key), TIMEOUT, 'Could not reach the connection service. Check your internet and try again.');
  const guests = new Map(); // peer id -> { conn, name, role, x, y }
  let hostCur = { x: null, y: null };
  const list = () => [{ id: 'host', name: me.name, me: true, role: 'host', ...hostCur },
    ...[...guests.entries()].filter(([, g]) => g.name).map(([id, g]) => ({ id, name: g.name, me: false, role: g.role, x: g.x, y: g.y }))];
  const pushPeers = () => {
    h.peers(list());
    const plain = list().map(p => ({ id: p.id, name: p.name, role: p.role, x: p.x, y: p.y }));
    for (const [id, g] of guests) if (g.conn.open && g.name) g.conn.send({ k: 'peers', you: id, list: plain });
  };
  const relay = (msg, except) => { for (const [id, g] of guests) if (id !== except && g.conn.open && g.name) g.conn.send(msg); };
  peer.on('connection', conn => {
    conn.on('data', m => {
      if (!m || typeof m !== 'object') return;
      const g = guests.get(conn.peer);
      if (m.k === 'hello' && !g) {
        const players = [...guests.values()].filter(x => x.role === 'player').length;
        const role = players < 1 ? 'player' : 'watcher';
        guests.set(conn.peer, { conn, name: String(m.name || 'Player').slice(0, 20), role, x: null, y: null });
        conn.send({ k: 'state', state: { ...getState(), full: true } });
        pushPeers();
      } else if (g && m.k === 'op' && g.role === 'player' && typeof m.type === 'string') {
        h.message(m.type, m.data); relay({ k: 'op', type: m.type, data: m.data }, conn.peer);
      } else if (g && m.k === 'cur') {
        g.x = typeof m.x === 'number' ? m.x : null; g.y = typeof m.y === 'number' ? m.y : null;
        h.peers(list()); relay({ k: 'cur', id: conn.peer, x: g.x, y: g.y }, conn.peer);
      }
    });
    const drop = () => { if (guests.delete(conn.peer)) pushPeers(); };
    conn.on('close', drop); conn.on('error', drop);
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
  h.peers(list());
  return {
    send(type, data) { relay({ k: 'op', type, data }); },
    setCursor(x, y) { hostCur = { x, y }; relay({ k: 'cur', id: 'host', x, y }); },
    async leave() { peer.destroy(); }
  };
}

async function join(key, me, h) {
  const peer = await withTimeout(openPeer(null), TIMEOUT, 'Could not reach the connection service. Check your internet and try again.');
  const conn = peer.connect(PREFIX + key, { reliable: true });
  await withTimeout(new Promise((ok, no) => {
    conn.on('open', ok);
    peer.on('error', err => no(new Error(err && err.type === 'peer-unavailable' ? 'No room is open with that key. Check the key, and ask the host to open the room first.' : 'Could not connect to your partner. Try again.')));
  }), TIMEOUT, 'No room answered with that key. Check the key, and ask the host to open the room first.').catch(e => { peer.destroy(); throw e; });
  let peers = [], you = null, ended = false;
  const render = () => h.peers(peers.map(p => ({ ...p, me: p.id === you })));
  conn.on('data', m => {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'state') h.message('state', m.state);
    else if (m.k === 'op' && typeof m.type === 'string') h.message(m.type, m.data);
    else if (m.k === 'peers' && Array.isArray(m.list)) { you = m.you; peers = m.list.map(p => ({ id: String(p.id), name: String(p.name || 'Player').slice(0, 20), role: ['host', 'player', 'watcher'].includes(p.role) ? p.role : 'watcher', x: p.x, y: p.y })); render(); }
    else if (m.k === 'cur') { const p = peers.find(q => q.id === m.id); if (p) { p.x = m.x; p.y = m.y; render(); } }
  });
  const end = () => { if (ended) return; ended = true; peer.destroy(); h.end('The host closed the room. Your copy is saved in your gallery, so you can keep coloring or host it again.'); };
  conn.on('close', end); conn.on('error', end);
  conn.send({ k: 'hello', name: me.name });
  return {
    send(type, data) { if (conn.open) conn.send({ k: 'op', type, data }); },
    setCursor(x, y) { if (conn.open) conn.send({ k: 'cur', x, y }); },
    async leave() { ended = true; peer.destroy(); }
  };
}

// ---------- saving (IndexedDB) ----------
const listeners = [];
let dbp = null;
function idb() {
  if (!dbp) dbp = new Promise((ok, no) => {
    if (!window.indexedDB) return no(new Error('no idb'));
    const rq = indexedDB.open('color-together', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('art', { keyPath: 'id' });
    rq.onsuccess = () => ok(rq.result); rq.onerror = () => no(rq.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const db = await idb();
  return new Promise((ok, no) => { const t = db.transaction('art', mode), st = t.objectStore('art'), r = fn(st); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); });
}
async function all() { return (await tx('readonly', st => st.getAll())) || []; }
async function notify() { try { const l = await all(); listeners.forEach(fn => fn(l)); } catch (e) { } }
const store = {
  available: true,
  note: 'Saved in this browser on this device. Use "File" to move a piece to another device.',
  onChange(fn) { listeners.push(fn); all().then(fn).catch(() => { store.available = false; fn([]); }); },
  async save(item) { await tx('readwrite', st => st.put(JSON.parse(JSON.stringify(item)))); notify(); },
  async autosave(item) { return store.save(item); },
  async remove(id) { await tx('readwrite', st => st.delete(id)); notify(); }
};

// ---------- files ----------
const files = {
  async save(name, data) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
};

const net = {
  available: typeof window.Peer === 'function',
  note: 'Live play connects the two of you directly. The key is only used to find each other.',
  host, join
};
CT.platform = { kind: 'web', ready: Promise.resolve({ kind: 'web', net, store, files }) };
})();
