// Order storage for Caden's Cards.
// LIVE: when config.js has an admin key, orders are shared: customers and Caden see the same orders.
// TEST: otherwise orders are saved in this browser only, so the whole flow can be tried on one computer.
window.Orders = (() => {
  const cfg = window.CC_CONFIG || {};
  const live = !!(cfg.adminPub && cfg.relays && cfg.relays.length);
  const STATUSES = ['Paid', 'Packing', 'Shipped', 'Delivered'];
  const norm = id => String(id || '').trim().toUpperCase();

  /* ---------- test mode: this browser only ---------- */
  const KEY = 'cc-orders';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const write = list => localStorage.setItem(KEY, JSON.stringify(list));
  const local = {
    async all() { return read().sort((a, b) => b.created - a.created); },
    async get(id) { return read().find(o => o.id === norm(id)) || null; },
    async create(data) {
      const list = read(), now = Date.now(), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let id;
      do { id = 'CC-' + Array.from({ length: 6 }, () => abc[Math.random() * abc.length | 0]).join(''); } while (list.some(o => o.id === id));
      const order = { id, created: now, status: 'Paid', tracking: '', history: [{ status: 'Paid', at: now }], ...data };
      list.push(order); write(list);
      return order;
    },
    async update(id, patch) {
      const list = read(), o = list.find(x => x.id === id);
      if (!o) return null;
      if (patch.status && patch.status !== o.status) o.history.push({ status: patch.status, at: Date.now() });
      Object.assign(o, patch); write(list);
      return o;
    },
    async remove(id) { write(read().filter(o => o.id !== id)); },
    async signIn(email, pass) { if (pass !== cfg.testPasscode) throw new Error('Wrong passcode.'); sessionStorage.setItem('cc-admin', '1'); },
    async signOut() { sessionStorage.removeItem('cc-admin'); },
    async isAdmin() { return !!sessionStorage.getItem('cc-admin'); }
  };

  /* ---------- live mode: encrypted records on public relays ----------
     Each order is one signed record on several free relay servers (the Nostr protocol).
     - The customer's browser writes the order. Items and total are readable by order number;
       name, email and payment note are encrypted so only the admin key can read them.
     - Status changes are records signed with the admin key, so only Caden can make them.
     Relays are free and best-effort, so every record is written to all of them. */
  const KIND = 30078, LIB = 'https://cdn.jsdelivr.net/npm/nostr-tools@2.26.1/lib/nostr.bundle.js';
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const unhex = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
  const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  let libReady, pool;
  const N = () => libReady || (libReady = new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = LIB;
    s.onload = () => { pool = new window.NostrTools.SimplePool(); ok(window.NostrTools); };
    s.onerror = () => fail(new Error('Could not load the order system.'));
    document.head.appendChild(s);
  }));
  async function publish(ev) {
    const res = await Promise.allSettled(pool.publish(cfg.relays, ev).map(p => timeout(p, 7000)));
    if (!res.some(r => r.status === 'fulfilled')) throw new Error('No order server accepted the record.');
  }
  async function query(filter) {
    const n = await N();
    const got = await Promise.allSettled(cfg.relays.map(r => timeout(pool.querySync([r], filter, { maxWait: 4000 }), 6000)));
    if (!got.some(g => g.status === 'fulfilled')) throw new Error('Could not reach the order servers.');
    const seen = new Map();
    got.forEach(g => g.status === 'fulfilled' && g.value.forEach(e => { if (n.verifyEvent(e)) seen.set(e.id, e); }));
    return [...seen.values()];
  }
  const tag = (e, k) => (e.tags.find(t => t[0] === k) || [])[1] || '';
  const parse = e => { try { return JSON.parse(e.content); } catch { return null; } };
  const adminKey = () => sessionStorage.getItem('cc-admin-key');
  const now = () => Math.floor(Date.now() / 1000);

  // Turn raw records into orders. Earliest order record per number wins; latest admin status wins.
  function merge(n, orderEvs, statusEvs, sk) {
    const states = new Map();
    statusEvs.filter(e => e.pubkey === cfg.adminPub).sort((a, b) => a.created_at - b.created_at)
      .forEach(e => { const c = parse(e); if (c) states.set(tag(e, 'd').replace('cc-status:', ''), { ...c, at: e.created_at }); });
    const out = new Map();
    orderEvs.sort((a, b) => a.created_at - b.created_at).forEach(e => {
      const c = parse(e), id = tag(e, 'd').replace('cc-order:', '');
      if (!c || !c.pub || c.pub.id !== id || out.has(id) || tag(e, 'p') !== cfg.adminPub) return;
      const st = states.get(id) || {};
      if (st.deleted) return;
      let priv = {};
      if (sk && c.enc) { try { priv = JSON.parse(n.nip44.v2.decrypt(c.enc, n.nip44.v2.utils.getConversationKey(unhex(sk), e.pubkey))); } catch {} }
      const p = c.pub, items = Array.isArray(p.items) ? p.items.slice(0, 100) : [];
      out.set(id, {
        id, created: +p.created || e.created_at * 1000, items, subtotal: +p.subtotal || 0, shipping: +p.shipping || 0, total: +p.total || 0,
        status: st.status || 'Paid', tracking: st.tracking || '', history: st.history || [{ status: 'Paid', at: +p.created || e.created_at * 1000 }],
        payment: priv.payment || '', customer: priv.customer || { name: '', email: '' }, _at: st.at || 0
      });
    });
    return [...out.values()];
  }
  let cache = new Map();
  async function putState(id, change) {
    const n = await N(), o = cache.get(id), sk = adminKey();
    if (!o || !sk) throw new Error('Not signed in.');
    const history = change.status && change.status !== o.status ? [...o.history, { status: change.status, at: Date.now() }] : o.history;
    const next = { ...o, ...change, history };
    const at = Math.max(now(), o._at + 1);
    await publish(n.finalizeEvent({
      kind: KIND, created_at: at, tags: [['d', 'cc-status:' + id], ['t', 'cc-status']],
      content: JSON.stringify({ status: next.status, tracking: next.tracking, history, deleted: !!change.deleted })
    }, unhex(sk)));
    next._at = at; cache.set(id, next);
    return next;
  }
  const remote = {
    async all() {
      const n = await N();
      const [orders, states] = await Promise.all([
        query({ kinds: [KIND], '#p': [cfg.adminPub], '#t': ['cc-order'], limit: 1000 }),
        query({ kinds: [KIND], authors: [cfg.adminPub], '#t': ['cc-status'], limit: 1000 })
      ]);
      const list = merge(n, orders, states, adminKey()).sort((a, b) => b.created - a.created);
      cache = new Map(list.map(o => [o.id, o]));
      return list;
    },
    async get(id) {
      id = norm(id);
      if (!/^CC-[A-Z0-9]{6}$/.test(id)) return null;
      const n = await N();
      const [orders, states] = await Promise.all([
        query({ kinds: [KIND], '#d': ['cc-order:' + id], '#p': [cfg.adminPub] }),
        query({ kinds: [KIND], authors: [cfg.adminPub], '#d': ['cc-status:' + id] })
      ]);
      return merge(n, orders, states, null)[0] || null;
    },
    async create(d) {
      const n = await N(), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', created = Date.now();
      const rnd = crypto.getRandomValues(new Uint8Array(6));
      const id = 'CC-' + Array.from(rnd, x => abc[x % abc.length]).join('');
      const sk = n.generateSecretKey(); // one-time key for this order
      const pub = { id, created, items: d.items, subtotal: d.subtotal, shipping: d.shipping, total: d.total };
      const enc = n.nip44.v2.encrypt(JSON.stringify({ payment: d.payment || '', customer: d.customer || {} }), n.nip44.v2.utils.getConversationKey(sk, cfg.adminPub));
      await publish(n.finalizeEvent({
        kind: KIND, created_at: now(), tags: [['d', 'cc-order:' + id], ['p', cfg.adminPub], ['t', 'cc-order']],
        content: JSON.stringify({ pub, enc })
      }, sk));
      return { ...pub, status: 'Paid', tracking: '', history: [{ status: 'Paid', at: created }], payment: d.payment, customer: d.customer };
    },
    async update(id, patch) {
      const change = {};
      if ('status' in patch) change.status = patch.status;
      if ('tracking' in patch) change.tracking = patch.tracking;
      return putState(id, change);
    },
    async remove(id) { await putState(id, { deleted: true }); cache.delete(id); },
    async signIn(email, pass) {
      const n = await N();
      let key = String(pass || '').trim().toLowerCase();
      try { if (key.startsWith('nsec')) key = hex(n.nip19.decode(key).data); } catch { key = ''; }
      let match = false;
      try { match = /^[0-9a-f]{64}$/.test(key) && n.getPublicKey(unhex(key)) === cfg.adminPub; } catch {}
      if (!match) throw new Error('That is not the admin key.');
      sessionStorage.setItem('cc-admin-key', key);
    },
    async signOut() { sessionStorage.removeItem('cc-admin-key'); },
    async isAdmin() {
      const key = adminKey();
      if (!key) return false;
      return (await N()).getPublicKey(unhex(key)) === cfg.adminPub;
    }
  };

  return { STATUSES, live, ...(live ? remote : local) };
})();
