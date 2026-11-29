// Admin dashboard. In test mode it unlocks with the passcode in config.js;
// once the database is connected it uses Caden's real email + password login.
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + Number(n).toFixed(2);
  const when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const ALL = [...Orders.STATUSES, 'Cancelled'];
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); };
  let orders = [];

  if (Orders.live) {
    $('#email').hidden = false; $('#email').required = true;
    $('#pass').placeholder = 'Password';
    $('#gateMsg').textContent = 'Sign in with the admin account.';
    document.querySelector('.testbar').textContent = 'Admin · Payments are still in sandbox test mode';
  }
  $('#filter').innerHTML += ALL.map(s => `<option>${s}</option>`).join('');

  async function unlock() { $('#gate').hidden = true; $('#dash').hidden = false; $('#lock').hidden = false; await load(); }
  async function load() {
    try { orders = await Orders.all(); render(); }
    catch (e) { toast('Could not load orders: ' + e.message); }
  }
  $('#gateForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('#gateMsg').textContent = 'Checking…';
    try { await Orders.signIn($('#email').value.trim(), $('#pass').value); $('#pass').value = ''; await unlock(); }
    catch (err) { $('#gateMsg').textContent = err.message; $('#pass').value = ''; }
  });
  $('#lock').addEventListener('click', async e => { e.preventDefault(); await Orders.signOut(); location.reload(); });

  function render() {
    const q = $('#q').value.trim().toLowerCase(), f = $('#filter').value;
    const live = orders.filter(o => o.status !== 'Cancelled');
    $('#stats').innerHTML = [
      ['Orders', orders.length],
      ['To ship', orders.filter(o => o.status === 'Paid' || o.status === 'Packing').length],
      ['Shipped', orders.filter(o => o.status === 'Shipped').length],
      ['Test revenue', money(live.reduce((s, o) => s + o.total, 0))]
    ].map(([k, v]) => `<div class="stat"><small class="mono">${k}</small><b>${v}</b></div>`).join('');
    const list = orders.filter(o => (!f || o.status === f) && (!q || [o.id, o.customer?.name, o.customer?.email].join(' ').toLowerCase().includes(q)));
    $('#none').hidden = orders.length > 0;
    $('#rows').innerHTML = list.map(o => `<tr data-id="${esc(o.id)}">
      <td><a class="oid" href="track.html?order=${encodeURIComponent(o.id)}" target="_blank" rel="noopener">${esc(o.id)}</a></td>
      <td>${when(o.created)}</td>
      <td>${esc(o.customer?.name || '—')}<small>${esc(o.customer?.email || '')}</small></td>
      <td>${o.items.map(i => `${esc(i.qty)} × ${esc(i.name)}`).join('<br>')}</td>
      <td><b>${money(o.total)}</b><small>${esc(o.payment || '')}</small></td>
      <td><select class="st s-${esc(o.status)}" aria-label="Status for ${esc(o.id)}">${ALL.map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><input class="trk-in" value="${esc(o.tracking)}" placeholder="Add tracking no." aria-label="Tracking number for ${esc(o.id)}"></td>
      <td><button class="del" title="Delete order" aria-label="Delete ${esc(o.id)}">✕</button></td>
    </tr>`).join('');
  }
  async function save(id, patch, msg) {
    try {
      const o = await Orders.update(id, patch);
      if (o) orders = orders.map(x => x.id === id ? o : x);
      toast(msg);
    } catch (e) { toast('Not saved: ' + e.message); }
    render();
  }
  $('#rows').addEventListener('change', e => {
    const id = e.target.closest('tr').dataset.id;
    if (e.target.matches('.st')) save(id, { status: e.target.value }, `${id} → ${e.target.value}`);
    if (e.target.matches('.trk-in')) save(id, { tracking: e.target.value.trim() }, `Tracking saved for ${id}`);
  });
  $('#rows').addEventListener('click', async e => {
    if (!e.target.matches('.del')) return;
    const id = e.target.closest('tr').dataset.id;
    if (!confirm(`Delete order ${id}? This cannot be undone.`)) return;
    try { await Orders.remove(id); orders = orders.filter(o => o.id !== id); render(); }
    catch (err) { toast('Not deleted: ' + err.message); }
  });
  $('#q').addEventListener('input', render);
  $('#filter').addEventListener('change', render);
  $('#refresh').addEventListener('click', load);
  addEventListener('storage', () => { if (!$('#dash').hidden && !Orders.live) load(); });
  addEventListener('focus', () => { if (!$('#dash').hidden && Orders.live) load(); });
  addEventListener('pointermove', e => { document.documentElement.style.setProperty('--px', e.clientX + 'px'); document.documentElement.style.setProperty('--py', e.clientY + 'px'); });
  Orders.isAdmin().then(yes => { if (yes) unlock(); }).catch(() => {});
})();
