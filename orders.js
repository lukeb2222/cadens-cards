// Order storage for Caden's Cards.
// LIVE: when config.js has Supabase details, orders go to the shared database (see supabase/schema.sql).
// TEST: otherwise orders are saved in this browser only, so the whole flow can be tried on one computer.
window.Orders = (() => {
  const cfg = window.CC_CONFIG || {};
  const live = !!(cfg.supabaseUrl && cfg.supabaseKey);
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

  /* ---------- live mode: Supabase ---------- */
  let sbReady;
  const sb = () => sbReady || (sbReady = new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = () => ok(window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey));
    s.onerror = () => fail(new Error('Could not reach the order database.'));
    document.head.appendChild(s);
  }));
  const shape = r => r && {
    id: r.id, created: new Date(r.created_at).getTime(), status: r.status, tracking: r.tracking || '', history: r.history || [],
    items: r.items || [], subtotal: +r.subtotal || 0, shipping: +r.shipping || 0, total: +r.total || 0, payment: r.payment || '',
    customer: { name: r.customer_name || '', email: r.customer_email || '' }
  };
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const remote = {
    async all() { return ok(await (await sb()).from('orders').select('*').order('created_at', { ascending: false })).map(shape); },
    async get(id) { return shape(ok(await (await sb()).rpc('get_order', { p_id: norm(id) }))); },
    async create(d) {
      return shape(ok(await (await sb()).rpc('create_order', {
        p_items: d.items, p_subtotal: d.subtotal, p_shipping: d.shipping, p_total: d.total,
        p_payment: d.payment || '', p_name: d.customer?.name || '', p_email: d.customer?.email || ''
      })));
    },
    async update(id, patch) {
      const row = {};
      if ('status' in patch) row.status = patch.status;
      if ('tracking' in patch) row.tracking = patch.tracking;
      return shape(ok(await (await sb()).from('orders').update(row).eq('id', id).select().single()));
    },
    async remove(id) { ok(await (await sb()).from('orders').delete().eq('id', id)); },
    async signIn(email, pass) {
      const c = await sb();
      const { error } = await c.auth.signInWithPassword({ email, password: pass });
      if (error) throw new Error('Wrong email or password.');
      if (!ok(await c.rpc('is_admin'))) { await c.auth.signOut(); throw new Error('That account is not an admin.'); }
    },
    async signOut() { await (await sb()).auth.signOut(); },
    async isAdmin() {
      const c = await sb();
      const { data } = await c.auth.getSession();
      return data.session ? !!ok(await c.rpc('is_admin')) : false;
    }
  };

  return { STATUSES, live, ...(live ? remote : local) };
})();
