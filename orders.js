// Shared storage for Caden's Cards: Orders (purchases) and Requests (cards customers ask Caden to find).
// LIVE: when config.js has an admin key, records are shared: customers and Caden see the same ones.
// TEST: otherwise they are saved in this browser only, so the whole flow can be tried on one computer.
(() => {
  const cfg = window.CC_CONFIG || {};
  const live = !!(cfg.adminPub && cfg.relays && cfg.relays.length);
  const norm = id => String(id || '').trim().toUpperCase();
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newId = prefix => prefix + Array.from(crypto.getRandomValues(new Uint8Array(6)), x => ABC[x % ABC.length]).join('');

  // The two kinds of record. pub = readable by anyone who has the number; priv = only the admin key can read.
  const KINDS = {
    order: {
      prefix: 'CC-', rec: 'cc-order', st: 'cc-status', key: 'cc-orders', first: 'Paid',
      statuses: ['Paid', 'Packing', 'Shipped', 'Delivered'],
      pub: d => ({ items: d.items, subtotal: d.subtotal, shipping: d.shipping, total: d.total }),
      priv: d => ({ payment: d.payment || '', customer: d.customer || {} }),
      fix: o => ({ ...o, items: Array.isArray(o.items) ? o.items.slice(0, 100) : [], subtotal: +o.subtotal || 0, shipping: +o.shipping || 0, total: +o.total || 0,
                   payment: o.payment || '', customer: o.customer || { name: '', email: '' } })
    },
    request: {
      prefix: 'CR-', rec: 'cc-req', st: 'cc-rstatus', key: 'cc-requests', first: 'New',
      statuses: ['New', 'Searching', 'Found', 'Ordered'],
      pub: d => ({ card: d.card, set: d.set, condition: d.condition, budget: d.budget }),
      priv: d => ({ notes: d.notes || '', customer: d.customer || {} }),
      fix: o => ({ ...o, card: String(o.card || ''), set: String(o.set || ''), condition: String(o.condition || ''), budget: +o.budget || 0,
                   notes: o.notes || '', customer: o.customer || { name: '', email: '' } })
    }
  };

  /* ---------- test mode: this browser only ---------- */
  function localStore(k) {
    const read = () => { try { return JSON.parse(localStorage.getItem(k.key) || '[]'); } catch { return []; } };
    const write = list => localStorage.setItem(k.key, JSON.stringify(list));
    return {
      async all() { return read().sort((a, b) => b.created - a.created); },
      async get(id) { return read().find(o => o.id === norm(id)) || null; },
      async create(data) {
        const list = read(), now = Date.now();
        let id; do { id = newId(k.prefix); } while (list.some(o => o.id === id));
        const rec = k.fix({ id, created: now, status: k.first, tracking: '', note: '', history: [{ status: k.first, at: now }], ...k.pub(data), ...k.priv(data) });
        list.push(rec); write(list);
        return rec;
      },
      async update(id, patch) {
        const list = read(), o = list.find(x => x.id === id);
        if (!o) return null;
        if (patch.status && patch.status !== o.status) o.history.push({ status: patch.status, at: Date.now() });
        Object.assign(o, patch); write(list);
        return o;
      },
      async remove(id) { write(read().filter(o => o.id !== id)); }
    };
  }
  const localAuth = {
    async signIn(email, pass) { if (pass !== cfg.testPasscode) throw new Error('Wrong passcode.'); sessionStorage.setItem('cc-admin', '1'); },
    async signOut() { sessionStorage.removeItem('cc-admin'); },
    async isAdmin() { return !!sessionStorage.getItem('cc-admin'); }
  };

  /* ---------- live mode: encrypted records on public relays ----------
     Each order or request is one signed record on several free relay servers (the Nostr protocol).
     - The customer's browser writes the record. The "pub" part is readable by its number;
       the "priv" part (name, email, notes) is encrypted so only the admin key can read it.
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
    if (!res.some(r => r.status === 'fulfilled')) throw new Error('No server accepted the record.');
  }
  async function query(filter) {
    const n = await N();
    const got = await Promise.allSettled(cfg.relays.map(r => timeout(pool.querySync([r], filter, { maxWait: 4000 }), 6000)));
    if (!got.some(g => g.status === 'fulfilled')) throw new Error('Could not reach the servers.');
    const seen = new Map();
    got.forEach(g => g.status === 'fulfilled' && g.value.forEach(e => { if (n.verifyEvent(e)) seen.set(e.id, e); }));
    return [...seen.values()];
  }
  const tag = (e, t) => (e.tags.find(x => x[0] === t) || [])[1] || '';
  const parse = e => { try { return JSON.parse(e.content); } catch { return null; } };
  const adminKey = () => sessionStorage.getItem('cc-admin-key');
  const now = () => Math.floor(Date.now() / 1000);

  function remoteStore(k) {
    const idRe = new RegExp('^' + k.prefix + '[A-Z0-9]{6}$');
    let cache = new Map();
    // Earliest record per number wins; latest admin-signed status wins.
    function merge(n, recs, states, sk) {
      const st = new Map();
      states.filter(e => e.pubkey === cfg.adminPub).sort((a, b) => a.created_at - b.created_at)
        .forEach(e => { const c = parse(e); if (c) st.set(tag(e, 'd').slice(k.st.length + 1), { ...c, at: e.created_at }); });
      const out = new Map();
      recs.sort((a, b) => a.created_at - b.created_at).forEach(e => {
        const c = parse(e), id = tag(e, 'd').slice(k.rec.length + 1);
        if (!c || !c.pub || c.pub.id !== id || !idRe.test(id) || out.has(id) || tag(e, 'p') !== cfg.adminPub) return;
        const s = st.get(id) || {};
        if (s.deleted) return;
        let priv = {};
        if (sk && c.enc) { try { priv = JSON.parse(n.nip44.v2.decrypt(c.enc, n.nip44.v2.utils.getConversationKey(unhex(sk), e.pubkey))); } catch {} }
        const created = +c.pub.created || e.created_at * 1000;
        out.set(id, k.fix({ ...c.pub, ...priv, id, created, status: s.status || k.first, tracking: s.tracking || '', note: s.note || '',
                            history: s.history || [{ status: k.first, at: created }], _at: s.at || 0 }));
      });
      return [...out.values()];
    }
    async function putState(id, change) {
      const n = await N(), o = cache.get(id), sk = adminKey();
      if (!o || !sk) throw new Error('Not signed in.');
      const history = change.status && change.status !== o.status ? [...o.history, { status: change.status, at: Date.now() }] : o.history;
      const next = { ...o, ...change, history };
      const at = Math.max(now(), o._at + 1);
      await publish(n.finalizeEvent({
        kind: KIND, created_at: at, tags: [['d', k.st + ':' + id], ['t', k.st]],
        content: JSON.stringify({ status: next.status, tracking: next.tracking, note: next.note, history, deleted: !!change.deleted })
      }, unhex(sk)));
      next._at = at; cache.set(id, next);
      return next;
    }
    return {
      async all() {
        const n = await N();
        const [recs, states] = await Promise.all([
          query({ kinds: [KIND], '#p': [cfg.adminPub], '#t': [k.rec], limit: 1000 }),
          query({ kinds: [KIND], authors: [cfg.adminPub], '#t': [k.st], limit: 1000 })
        ]);
        const list = merge(n, recs, states, adminKey()).sort((a, b) => b.created - a.created);
        cache = new Map(list.map(o => [o.id, o]));
        return list;
      },
      async get(id) {
        id = norm(id);
        if (!idRe.test(id)) return null;
        const n = await N();
        const [recs, states] = await Promise.all([
          query({ kinds: [KIND], '#d': [k.rec + ':' + id], '#p': [cfg.adminPub] }),
          query({ kinds: [KIND], authors: [cfg.adminPub], '#d': [k.st + ':' + id] })
        ]);
        return merge(n, recs, states, null)[0] || null;
      },
      async create(d) {
        const n = await N(), created = Date.now(), id = newId(k.prefix);
        const sk = n.generateSecretKey(); // one-time key for this record
        const pub = { id, created, ...k.pub(d) }, priv = k.priv(d);
        const enc = n.nip44.v2.encrypt(JSON.stringify(priv), n.nip44.v2.utils.getConversationKey(sk, cfg.adminPub));
        await publish(n.finalizeEvent({
          kind: KIND, created_at: now(), tags: [['d', k.rec + ':' + id], ['p', cfg.adminPub], ['t', k.rec]],
          content: JSON.stringify({ pub, enc })
        }, sk));
        return k.fix({ ...pub, ...priv, status: k.first, tracking: '', note: '', history: [{ status: k.first, at: created }] });
      },
      async update(id, patch) {
        const change = {};
        ['status', 'tracking', 'note'].forEach(f => { if (f in patch) change[f] = patch[f]; });
        return putState(id, change);
      },
      async remove(id) { await putState(id, { deleted: true }); cache.delete(id); }
    };
  }
  const remoteAuth = {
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

  const store = live ? remoteStore : localStore;
  window.Orders = { STATUSES: KINDS.order.statuses, live, ...store(KINDS.order), ...(live ? remoteAuth : localAuth) };
  window.Requests = { STATUSES: KINDS.request.statuses, live, ...store(KINDS.request) };
})();
