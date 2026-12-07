// Web platform: live play, artwork saved in this browser with IndexedDB,
// and files downloaded the normal way.
//
// Live play has two ways to connect, and the host listens on both:
// 1. Direct (WebRTC through PeerJS's free broker). Fast, but it can fail when
//    the two devices are on different networks (mobile data, strict routers).
// 2. Relay (MQTT over secure WebSocket through free public brokers). Works on
//    any network. A player falls back to it when the direct link doesn't open.
(function () {
'use strict';
const CT = window.CT = window.CT || {};
const VERSION = CT.VERSION;
const PREFIX = 'color-together-v1-';   // PeerJS ids: PREFIX + key
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const SERVICE_ERR = 'Could not reach the connection service. Check your internet and try again.';
const NO_ROOM = 'No room answered with that key. Check the key, and make sure the host\'s page is open and on screen.';
const OLD = 'You and your partner have different versions of Color Together. Both of you reload the page, then try again.';
const PING = 8000, SILENT = 60000;

// ---------- helpers ----------
function withTimeout(p, ms, msg) { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(msg)), ms); })]).finally(() => clearTimeout(t)); }
const rid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
async function topicFor(key) {
  let h = key;
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('color-together:' + key)); h = [...new Uint8Array(b)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { }
  return 'color-together/v1/' + h;
}
function openPeer(id) {
  return new Promise((ok, no) => {
    const peer = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 });
    peer.once('open', () => ok(peer));
    peer.once('error', err => { peer.destroy(); no(err && err.type === 'unavailable-id' ? Object.assign(new Error('That key is already in use.'), { code: 'taken' }) : new Error(SERVICE_ERR)); });
  });
}
function openBroker(url, opts = {}) {
  return new Promise((ok, no) => {
    if (!window.mqtt) return no(new Error('no relay'));
    const c = window.mqtt.connect(url, { connectTimeout: 7000, reconnectPeriod: 2000, clean: true, clientId: 'ct-' + rid(), ...opts });
    const fail = () => { c.end(true); no(new Error('relay down')); };
    const t = setTimeout(fail, 8000);
    c.once('connect', () => { clearTimeout(t); ok(c); });
  });
}
const send = (c, topic, obj) => { try { c.publish(topic, JSON.stringify(obj)); } catch (e) { } };
const parse = buf => { try { const m = JSON.parse(String(buf)); return m && typeof m === 'object' ? m : null; } catch (e) { return null; } };

// ---------- host ----------
async function host(key, me, getState, h) {
  const base = await topicFor(key);
  // Direct and relay start together; the room opens if either works.
  const [direct, relays] = await Promise.all([
    withTimeout(openPeer(PREFIX + key), 15000, SERVICE_ERR).then(p => ({ peer: p }), e => ({ err: e })),
    Promise.all(BROKERS.map(u => openBroker(u, { will: { topic: base + '/all', payload: JSON.stringify({ k: 'bye' }), qos: 0, retain: false } }).catch(() => null))).then(l => l.filter(Boolean))
  ]);
  if (direct.err && direct.err.code === 'taken') { relays.forEach(c => c.end(true)); throw direct.err; }
  if (direct.err && !relays.length) throw direct.err;

  const guests = new Map(); // id -> { send, name, role, x, y, seen }
  let hostCur = { x: null, y: null };
  const list = () => [{ id: 'host', name: me.name, me: true, role: 'host', ...hostCur },
    ...[...guests.entries()].filter(([, g]) => g.name).map(([id, g]) => ({ id, name: g.name, me: false, role: g.role, x: g.x, y: g.y }))];
  const pushPeers = () => {
    h.peers(list());
    const plain = list().map(p => ({ id: p.id, name: p.name, role: p.role, x: p.x, y: p.y }));
    for (const [id, g] of guests) g.send({ k: 'peers', you: id, list: plain });
  };
  const relay = (msg, except) => { for (const [id, g] of guests) if (id !== except) g.send(msg); };
  const drop = id => { if (guests.delete(id)) pushPeers(); };
  const onGuest = (id, m, sendTo) => {
    if (!m || typeof m !== 'object') return;
    const g = guests.get(id);
    if (g) g.seen = Date.now();
    if (m.k === 'hello') {
      if (m.v !== VERSION) { sendTo({ k: 'old', v: VERSION }); return; }
      if (!g) {
        const players = [...guests.values()].filter(x => x.role === 'player').length;
        guests.set(id, { send: sendTo, name: String(m.name || 'Player').slice(0, 20), role: players < 1 ? 'player' : 'watcher', x: null, y: null, seen: Date.now() });
      }
      sendTo({ k: 'state', v: VERSION, state: { ...getState(), full: true } });
      pushPeers();
    } else if (g && m.k === 'op' && g.role === 'player' && typeof m.type === 'string') {
      h.message(m.type, m.data); relay({ k: 'op', type: m.type, data: m.data }, id);
    } else if (g && m.k === 'cur') {
      g.x = typeof m.x === 'number' ? m.x : null; g.y = typeof m.y === 'number' ? m.y : null;
      h.peers(list()); relay({ k: 'cur', id, x: g.x, y: g.y }, id);
    } else if (g && m.k === 'bye') drop(id);
  };

  const peer = direct.peer;
  if (peer) {
    peer.on('connection', conn => {
      const id = 'd-' + conn.peer, sendTo = msg => { if (conn.open) conn.send(msg); };
      conn.on('data', m => onGuest(id, m, sendTo));
      conn.on('close', () => drop(id)); conn.on('error', () => drop(id));
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
  }
  relays.forEach(c => {
    c.subscribe(base + '/h');
    c.on('message', (topic, buf) => {
      const m = parse(buf);
      if (!m || typeof m.from !== 'string' || !/^[a-z0-9]{4,24}$/.test(m.from)) return;
      const id = 'r-' + m.from, to = base + '/g/' + m.from;
      onGuest(id, m, msg => send(c, to, msg));
    });
  });
  const tick = setInterval(() => {
    const now = Date.now();
    for (const [id, g] of guests) {
      if (id.startsWith('r-') && now - g.seen > SILENT) drop(id);
      else if (id.startsWith('r-')) g.send({ k: 'ping' });
    }
  }, PING);
  h.peers(list());
  return {
    via: peer && relays.length ? 'both' : peer ? 'direct' : 'relay',
    send(type, data) { relay({ k: 'op', type, data }); },
    setCursor(x, y) { hostCur = { x, y }; relay({ k: 'cur', id: 'host', x, y }); },
    async leave() {
      clearInterval(tick);
      relays.forEach(c => { send(c, base + '/all', { k: 'bye' }); setTimeout(() => c.end(true), 300); });
      if (peer) peer.destroy();
    }
  };
}

// ---------- player ----------
// Both ways deliver the same messages; this turns them into app events.
function guestSide(h, sendRaw, close) {
  let peers = [], you = null, ended = false, gotState = null, failState = null;
  const ready = new Promise((ok, no) => { gotState = ok; failState = no; });
  const render = () => h.peers(peers.map(p => ({ ...p, me: p.id === you })));
  const end = msg => { if (ended) return; ended = true; close(); h.end(msg || 'The host closed the room. Your copy is saved in your gallery, so you can keep coloring or host it again.'); };
  const on = m => {
    if (!m || typeof m !== 'object' || ended) return;
    if (m.k === 'old') { failState(Object.assign(new Error(OLD), { code: 'old' })); return; }
    if (m.k === 'state') {
      if (m.v !== VERSION) { failState(Object.assign(new Error(OLD), { code: 'old' })); return; }
      h.message('state', m.state); gotState();
    } else if (m.k === 'op' && typeof m.type === 'string') h.message(m.type, m.data);
    else if (m.k === 'peers' && Array.isArray(m.list)) { you = m.you; peers = m.list.map(p => ({ id: String(p.id), name: String(p.name || 'Player').slice(0, 20), role: ['host', 'player', 'watcher'].includes(p.role) ? p.role : 'watcher', x: p.x, y: p.y })); render(); }
    else if (m.k === 'cur') { const p = peers.find(q => q.id === m.id); if (p) { p.x = m.x; p.y = m.y; render(); } }
    else if (m.k === 'bye') end();
  };
  return {
    on, ready, end, isEnded: () => ended,
    session: (via) => ({
      via,
      send(type, data) { if (!ended) sendRaw({ k: 'op', type, data }); },
      setCursor(x, y) { if (!ended) sendRaw({ k: 'cur', x, y }); },
      async leave() { if (ended) return; ended = true; sendRaw({ k: 'bye' }); setTimeout(close, 200); }
    })
  };
}

async function joinDirect(key, me, h) {
  const peer = await withTimeout(openPeer(null), 8000, SERVICE_ERR);
  try {
    const conn = peer.connect(PREFIX + key, { reliable: true });
    await withTimeout(new Promise((ok, no) => { conn.on('open', ok); peer.on('error', no); }), 8000, 'no direct link');
    const g = guestSide(h, m => { if (conn.open) conn.send(m); }, () => peer.destroy());
    conn.on('data', g.on);
    conn.on('close', () => g.end()); conn.on('error', () => g.end());
    conn.send({ k: 'hello', name: me.name, v: VERSION });
    await withTimeout(g.ready, 10000, NO_ROOM);
    return g.session('direct');
  } catch (e) { peer.destroy(); throw e; }
}

async function joinRelay(key, me, h) {
  const base = await topicFor(key), id = rid();
  let c = null;
  for (const u of BROKERS) { try { c = await openBroker(u); break; } catch (e) { } }
  if (!c) throw new Error(SERVICE_ERR);
  let lastHeard = Date.now(), tick = null;
  const close = () => { clearInterval(tick); c.end(true); };
  const g = guestSide(h, m => send(c, base + '/h', { ...m, from: id }), close);
  c.on('message', (topic, buf) => { lastHeard = Date.now(); g.on(parse(buf)); });
  await new Promise(ok => c.subscribe([base + '/g/' + id, base + '/all'], () => ok()));
  const hello = () => send(c, base + '/h', { k: 'hello', name: me.name, v: VERSION, from: id });
  hello();
  const again = setInterval(hello, 3000);   // in case the host's relay was still reconnecting
  try { await withTimeout(g.ready, 15000, NO_ROOM); } catch (e) { clearInterval(again); close(); throw e; }
  clearInterval(again);
  tick = setInterval(() => {
    if (Date.now() - lastHeard > SILENT) g.end('Lost touch with the host. Your copy is saved in your gallery.');
    else send(c, base + '/h', { k: 'ping', from: id });
  }, PING);
  return g.session('relay');
}

async function join(key, me, h, status = () => { }) {
  let first = null;
  if (window.Peer) {
    status('Connecting directly to your partner…');
    try { return await joinDirect(key, me, h); } catch (e) { if (e.code === 'old') throw e; first = e; }
  }
  status('Trying the relay connection…');
  try { return await joinRelay(key, me, h); } catch (e) { throw e.code === 'old' || !first || e.message !== SERVICE_ERR ? e : first; }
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
  available: typeof window.Peer === 'function' || !!window.mqtt,
  note: 'Live play connects the two of you directly when it can, or through a free relay when it can\'t. The key is only used to find each other.',
  host, join
};
CT.platform = { kind: 'web', ready: Promise.resolve({ kind: 'web', net, store, files }) };
})();
