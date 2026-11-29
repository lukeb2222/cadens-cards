(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const P = window.PRODUCTS;
  const byId = id => P.find(p => p.id === id);
  const money = n => '$' + n.toFixed(2);
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  if (fine && !calm) document.body.classList.add('fine');

  const GLYPH = {
    fire: 'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 1-10z',
    water: 'M12 2c4 5 7 8 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12z',
    lightning: 'M13 2 4 14h6l-1 8 9-12h-6z',
    dark: 'M20 14A9 9 0 1 1 10 4a7 7 0 0 0 10 10z',
    psychic: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
    grass: 'M4 20C4 10 10 4 20 4c0 10-6 16-16 16z',
    dragon: 'M12 2 21 12 12 22 3 12z',
    fighting: 'M4 9l8-6 8 6-3 11H7z',
    metal: 'M12 2l8.7 5v10L12 22l-8.7-5V7z',
    colorless: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'
  };

  /* ---------- card markup ---------- */
  function cardHTML(p, big) {
    const src = big ? p.imageLarge || p.image : p.image;
    const inner = src
      ? `<img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" draggable="false">`
      : `<div class="nm">${esc(p.name)}</div>
         <div class="art"><svg viewBox="0 0 24 24"><path d="${GLYPH[p.type] || GLYPH.dragon}"/></svg></div>
         <div class="ft"><span>${esc(p.rarity)}</span><span>${esc(p.num)}</span></div>`;
    return `<div class="card-wrap"><div class="card t-${p.type}"><div class="face ${src ? 'photo' : ''}">${inner}</div><div class="holo"></div><div class="glare"></div></div></div>`;
  }
  function labelHTML(p) {
    return `<div class="label"><div><b>${esc(p.name)}</b><small>${esc(p.set)} · ${esc(p.num)}</small></div><div class="grade ${p.grade === '10' ? 'ten' : ''}">${esc(p.grade)}</div></div>`;
  }

  /* ---------- holo tilt (follows the pointer) ---------- */
  function tilt(wrap, max = 16) {
    const card = $('.card', wrap);
    wrap.addEventListener('pointermove', e => {
      const r = wrap.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.classList.add('live');
      card.style.setProperty('--rx', ((0.5 - y) * max * 1.3).toFixed(2) + 'deg');
      card.style.setProperty('--ry', ((x - 0.5) * max * 1.6).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      card.style.setProperty('--o', 1);
      card.style.setProperty('--s', 1.06);
    });
    wrap.addEventListener('pointerleave', () => {
      card.classList.remove('live');
      ['--rx', '--ry', '--s'].forEach(k => card.style.removeProperty(k));
      card.style.setProperty('--o', 0);
    });
  }

  /* ---------- hero: kinetic letters + card fan ---------- */
  let n = 0;
  $$('.kinetic .line').forEach(line => {
    line.innerHTML = [...line.textContent].map(c => `<span class="ch" style="--i:${n++}">${c}</span>`).join('');
  });
  const letters = $$('.kinetic .ch');

  const fan = $('#fan');
  const ringCards = [P.find(p => p.featured) || P[0], ...P.filter(p => !p.featured)].slice(0, 8);
  fan.innerHTML = `<div class="ring" id="ring">${ringCards.map((p, i) => `<div class="it" style="--i:${i}">${cardHTML(p, true)}<div class="bk"><svg viewBox="30 8 260 188"><use href="#logo"/></svg></div></div>`).join('')}</div>`;
  const ring = $('#ring');
  const fitRing = () => ring.style.setProperty('--R', (ring.offsetWidth * 1.38).toFixed(0) + 'px');
  fitRing(); addEventListener('resize', fitRing);

  /* ---------- pointer-driven ambience ---------- */
  const cur = $('.cursor');
  let mx = innerWidth / 2, my = innerHeight / 3, cx = mx, cy = my, lastX = mx, lastY = my;
  const root = document.documentElement;
  addEventListener('pointermove', e => {
    mx = e.clientX; my = e.clientY;
    root.style.setProperty('--px', mx + 'px');
    root.style.setProperty('--py', my + 'px');
    if (calm) return;
    // letters lean toward the pointer
    for (const l of letters) {
      const r = l.getBoundingClientRect();
      const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
      const k = Math.max(0, 1 - Math.hypot(dx, dy) / 260);
      l.style.transform = k ? `translate(${(-dx * k * 0.12).toFixed(1)}px,${(-dy * k * 0.18 - k * 10).toFixed(1)}px) rotate(${(dx * k * -0.06).toFixed(1)}deg) scale(${(1 + k * 0.16).toFixed(3)})` : '';
      if (!l.parentNode.classList.contains('out')) l.style.color = k > 0.45 ? 'var(--yellow)' : '';
    }
    // sparkle trail when moving fast
    const sp = Math.hypot(mx - lastX, my - lastY);
    if (sp > 14) burst(mx, my, Math.min(4, sp / 14 | 0), 1.6);
    lastX = mx; lastY = my;
  }, { passive: true });
  addEventListener('pointerdown', e => { cur.classList.add('down'); if (!calm) burst(e.clientX, e.clientY, 10, 4); });
  addEventListener('pointerup', () => cur.classList.remove('down'));
  document.addEventListener('pointerover', e => {
    cur.classList.toggle('on', !!e.target.closest('a,button,.card-wrap,.spin,.ring,.pack'));
  });

  // magnetic buttons
  function magnet(el) {
    el.addEventListener('pointermove', e => {
      if (!fine || calm) return;
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.3).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.4).toFixed(1)}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transition = 'transform .5s cubic-bezier(.3,1.8,.4,1),background .25s,color .25s'; el.style.transform = ''; setTimeout(() => el.style.transition = '', 500); });
  }
  $$('.magnet').forEach(magnet);

  /* ---------- sparkle canvas ---------- */
  const ticks = [];
  const cv = $('#fx'), ctx = cv.getContext('2d');
  const COLORS = ['#35e6ff', '#ff2d4f', '#ffd23f', '#8a5cff', '#f2ecdf', '#3df2c0'];
  let parts = [], dpr = 1;
  function size() { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
  size(); addEventListener('resize', size);
  function burst(x, y, count, speed) {
    if (parts.length > 400) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, v = (0.4 + Math.random()) * speed;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: 1, s: 3 + Math.random() * 7, c: COLORS[Math.random() * COLORS.length | 0], rot: Math.random() * 3 });
    }
  }
  function star(x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.28 : s; ctx.lineTo(Math.cos(i * 0.7854) * r, Math.sin(i * 0.7854) * r); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  let scrollV = 0, lastScroll = scrollY;
  function frame() {
    cx += (mx - cx) * 0.22; cy += (my - cy) * 0.22;
    cur.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.vx *= 0.98; p.life -= 0.022; p.rot += 0.05;
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
      star(p.x, p.y, p.s * p.life, p.rot);
    }
    ctx.globalAlpha = 1;
    // marquee leans with scroll speed
    const v = scrollY - lastScroll; lastScroll = scrollY;
    scrollV += (v - scrollV) * 0.15;
    root.style.setProperty('--skew', Math.max(-24, Math.min(24, -scrollV * 1.2)).toFixed(1) + 'deg');
    ticks.forEach(t => t());
    requestAnimationFrame(frame);
  }

  /* ---------- marquee ---------- */
  const words = ['Gem mint', '✦', 'Illustration rares', '✦', 'Graded slabs', '✦', 'Sleeved & top-loaded', '✦', 'Shipped fast', '✦', 'Mega pulls', '✦'];
  $('#track').innerHTML = [...words, ...words, ...words, ...words].map(w => `<span>${w}</span>`).join('');

  /* ---------- shop grid (renders in batches so 1,000+ cards stay fast) ---------- */
  const grid = $('#grid');
  function slabEl(p, i) {
    const s = document.createElement('article');
    s.className = 'slab reveal'; s.dataset.id = p.id; s.style.transitionDelay = (i % 8) * 45 + 'ms';
    s.innerHTML = `${labelHTML(p)}${cardHTML(p)}
      <div class="buy"><div class="price">${money(p.price)}<small>${esc(p.cond)} · ${p.stock} left</small></div>
      <button class="add" data-add="${p.id}">Add +</button></div>`;
    tilt($('.card-wrap', s));
    s.addEventListener('pointermove', e => {
      const r = s.getBoundingClientRect();
      s.style.setProperty('--lx', e.clientX - r.left + 'px');
      s.style.setProperty('--ly', e.clientY - r.top + 'px');
    });
    return s;
  }
  const types = ['all', ...new Set(P.map(p => p.type))];
  const chips = $('#chips'), more = $('#more'), search = $('#search'), sort = $('#sort');
  const PAGE = 24;
  const view = { type: 'all', q: '', limit: PAGE };
  let list = [], rendered = 0;
  chips.innerHTML = types.map((t, i) => `<button class="chip ${i ? '' : 'active'}" data-t="${t}">${t}</button>`).join('');
  function applyView(reset) {
    if (reset) {
      const q = view.q.trim().toLowerCase();
      list = P.filter(p => (view.type === 'all' || p.type === view.type) && (!q || (p.name + ' ' + p.set).toLowerCase().includes(q)));
      if (sort.value !== 'featured') list.sort((a, b) => (a.price - b.price) * (sort.value === 'low' ? 1 : -1));
      grid.innerHTML = ''; rendered = 0; view.limit = PAGE;
    }
    const frag = document.createDocumentFragment(), fresh = [], end = Math.min(view.limit, list.length);
    for (; rendered < end; rendered++) { const el = slabEl(list[rendered], fresh.length); fresh.push(el); frag.appendChild(el); }
    grid.appendChild(frag);
    requestAnimationFrame(() => requestAnimationFrame(() => fresh.forEach(el => el.classList.add('in'))));
    $('#count').innerHTML = list.length ? `Showing ${rendered} of ${list.length} cards` : `No cards match that search. <a href="request.html?card=${encodeURIComponent(view.q.trim())}">Ask Caden to find it for you →</a>`;
    more.hidden = rendered >= list.length;
    more.textContent = `Show more · ${list.length - rendered} left`;
  }
  chips.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.chip', chips).forEach(c => c.classList.toggle('active', c === b));
    view.type = b.dataset.t; applyView(true);
  });
  let st; search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => { view.q = search.value; applyView(true); }, 140); });
  sort.addEventListener('change', () => applyView(true));
  more.addEventListener('click', () => { view.limit += PAGE; applyView(); });
  applyView(true);

  /* ---------- vault: drag to spin ---------- */
  const feat = P.find(p => p.featured) || P[0];
  $('#vaultName').textContent = feat.name;
  $('#vaultDesc').textContent = feat.desc || '';
  $('#vaultSpecs').innerHTML = [['Grade', feat.grade], ['Condition', feat.cond], ['Price', money(feat.price)]].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  const vaultAdd = $('#vaultAdd'); vaultAdd.textContent = `Add to cart · ${money(feat.price)}`; vaultAdd.dataset.add = feat.id;
  const spin = $('#spin');
  spin.innerHTML = `<div class="side front">${labelHTML(feat)}${cardHTML(feat, true)}</div><div class="side back"><svg viewBox="30 8 260 188"><use href="#logo"/></svg></div>`;
  function spinner(el, { ay = 0, ax = 6, auto = 0.25, rest = 6, each }) {
    let vy = 0, dragging = false, px0 = 0, py0 = 0, idle = 999;
    el.addEventListener('pointerdown', e => { dragging = true; px0 = e.clientX; py0 = e.clientY; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      if (!dragging) return;
      vy = (e.clientX - px0) * 0.5; ay += vy; ax = Math.max(-25, Math.min(25, ax - (e.clientY - py0) * 0.25));
      px0 = e.clientX; py0 = e.clientY; idle = 0;
    });
    const drop = () => dragging = false;
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
    return () => {
      if (!dragging) {
        ay += vy; vy *= 0.94; idle++;
        if (idle > 90 && !calm) { ay += auto; ax += (rest - ax) * 0.02; }
      }
      el.style.setProperty('--ay', ay.toFixed(2) + 'deg');
      el.style.setProperty('--ax', ax.toFixed(2) + 'deg');
      each(ay, ax);
    };
  }
  const shine = (c, deg, ax) => {
    const t = ((deg % 360) + 360) % 360;
    c.style.setProperty('--mx', (t / 3.6).toFixed(1) + '%');
    c.style.setProperty('--my', (50 + ax * 2).toFixed(1) + '%');
  };
  const spinCard = $('.card', spin);
  ticks.push(spinner(spin, { ay: -18, each: (ay, ax) => shine(spinCard, ay, ax) }));
  const ringFaces = $$('.card', ring);
  ticks.push(spinner(ring, { ay: 0, ax: -8, rest: -8, auto: -0.22, each: (ay, ax) => ringFaces.forEach((c, i) => shine(c, ay * 2 + i * 45, ax)) }));

  /* ---------- rip a pack ---------- */
  const pack = $('#pack'), packCard = $('#packCard'), ripResult = $('#ripResult');
  let ripping = false, rip = 0, pulled = null;
  function newPack() {
    pulled = P[Math.random() * P.length | 0];
    packCard.innerHTML = cardHTML(pulled, true); tilt($('.card-wrap', packCard));
    rip = 0; pack.style.setProperty('--rip', 0); pack.classList.remove('open'); ripResult.classList.remove('show');
  }
  newPack();
  pack.addEventListener('pointerdown', e => { if (pack.classList.contains('open')) return; ripping = true; pack.setPointerCapture(e.pointerId); });
  pack.addEventListener('pointermove', e => {
    if (!ripping) return;
    const r = pack.getBoundingClientRect();
    rip = Math.max(rip, Math.min(1, (e.clientX - r.left) / r.width));
    pack.style.setProperty('--rip', rip.toFixed(3));
    if (!calm) burst(r.left + rip * r.width, r.top + 54, 1, 2.5);
    if (rip > 0.92) openPack();
  });
  const stopRip = () => { if (ripping && rip <= 0.92) { rip = 0; pack.style.setProperty('--rip', 0); } ripping = false; };
  pack.addEventListener('pointerup', stopRip); pack.addEventListener('pointercancel', stopRip);
  function openPack() {
    ripping = false; pack.classList.add('open');
    const r = pack.getBoundingClientRect();
    if (!calm) burst(r.left + r.width / 2, r.top + r.height / 2, 60, 7);
    ripResult.innerHTML = `<b>You pulled ${esc(pulled.name)}!</b><button class="btn" data-add="${pulled.id}">Add · ${money(pulled.price)}</button><button class="btn ghost" id="again">Rip another</button>`;
    ripResult.classList.add('show');
    $('#again').addEventListener('click', newPack);
  }

  /* ---------- cart ---------- */
  let cart = {};
  try { cart = JSON.parse(localStorage.getItem('cc-cart') || '{}'); } catch { cart = {}; }
  Object.keys(cart).forEach(id => { if (!byId(id)) delete cart[id]; });
  const drawer = $('#drawer'), scrim = $('#scrim');
  const subtotal = () => Object.entries(cart).reduce((s, [id, q]) => s + byId(id).price * q, 0);
  const shipping = () => { const s = subtotal(); return s === 0 || s >= 75 ? 0 : 4.99; };
  const total = () => subtotal() + shipping();
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }
  function renderCart() {
    localStorage.setItem('cc-cart', JSON.stringify(cart));
    const ids = Object.keys(cart);
    $('#cartCount').textContent = ids.reduce((s, id) => s + cart[id], 0);
    $('#cartItems').innerHTML = ids.length ? ids.map(id => {
      const p = byId(id);
      return `<div class="item"><div class="thumb t-${p.type}"${p.image ? ` style="background:url('${esc(p.image)}') center/cover;border:0"` : ''}></div>
        <div><b>${esc(p.name)}</b><small>${esc(p.set)} · ${esc(p.cond)}</small>
        <div class="qty"><button data-q="-1" data-id="${id}" aria-label="Remove one">−</button>${cart[id]}<button data-q="1" data-id="${id}" aria-label="Add one">+</button></div></div>
        <div class="p">${money(p.price * cart[id])}</div></div>`;
    }).join('') : '<p class="empty">Nothing here yet.<br>Go find a card you love.</p>';
    $('#cartFoot').classList.toggle('off', !ids.length);
    $('#subT').textContent = money(subtotal());
    $('#shipT').textContent = shipping() ? money(shipping()) : 'Free';
    $('#totT').textContent = money(total());
  }
  function add(id, from) {
    const p = byId(id);
    if ((cart[id] || 0) >= p.stock) return toast(`Only ${p.stock} of ${p.name} in stock`);
    cart[id] = (cart[id] || 0) + 1; renderCart();
    const b = $('#cartBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    if (from && !calm) { const r = from.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 18, 4); }
    toast(`${p.name} added to cart`);
  }
  function openCart(open) {
    drawer.classList.toggle('open', open); scrim.classList.toggle('show', open);
    drawer.setAttribute('aria-hidden', !open);
    if (open) mountPayPal();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-add]'); if (a) return add(a.dataset.add, a);
    const q = e.target.closest('[data-q]');
    if (q) {
      const id = q.dataset.id, p = byId(id), next = (cart[id] || 0) + +q.dataset.q;
      if (next > p.stock) return toast(`Only ${p.stock} in stock`);
      if (next <= 0) delete cart[id]; else cart[id] = next;
      renderCart();
    }
  });
  $('#cartBtn').addEventListener('click', () => openCart(true));
  $('#cartClose').addEventListener('click', () => openCart(false));
  scrim.addEventListener('click', () => openCart(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') { openCart(false); $('#modal').classList.remove('show'); } });

  /* ---------- sandbox checkout ---------- */
  async function orderDone(payment) {
    let order;
    try {
      order = await Orders.create({
      items: Object.entries(cart).map(([id, q]) => { const p = byId(id); return { id, name: p.name, set: p.set, num: p.num, image: p.image, qty: q, price: p.price }; }),
      subtotal: subtotal(), shipping: shipping(), total: total(), payment,
      customer: { name: $('#custName').value.trim(), email: $('#custEmail').value.trim() }
      });
    } catch (e) { toast('Could not save your order — please try again'); throw e; }
    cart = {}; renderCart(); openCart(false);
    $('#orderId').textContent = order.id;
    $('#trackLink').href = 'track.html?order=' + order.id;
    const m = $('#modal'); m.classList.add('show'); m.setAttribute('aria-hidden', 'false');
    if (!calm) for (let i = 0; i < 6; i++) setTimeout(() => burst(innerWidth * (0.2 + Math.random() * 0.6), innerHeight * (0.25 + Math.random() * 0.4), 40, 8), i * 160);
  }
  let ppMounted = false;
  window.mountPayPal = function () {
    if (ppMounted || !window.paypal || !$('#paypal-buttons')) return;
    ppMounted = true;
    paypal.Buttons({
      style: { layout: 'vertical', color: 'gold', shape: 'pill', label: 'pay', height: 44 },
      onClick: (d, actions) => Object.keys(cart).length ? actions.resolve() : actions.reject(),
      createOrder: (d, actions) => actions.order.create({
        purchase_units: [{
          description: "Caden's Cards — sandbox test order",
          amount: {
            currency_code: 'USD', value: total().toFixed(2),
            breakdown: { item_total: { currency_code: 'USD', value: subtotal().toFixed(2) }, shipping: { currency_code: 'USD', value: shipping().toFixed(2) } }
          },
          items: Object.entries(cart).map(([id, q]) => ({ name: byId(id).name, quantity: String(q), unit_amount: { currency_code: 'USD', value: byId(id).price.toFixed(2) } }))
        }]
      }),
      onApprove: (d, actions) => actions.order.capture().then(o => orderDone('PayPal sandbox ' + o.id)),
      onError: () => toast('Sandbox payment did not go through')
    }).render('#paypal-buttons').catch(() => document.body.classList.add('no-pp'));
  };
  $('#simPay').addEventListener('click', () => {
    if (!Object.keys(cart).length) return;
    const b = $('#simPay'); b.textContent = 'Processing test payment…'; b.disabled = true;
    setTimeout(() => { orderDone('Simulated test payment').catch(() => {}).finally(() => { b.textContent = 'Simulate test payment'; b.disabled = false; }); }, 1100);
  });
  $('#modalClose').addEventListener('click', () => $('#modal').classList.remove('show'));

  /* ---------- scroll reveal ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  $$('.reveal').forEach(el => io.observe(el));

  renderCart();
  requestAnimationFrame(frame);
})();
