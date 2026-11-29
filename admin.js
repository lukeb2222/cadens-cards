// Admin dashboard. Unlocks with Caden's private admin key (admin-key.txt).
// In test mode (no adminPub in config.js) it unlocks with the test passcode instead.
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + Number(n).toFixed(2);
  const when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const ALL = [...Orders.STATUSES, 'Cancelled'];
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); };
  let orders = [], reqs = [];
  // Card pictures for the "what to ship" column: looked up from the shop's product list by card id.
  const CATALOG = new Map((window.PRODUCTS || []).map(p => [p.id, p]));
  const safeUrl = u => (/^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '');
  const shipItem = i => {
    const p = CATALOG.get(i.id) || {};
    const img = safeUrl(p.image) || safeUrl(i.image), big = safeUrl(p.imageLarge) || img;
    const detail = [i.set || p.set, i.num || p.num].filter(Boolean).join(' · ');
    return `<div class="ship-item">${img ? `<a href="${esc(big)}" target="_blank" rel="noopener" title="Open full-size picture"><img src="${esc(img)}" alt="${esc(i.name)}" loading="lazy"></a>` : '<span class="no-pic">No picture</span>'}
      <div><b>${esc(i.qty)} × ${esc(i.name)}</b><small>${esc(detail)}</small></div></div>`;
  };
  const RALL = [...Requests.STATUSES, 'Closed'];

  if (Orders.live) {
    $('#pass').placeholder = 'Admin key';
    $('#gateMsg').textContent = 'Paste the admin key from admin-key.txt.';
    document.querySelector('.testbar').textContent = 'Admin · Payments are still in sandbox test mode';
  }
  $('#filter').innerHTML += ALL.map(s => `<option>${s}</option>`).join('');

  async function unlock() { $('#gate').hidden = true; $('#dash').hidden = false; $('#lock').hidden = false; await load(); }
  async function load() {
    try { [orders, reqs] = await Promise.all([Orders.all(), Requests.all()]); render(); }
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
      ['Open requests', reqs.filter(r => r.status !== 'Closed' && r.status !== 'Ordered').length],
      ['Test revenue', money(live.reduce((s, o) => s + o.total, 0))]
    ].map(([k, v]) => `<div class="stat"><small class="mono">${k}</small><b>${v}</b></div>`).join('');
    const list = orders.filter(o => (!f || o.status === f) && (!q || [o.id, o.customer?.name, o.customer?.email].join(' ').toLowerCase().includes(q)));
    $('#none').hidden = orders.length > 0;
    $('#rows').innerHTML = list.map(o => `<tr data-id="${esc(o.id)}">
      <td><a class="oid" href="track.html?order=${encodeURIComponent(o.id)}" target="_blank" rel="noopener">${esc(o.id)}</a></td>
      <td>${when(o.created)}</td>
      <td>${esc(o.customer?.name || '—')}<small>${esc(o.customer?.email || '')}</small></td>
      <td>${o.items.map(shipItem).join('')}</td>
      <td><b>${money(o.total)}</b><small>${esc(o.payment || '')}</small></td>
      <td><select class="st s-${esc(o.status)}" aria-label="Status for ${esc(o.id)}">${ALL.map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><input class="trk-in" value="${esc(o.tracking)}" placeholder="Add tracking no." aria-label="Tracking number for ${esc(o.id)}"></td>
      <td><button class="del" title="Delete order" aria-label="Delete ${esc(o.id)}">✕</button></td>
    </tr>`).join('');
    renderReqs();
  }
  function renderReqs() {
    const q = $('#q').value.trim().toLowerCase();
    const list = reqs.filter(r => !q || [r.id, r.card, r.customer?.name, r.customer?.email].join(' ').toLowerCase().includes(q));
    $('#reqNone').hidden = reqs.length > 0;
    $('#reqRows').innerHTML = list.map(r => `<tr data-id="${esc(r.id)}">
      <td><a class="oid" href="track.html?order=${encodeURIComponent(r.id)}" target="_blank" rel="noopener">${esc(r.id)}</a></td>
      <td>${when(r.created)}</td>
      <td>${esc(r.customer?.name || '—')}<small>${esc(r.customer?.email || '')}</small></td>
      <td><b>${esc(r.card)}</b><small>${esc([r.set, r.condition].filter(Boolean).join(' · '))}</small>${r.notes ? `<small>“${esc(r.notes)}”</small>` : ''}</td>
      <td>${r.budget ? 'up to ' + money(r.budget) : '—'}</td>
      <td><select class="st s-${esc(r.status)}" aria-label="Status for ${esc(r.id)}">${RALL.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><input class="note-in" value="${esc(r.note)}" maxlength="300" placeholder="e.g. Found one for $45" aria-label="Note for ${esc(r.id)}"></td>
      <td><button class="del" title="Delete request" aria-label="Delete ${esc(r.id)}">✕</button></td>
    </tr>`).join('');
  }
  async function saveReq(id, patch, msg) {
    try {
      const r = await Requests.update(id, patch);
      if (r) reqs = reqs.map(x => x.id === id ? r : x);
      toast(msg);
    } catch (e) { toast('Not saved: ' + e.message); }
    render();
  }
  $('#reqRows').addEventListener('change', e => {
    const id = e.target.closest('tr').dataset.id;
    if (e.target.matches('.st')) saveReq(id, { status: e.target.value }, `${id} → ${e.target.value}`);
    if (e.target.matches('.note-in')) saveReq(id, { note: e.target.value.trim() }, `Note saved for ${id}`);
  });
  $('#reqRows').addEventListener('click', async e => {
    if (!e.target.matches('.del')) return;
    const id = e.target.closest('tr').dataset.id;
    if (!confirm(`Delete request ${id}? This cannot be undone.`)) return;
    try { await Requests.remove(id); reqs = reqs.filter(r => r.id !== id); render(); }
    catch (err) { toast('Not deleted: ' + err.message); }
  });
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
