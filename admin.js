// TEST passcode for the admin page. This is NOT real security: anyone can read this file.
// It only keeps casual visitors out while the shop is in test mode. Real logins need a backend.
const ADMIN_TEST_PASSCODE = 'caden-test';

(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + Number(n).toFixed(2);
  const when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const ALL = [...Orders.STATUSES, 'Cancelled'];
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2000); };

  function unlock() { $('#gate').hidden = true; $('#dash').hidden = false; $('#lock').hidden = false; sessionStorage.setItem('cc-admin', '1'); render(); }
  $('#gateForm').addEventListener('submit', e => {
    e.preventDefault();
    if ($('#pass').value === ADMIN_TEST_PASSCODE) unlock(); else { $('#gateMsg').textContent = 'Wrong passcode.'; $('#pass').value = ''; }
  });
  $('#lock').addEventListener('click', e => { e.preventDefault(); sessionStorage.removeItem('cc-admin'); location.reload(); });
  $('#filter').innerHTML += ALL.map(s => `<option>${s}</option>`).join('');

  function render() {
    const orders = Orders.all(), q = $('#q').value.trim().toLowerCase(), f = $('#filter').value;
    const live = orders.filter(o => o.status !== 'Cancelled');
    $('#stats').innerHTML = [
      ['Orders', orders.length],
      ['To ship', orders.filter(o => o.status === 'Paid' || o.status === 'Packing').length],
      ['Shipped', orders.filter(o => o.status === 'Shipped').length],
      ['Test revenue', money(live.reduce((s, o) => s + o.total, 0))]
    ].map(([k, v]) => `<div class="stat"><small class="mono">${k}</small><b>${v}</b></div>`).join('');
    const list = orders.filter(o => (!f || o.status === f) && (!q || [o.id, o.customer?.name, o.customer?.email].join(' ').toLowerCase().includes(q)));
    $('#none').hidden = orders.length > 0;
    $('#rows').innerHTML = list.map(o => `<tr data-id="${o.id}">
      <td><a class="oid" href="track.html?order=${o.id}" target="_blank" rel="noopener">${o.id}</a></td>
      <td>${when(o.created)}</td>
      <td>${esc(o.customer?.name || '—')}<small>${esc(o.customer?.email || '')}</small></td>
      <td>${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join('<br>')}</td>
      <td><b>${money(o.total)}</b><small>${esc(o.payment || '')}</small></td>
      <td><select class="st s-${o.status}" aria-label="Status for ${o.id}">${ALL.map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><input class="trk-in" value="${esc(o.tracking)}" placeholder="Add tracking no." aria-label="Tracking number for ${o.id}"></td>
      <td><button class="del" title="Delete order" aria-label="Delete ${o.id}">✕</button></td>
    </tr>`).join('');
  }
  $('#rows').addEventListener('change', e => {
    const id = e.target.closest('tr').dataset.id;
    if (e.target.matches('.st')) { Orders.update(id, { status: e.target.value }); toast(`${id} → ${e.target.value}`); render(); }
    if (e.target.matches('.trk-in')) { Orders.update(id, { tracking: e.target.value.trim() }); toast(`Tracking saved for ${id}`); }
  });
  $('#rows').addEventListener('click', e => {
    if (!e.target.matches('.del')) return;
    const id = e.target.closest('tr').dataset.id;
    if (confirm(`Delete order ${id}? This cannot be undone.`)) { Orders.remove(id); render(); }
  });
  $('#q').addEventListener('input', render);
  $('#filter').addEventListener('change', render);
  addEventListener('storage', () => { if (!$('#dash').hidden) render(); });
  addEventListener('pointermove', e => { document.documentElement.style.setProperty('--px', e.clientX + 'px'); document.documentElement.style.setProperty('--py', e.clientY + 'px'); });
  if (sessionStorage.getItem('cc-admin')) unlock();
})();
