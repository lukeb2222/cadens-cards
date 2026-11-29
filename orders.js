// Order storage for Caden's Cards.
// TEST MODE: orders are saved in this browser only (localStorage). That is enough to try the whole flow —
// checkout, order number, tracking page, admin dashboard — on one computer, but a customer's order will
// NOT show up on Caden's computer. To go live, replace the four functions below with calls to a real
// database (for example Supabase or Firebase); nothing else on the site needs to change.
window.Orders = (() => {
  const KEY = 'cc-orders';
  const STATUSES = ['Paid', 'Packing', 'Shipped', 'Delivered'];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const write = list => localStorage.setItem(KEY, JSON.stringify(list));
  const newId = list => {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let id;
    do { id = 'CC-' + Array.from({ length: 6 }, () => abc[Math.random() * abc.length | 0]).join(''); } while (list.some(o => o.id === id));
    return id;
  };
  return {
    STATUSES,
    all: () => read().sort((a, b) => b.created - a.created),
    get: id => read().find(o => o.id === String(id || '').trim().toUpperCase()),
    create(data) {
      const list = read(), now = Date.now();
      const order = { id: newId(list), created: now, status: 'Paid', tracking: '', history: [{ status: 'Paid', at: now }], ...data };
      list.push(order); write(list);
      return order;
    },
    update(id, patch) {
      const list = read(), o = list.find(x => x.id === id);
      if (!o) return null;
      if (patch.status && patch.status !== o.status) o.history.push({ status: patch.status, at: Date.now() });
      Object.assign(o, patch); write(list);
      return o;
    },
    remove(id) { write(read().filter(o => o.id !== id)); }
  };
})();
