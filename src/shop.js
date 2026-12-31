const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
Object.assign(ME, { cart: box.get('cart', []), saved: box.get('saved', []), mine: box.get('mine', []), seen: box.get('seen', []), draft: box.get('draft', {}), live: LIVE, now: Date.now() });
BASE = window.ROOT || '/'; ORIGIN = location.origin;
for (const c of SEED.categories) KNOWN['c-' + c.id] = 1; for (const p of SEED.products) KNOWN['p-' + p.id] = 1;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; ME.auto = !calm; document.documentElement.classList.toggle('still', calm);

/* ---------- messages ---------- */
function toast(m, bad, undo) {
  const t = $('#toast'); t.setAttribute('role', bad ? 'alert' : 'status');
  t.innerHTML = `${ic(bad ? 'warn' : 'ok')}<span>${h(m)}</span>${undo ? `<button class="lk" id="undo">${h(undo[0])}</button>` : ''}<button class="ib" aria-label="Close message">${ic('x')}</button>`;
  t.className = 'on' + (bad ? ' bad' : ''); const off = () => { t.className = ''; };
  $('.ib', t).onclick = off; if (undo) $('#undo').onclick = () => { off(); undo[1](); };
  clearTimeout(toast.t); toast.t = setTimeout(off, bad ? 7000 : undo ? 6000 : 3500);
}
function ask(title, text, yes, no = 'Cancel') {
  const from = document.activeElement;
  return new Promise(done => {
    const b = document.createElement('div'); b.className = 'pop';
    b.innerHTML = `<div class="shade"></div><div class="popbox" role="alertdialog" aria-modal="true" aria-labelledby="pt" aria-describedby="pd"><h2 id="pt">${h(title)}</h2><p id="pd">${h(text)}</p><div class="row"><button class="btn" data-y="1">${h(yes)}</button><button class="btn line">${h(no)}</button></div></div>`;
    const end = v => { b.remove(); from?.isConnected && from.focus(); done(v); }, B = $$('button', b);
    document.body.append(b); B.forEach(x => x.onclick = () => end(!!x.dataset.y)); $('.shade', b).onclick = () => end(false); B[1].focus();
    b.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') end(false); if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === B[0] ? B[1] : B[0]).focus(); } };
  });
}
function mark(el, msg) { // a mistake is explained under its own box
  if (!el?.id) return; let p = document.getElementById(el.id + '-err');
  if (!msg) { p?.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); return; }
  if (!p) { p = document.createElement('span'); p.className = 'err'; p.id = el.id + '-err'; el.after(p); }
  p.textContent = msg; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', p.id);
}
const oops = e => {
  if (!e?.user) console.error(e);
  const el = e?.field && $$('form').map(f => f.elements[e.field]).find(x => x?.id && x.offsetParent);
  if (el) { mark(el, e.message); el.focus(); return; }
  toast(e?.user ? e.message : 'Something went wrong on our side. Please try again.', true);
};
const letters = v => (v.match(/\p{L}/gu) || []).length;
const phoneRule = v => /^(0092|92|0)?3\d{9}$/.test(v.replace(/[\s()+-]/g, '')) ? '' : v.trim() ? 'Please enter a mobile number like 0300 1234567.' : 'Please enter your mobile number.';
const noRule = v => /[a-z0-9]{4,}/i.test(v.replace(/^\s*gc[\s-]*/i, '')) ? '' : 'Please enter the number from your order, such as GC-1001.';
const RULES = {
  order: { name: v => letters(v) < 3 ? 'Please enter your full name.' : '', phone: phoneRule, city: v => letters(v) < 3 ? 'Please enter your city.' : '', address: v => !v.trim() ? 'Please enter your full address.' : v.trim().length < 10 ? 'Please enter the full address: house, street and area.' : '' },
  track: { no: noRule, phone: phoneRule }, model: { text: v => v.trim().length < 3 ? 'Please write the device and its model.' : '' }, message: { phone: phoneRule, text: v => v.trim().length < 3 ? 'Please write your message.' : '' }, review: { text: v => v.trim().length < 3 ? 'Please write a few words.' : '' }
};
const ruleOf = el => RULES[el.form?.dataset.f]?.[el.name];
function check(fm) { let first; for (const k in RULES[fm.dataset.f] || {}) { const el = fm.elements[k]; if (!el?.id) continue; const m = RULES[fm.dataset.f][k](el.value, fm); mark(el, m); if (m) first ??= el; } if (first) { first.focus(); first.scrollIntoView({ block: 'center' }); } return !first; }
document.addEventListener('focusout', e => { const r = ruleOf(e.target); if (r && e.target.value) mark(e.target, r(e.target.value, e.target.form)); });
document.addEventListener('input', e => { const el = e.target; if (el.getAttribute?.('aria-invalid') === 'true') { const r = ruleOf(el); mark(el, r ? r(el.value, el.form) : ''); } });

/* ---------- pages ---------- */
const route = () => { const q = new URLSearchParams(location.search).get('id'), [a, b] = decodeURIComponent(location.pathname).slice(BASE.length).split('/').filter(Boolean); return !a || a === 'index.html' ? 'home' : (a === 'p' || a === 'c') ? (b || q ? `${a}-${b || q}` : 'shop') : a; };
const spots = {}; let last, moved = false;
function go(r, extra = '') { spots[last] = scrollY; moved = true; history.pushState(null, '', u(r) + extra); draw(); }
const count = (ev, d) => { try { window.gtag?.('event', { ViewContent: 'view_item', AddToCart: 'add_to_cart', Purchase: 'purchase' }[ev], { currency: 'PKR', ...d }); window.fbq?.('track', ev, { currency: 'PKR', ...d }); } catch {} };
function draw() {
  const r = route(), no = new URLSearchParams(location.search).get('no');
  if (r === 'admin') return openAdmin();
  if (r.startsWith('p-') && cur.id !== r.slice(2)) { cur = { ...cur, id: r.slice(2), qty: 1 }; if (P(cur.id)) count('ViewContent', { content_ids: [cur.id], content_type: 'product' }); }
  if (last !== r && !moved && !r.startsWith('c-') && r !== 'shop') f = { ...F0 };
  document.body.className = '';
  // The page arrives ready made. On a first visit it is already right, so it is kept instead of drawn again.
  const made = last === undefined && !LIVE && !ME.note && !calm && !no && !location.search && !ME.cart.length && !ME.saved.length && !ME.seen.length && !ME.mine.length && !Object.keys(ME.draft).length && $('#main') && document.querySelector('link[rel=canonical]')?.href === ORIGIN + u(r);
  if (made) { const o = openNow(); $$('.now').forEach(x => x.innerHTML = nowTag(o)); }
  else $('#app').innerHTML = header(r) + `<main id="main" tabindex="-1">${viewOf(r, no)}</main>` + footer();
  document.title = titleOf(r); sliders(); fills(); if (ME.draft.loc && $('#lmap')) showMap(ME.draft.loc.lat, ME.draft.loc.lng, 17).catch(() => {});
  if (r.startsWith('p-') && P(cur.id) && ME.seen[0] !== cur.id) { ME.seen = [cur.id, ...ME.seen.filter(x => x !== cur.id)].slice(0, 13); box.set('seen', ME.seen); }
  if (last !== r) { shut(); if (last !== undefined) { scrollTo(0, moved ? 0 : spots[r] || 0); if (moved) $('#main').focus({ preventScroll: true }); } moved = false; }
  last = r;
}
// Redraw without losing the reader's place
const keep = () => { const side = () => $$('.track,.rail,.reel,.flow'), was = side().map(e => e.scrollLeft), y = scrollY, n = $('nav .wrap')?.scrollLeft, a = document.activeElement?.id, el = () => a && document.getElementById(a), at = el()?.selectionStart; draw(); scrollTo(0, y); const now = side(); if (now.length === was.length) now.forEach((e, i) => { e.style.scrollBehavior = 'auto'; e.scrollLeft = was[i]; e.style.scrollBehavior = ''; }); if ($('nav .wrap')) $('nav .wrap').scrollLeft = n; const x = el(); if (x) { x.focus({ preventScroll: true }); try { x.setSelectionRange(at, at); } catch {} } };
function openAdmin() { clearInterval(sliders.t); if (window.Admin) return Admin.open(); const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = BASE + 'static/admin.css?' + window.V_; const s = document.createElement('script'); s.src = BASE + 'static/admin.js?' + window.V_; s.onload = () => Admin.open(); s.onerror = () => toast('The admin did not load. Please refresh the page.', true); document.head.append(c, s); }

/* ---------- sliders ---------- */
const slip = (e, x) => e.scrollTo({ left: x, behavior: calm ? 'auto' : 'smooth' });
const slideNow = () => { const t = $('#track'); return Math.round(t.scrollLeft / t.clientWidth); };
const turnTo = i => { const t = $('#track'), n = t.children.length; slip(t, ((i + n) % n) * t.clientWidth); };
const railBy = (r, by) => { const step = r.children[0].offsetWidth + 20, n = Math.max(1, Math.floor((r.clientWidth + 20) / step)); slip(r, r.scrollLeft + by * n * step); };
// A slider someone has touched waits before it moves again. A slide with the finder in use never moves away.
const rests = new Map(), hold = (e, ms = 15000) => rests.set(e, Date.now() + ms);
const busyWith = e => Date.now() < (rests.get(e) || 0) || e.parentNode.matches(':hover') && matchMedia('(hover:hover)').matches || e.contains(document.activeElement);
const onScreen = e => { const b = e.getBoundingClientRect(); return b.bottom > innerHeight * .3 && b.top < innerHeight * .75; };
function sliders() {
  clearInterval(sliders.t); rests.clear();
  const t = $('#track'), ends = r => { const [a, b] = $$('[data-a=slide]', r.closest('.railbox')); a.disabled = r.scrollLeft < 8; b.disabled = r.scrollLeft + r.clientWidth > r.scrollWidth - 8; b.parentNode.classList.toggle('fits', a.disabled && b.disabled); };
  const settle = (e, fn) => { let w; e.addEventListener('scroll', () => { clearTimeout(w); w = setTimeout(fn, 90); }, { passive: true }); fn(); for (const ev of ['touchstart', 'pointerdown', 'wheel', 'keydown']) e.addEventListener(ev, () => hold(e), { passive: true }); };
  if (t) settle(t, () => { const n = slideNow(); $$('.dot').forEach((d, i) => i === n ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')); [...t.children].forEach((c, i) => { c.inert = i !== n; }); });
  $$('.rail').forEach(r => settle(r, () => ends(r)));
  const reel = $('#reel'); if (reel) settle(reel, () => { const n = Math.round(reel.scrollLeft / reel.clientWidth); $$('.thumbs button').forEach((b, i) => i === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); });
  const fl = $('#flow'); if (fl) spotlight(fl);
  let n = 0, since = Date.now(), at = 0;
  if (t || $('[data-auto]')) sliders.t = setInterval(() => {
    n++; const stop = !ME.auto || document.hidden || $('.sheet') || $('.pop');
    if (t && t.children.length > 1) {
      const now = slideNow(), wait = stop || scrollY > innerHeight * .5 || busyWith(t);
      if (now !== at || wait) { at = now; since = Date.now(); }
      t.parentNode.classList.toggle('run', !wait);
      if (!wait && Date.now() - since >= 6000) turnTo(now + 1);
    }
    if (stop) return;
    if (fl && n % 6 === 0 && onScreen(fl) && !busyWith(fl)) { const i = flowNow(fl) + 1; flowTo(fl, i < fl.children.length ? i : 0); }
    if (n % 8 === 0) $$('[data-auto] .rail').forEach(r => { if (!onScreen(r) || busyWith(r)) return; if (r.scrollLeft + r.clientWidth > r.scrollWidth - 8) slip(r, 0); else slip(r, r.scrollLeft + r.children[0].offsetWidth + 20); });
  }, 500);
}
// The charger in the middle faces you, the ones beside it turn away.
const flowNow = e => { const mid = e.scrollLeft + e.clientWidth / 2; let b = 0, d = 1e9; [...e.children].forEach((c, i) => { const x = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (x < d) { d = x; b = i; } }); return b; };
const flowTo = (e, i, jump) => { const c = e.children[i]; if (c) e.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - e.clientWidth / 2, behavior: calm || jump ? 'auto' : 'smooth' }); };
let flowAt = 2;
function spotlight(e) {
  let q = 0, seen = -1, geo; const measure = () => { geo = [...e.children].map(c => [c, c.offsetLeft + c.offsetWidth / 2, c.offsetWidth]); };
  const paint = () => {
    q = 0; const mid = e.scrollLeft + e.clientWidth / 2; let best = 0, near = 1e9;
    geo.forEach(([c, x, w], i) => { const d = Math.max(-3, Math.min(3, (x - mid) / w)), k = Math.min(1, Math.abs(d)); c.style.transform = `perspective(900px) translateX(${(-d * 16).toFixed(1)}%) rotateY(${(-Math.sign(d) * k * 38).toFixed(1)}deg) scale(${(1.12 - k * .34).toFixed(3)})`; c.style.opacity = (1 - k * .45).toFixed(2); c.style.zIndex = 9 - Math.round(Math.abs(d) * 3); if (Math.abs(x - mid) < near) { near = Math.abs(x - mid); best = i; } });
    if (best !== seen) { seen = flowAt = best; const p = P(e.children[best].dataset.id); if (p) $('#flow-info').innerHTML = flowInfo(p); }
  };
  measure(); flowTo(e, Math.min(flowAt, e.children.length - 1), true); paint();
  e.addEventListener('scroll', () => { q = q || requestAnimationFrame(paint); }, { passive: true });
  for (const ev of ['touchstart', 'pointerdown', 'wheel']) e.addEventListener(ev, () => hold(e), { passive: true });
  spotlight.fit = () => { measure(); flowTo(e, flowAt, true); paint(); };
}
// With a mouse, sliders can be pulled like on a phone.
let pull = null;
document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button || e.target.closest('input,select,textarea,.adp,.arrows,.ctl')) return; const el = e.target.closest('.track,.rail,.flow,.reel'); if (el) pull = { el, x: e.clientX, from: el.scrollLeft, on: false }; });
document.addEventListener('pointermove', e => { if (!pull) return; const d = e.clientX - pull.x; if (!pull.on && Math.abs(d) > 7) { pull.on = true; pull.el.classList.add('pull'); } if (pull.on) pull.el.scrollLeft = pull.from - d; });
const drop = e => {
  if (!pull) return; const { el, on, x } = pull; pull = null; if (!on) return;
  const by = x - e.clientX, kids = [...el.children]; hold(el);
  if (el.id === 'track') turnTo(Math.max(0, Math.min(kids.length - 1, Math.round((el.scrollLeft + Math.sign(by) * el.clientWidth * .3) / el.clientWidth)))); else if (el.id === 'flow') flowTo(el, flowNow(el)); else { const o = kids[0].offsetLeft, k = kids.reduce((a, c) => Math.abs(c.offsetLeft - o - el.scrollLeft) < Math.abs(a.offsetLeft - o - el.scrollLeft) ? c : a); slip(el, k.offsetLeft - o); }
  setTimeout(() => el.classList.remove('pull'), calm ? 0 : 420);
  const eat = v => { v.preventDefault(); v.stopPropagation(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60);
};
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
document.addEventListener('dragstart', e => { if (e.target.closest('.track,.rail,.flow,.reel')) e.preventDefault(); });
let wide = innerWidth; addEventListener('resize', () => { if ($('#flow') && innerWidth !== wide) spotlight.fit(); const t = $('#track'); if (t && innerWidth !== wide) { const n = Math.round(t.scrollLeft / wide); wide = innerWidth; t.style.scrollBehavior = 'auto'; t.scrollLeft = n * t.clientWidth; } });

/* ---------- tools ---------- */
// On a phone the answer can sit under the fold: bring it up, but only when it cannot be seen.
const near = s => { const e = $(s), b = e.getBoundingClientRect(); if (b.top > innerHeight - 120) e.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); };
const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'), fills = () => $$('[data-tool]').forEach(fill);
document.addEventListener('input', e => { const r = e.target, k = r.dataset?.tool; if (!k) return; tool[k] = +r.value; fill(r); $('#tv-' + k).textContent = r.value; $('#calc-out').innerHTML = calcResult(); });

/* ---------- cart ---------- */
const cartSave = () => { box.set('cart', ME.cart); ME.coupon = null; const n = ME.cart.reduce((a, i) => a + i.qty, 0), b = $('#cn'); if (b) { b.textContent = n; b.hidden = !n; b.parentElement.setAttribute('aria-label', 'Cart, ' + many(n, 'item')); } };
function add(id, qty) {
  const p = P(id), e = ME.cart.find(x => x.id === id), had = e?.qty || 0;
  if (p.stock != null && had + qty > p.stock) return toast(had ? `You already have ${had} in your cart, and we have ${p.stock} in stock.` : `We have only ${p.stock} of these in stock.`, true), false;
  if (had + qty > MAXQ) return toast(`For more than ${MAXQ} pieces, please message us on WhatsApp.`, true), false;
  e ? e.qty += qty : ME.cart.push({ id, qty }); cartSave(); count('AddToCart', { content_ids: [id], content_type: 'product', value: (priceFor(p, had + qty)[0] || 0) * qty }); return true;
}
let back;
function openLayer(html, cls = '') { back = document.activeElement; $('#layer').innerHTML = `<div class="shade" data-a="shut"></div><div class="sheet ${cls}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; document.body.classList.add('lock'); $('.sheet').focus(); }
function shut() { if (!$('#layer').innerHTML) return; $('#layer').innerHTML = ''; document.body.classList.remove('lock'); back?.isConnected && back.focus(); }
const sheetTop = t => `<div class="sh"><h2>${t}</h2><button class="ib" data-a="shut" aria-label="Close">${ic('x')}</button></div>`;
function drawCart() {
  const l = cartLines(), t = totalUp({ items: l });
  const body = sheetTop('Your cart') + (l.length ? `<ul class="lines">${l.map((i, n) => rowOf(i, `<div class="qty"><button data-a="cq" data-i="${n}" data-by="-1" aria-label="One less ${h(i.name)}">${ic('minus')}</button><input class="cqn" id="cq-${n}" data-cq="${n}" inputmode="numeric" maxlength="5" autocomplete="off" aria-label="Pieces of ${h(i.name)}" value="${i.qty}"><button data-a="cq" data-i="${n}" data-by="1" aria-label="One more ${h(i.name)}">${ic('plus')}</button><button class="lk" data-a="cq" data-i="${n}" data-by="0">Remove</button></div>`)).join('')}</ul><div class="sf"><p><span>Total</span><b>${t.open ? (t.sub ? rs(t.sub) + ' plus items we price by phone' : 'We confirm the price by phone') : rs(t.sub)}</b></p><a class="btn" href="${u('checkout')}">Checkout</a></div>` : `<div class="none"><p>Nothing here yet.</p><a class="btn" href="${u('shop')}">See all chargers</a></div>`);
  const s = $('.sheet.cart'); s ? s.innerHTML = body : openLayer(body, 'cart');
}

// The number of pieces on a product page, with the price it earns
function setQty(n) { const p = P(cur.id); cur.qty = Math.max(1, Math.min(MAXQ, p.stock ?? MAXQ, n || 1)); $('#qsum').innerHTML = qtySum(p, cur.qty); const t = tierFor(p, cur.qty)?.min || 1; $$('#tiers button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.q === t)); }
const press = (b, sel) => $$(sel).forEach(x => x.setAttribute('aria-pressed', x === b));
const A = {
  pin(b) { tool.pin = b.dataset.v; press(b, '.pinl button'); $('#pin-out').innerHTML = endResult(); near('#pin-out'); },
  ends(b) { tool.ends = b.dataset.v; tool.pin = ''; press(b, '[data-a=ends]'); $('#pinl').innerHTML = endTiles(); $('#pin-out').innerHTML = ''; },
  calc(b) { tool.tab = b.dataset.v; press(b, '[data-a=calc]'); $('#calc-form').innerHTML = calcForm(); fills(); $('#calc-out').innerHTML = calcResult(); },
  set(b) { tool[b.dataset.k] = b.dataset.v; press(b, `[data-a=set][data-k=${b.dataset.k}]`); $('#calc-out').innerHTML = calcResult(); },
  fault(b) { tool.fault = +b.dataset.v; press(b, '[data-a=fault]'); $('#fault-out').innerHTML = faultOut(); near('#fault-out'); },
  jump(b) { const e = document.getElementById(b.dataset.to); if (b.dataset.to === 'm-v') { hold($('#track'), 6e4); $('#track').scrollLeft = 0; scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); setTimeout(() => e.focus({ preventScroll: true }), calm ? 0 : 600); } else { e.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); $('button', e)?.focus({ preventScroll: true }); } },
  shut, cart: drawCart, skip() { $('#main').focus(); },
  quick(b) { if (add(b.dataset.id, 1)) drawCart(); }, add() { if (add(cur.id, cur.qty)) drawCart(); }, now() { if (ME.cart.some(x => x.id === cur.id) || add(cur.id, cur.qty)) go('checkout'); },
  q(b) { const p = P(cur.id), n = cur.qty + +b.dataset.by; if (n < 1) return; if (p.stock != null && n > p.stock) return toast(`We have only ${p.stock} of these in stock.`, true); setQty(n); $('#qty').value = cur.qty; },
  qset(b) { const p = P(cur.id), n = +b.dataset.q; if (p.stock != null && n > p.stock) return toast(`We have only ${p.stock} of these in stock. Ask us on WhatsApp for more.`, true); setQty(n); $('#qty').value = n; },
  cq(b) {
    const i = ME.cart[b.dataset.i], by = +b.dataset.by, redo = () => { cartSave(); if ($('.sheet.cart')) drawCart(); if (route() === 'checkout') keep(); };
    if (by > 0) { add(i.id, 1); return redo(); }
    if (by < 0 && i.qty > 1) { i.qty--; return redo(); }
    const at = +b.dataset.i; ME.cart.splice(at, 1); redo(); toast(`${P(i.id).name} is removed.`, false, ['Undo', () => { ME.cart.splice(at, 0, i); redo(); }]);
  },
  save(b) { const id = b.dataset.id, on = !ME.saved.includes(id); ME.saved = on ? [id, ...ME.saved] : ME.saved.filter(x => x !== id); box.set('saved', ME.saved); if (route() === 'saved') return keep(); $$(`.heart[data-id="${CSS.escape(id)}"]`).forEach(x => { x.setAttribute('aria-pressed', on); x.setAttribute('aria-label', (on ? 'Remove ' : 'Save ') + P(id).name); }); },
  clear() { f = { ...F0 }; route() === 'shop' || route().startsWith('c-') ? keep() : go('shop'); },
  thumb(b) { const r = $('#reel'); slip(r, b.dataset.i * r.clientWidth); },
  slide(b) { const r = $('.rail', b.closest('.railbox')); hold(r); railBy(r, +b.dataset.by); },
  flow(b) { const e = $('#flow'); hold(e); flowTo(e, Math.max(0, Math.min(e.children.length - 1, flowNow(e) + +b.dataset.by))); },
  flowpick(b) { const e = $('#flow'), i = +b.dataset.i; hold(e); if (i === flowNow(e)) go('p-' + b.dataset.id); else flowTo(e, i); },
  railcat(b) { pickCat = b.dataset.v; press(b, '.kchips button'); const r = $('#pick .rail'); r.innerHTML = pickItems(); hold(r); r.scrollLeft = 0; r.dispatchEvent(new Event('scroll')); },
  turn(b) { hold($('#track')); turnTo(slideNow() + +b.dataset.by); }, slideto(b) { hold($('#track')); turnTo(+b.dataset.i); },
  play() { ME.auto = !ME.auto; document.documentElement.classList.toggle('still', !ME.auto); $$('[data-a=play]').forEach(b => { b.innerHTML = ic(ME.auto ? 'pause' : 'play'); b.setAttribute('aria-label', (ME.auto ? 'Pause ' : 'Play ') + b.dataset.what); }); rests.clear(); },
  async copy(b) { try { await navigator.clipboard.writeText(b.dataset.t); toast('Copied.'); } catch { toast('Copying did not work. Please hold the number to select it.', true); } },
  share() { return A.copy({ dataset: { t: ORIGIN + u('p-' + cur.id) } }); },
  async code(b) { const c = $('#o-code').value.trim(); if (!c) { ME.coupon = null; return $('#sum').innerHTML = summary(); } b.disabled = true; try { ME.coupon = await api('coupon', { code: c, items: ME.cart }); $('#sum').innerHTML = summary(); } catch (e) { ME.coupon = null; b.disabled = false; oops(e); } },
  async mine(b) { await lookup(b.dataset.no, b.dataset.ph, b); },
  review(b) { openLayer(sheetTop('Write a review') + `<form data-f="review" class="form" novalidate data-no="${h(b.dataset.no)}" data-ph="${h(b.dataset.ph)}" data-id="${h(b.dataset.id)}"><p>${h(P(b.dataset.id).name)}</p><fieldset><legend>Your stars</legend><div class="rate5">${[5, 4, 3, 2, 1].map(i => `<input type="radio" name="stars" id="st${i}" value="${i}"><label for="st${i}" aria-label="${i} ${i === 1 ? 'star' : 'stars'}">${ic('star')}</label>`).join('')}</div></fieldset><label for="v-text">Your review<textarea id="v-text" name="text" rows="4" maxlength="800"></textarea></label><p class="mut">We show your first name only.</p><button class="btn">Send review</button></form>`); }
};
async function lookup(no, phone, b) {
  b.disabled = true;
  try { const o = await api('track', { no, phone }); remember(o); $('#found').innerHTML = orderView(o); $('#found').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }
  catch (e) {
    $('#found').innerHTML = '';
    if (!LIVE && e.code === 'none') $('#found').innerHTML = `<div class="panel"><h2>Ask us about ${h(String(no).toUpperCase())}</h2><p>This order was not made on this device, so we cannot show it here. Send us the number and we will tell you where it is.</p>${waLink(`Hello Geo Corner, where is my order ${no}? My mobile number is ${phone}.`, 'Ask on WhatsApp')}</div>`; else oops(e);
  }
  b.disabled = false;
}
const remember = o => { ME.mine = [[o.id, o.phone], ...ME.mine.filter(m => m[0] !== o.id)].slice(0, 12); box.set('mine', ME.mine); };
/* ---------- the customer's place on the map ---------- */
// Leaflet with OpenStreetMap: free and without a key, for light use.
let map, mapAt;
const setLoc = l => { if (l) ME.draft.loc = l; else delete ME.draft.loc; const n = $('#loc-note'); if (n) n.innerHTML = locNote(); };
const locSay = (t, bad) => { const n = $('#loc-note'); if (n) n.innerHTML = `<p class="${bad ? 'low' : 'mut'}">${h(t)}</p>`; };
const leaflet = () => leaflet.p = leaflet.p || new Promise((ok, no) => {
  const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = BASE + 'static/leaflet.css'; const s = document.createElement('script'); s.src = BASE + 'static/leaflet.js'; s.onload = ok; s.onerror = () => { leaflet.p = null; no(Bad('The map did not load. Please check your internet and try again.')); }; document.head.append(c, s);
});
async function showMap(lat, lng, zoom) {
  await leaflet(); const box = $('#lmap'); if (!box) return; $('#locmap').hidden = false;
  if (!map || map.getContainer() !== box) {
    if (map) { try { map.remove(); } catch {} }
    map = L.map(box, { scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false }); map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(map);
    map.on('click', e => map.panTo(e.latlng, { animate: false }));
    map.on('moveend', () => { // the place under the pin counts once the customer has moved the map
      if (!mapAt) return; const c = map.getCenter(), a = map.project(c), b = map.project(mapAt); if (Math.hypot(a.x - b.x, a.y - b.y) < 4) return;
      if (map.getZoom() < 16) { setLoc(null); locSay('Zoom in with + until you see your street, then put the pin on your gate.'); } else setLoc({ lat: c.lat, lng: c.lng, how: 'pin' });
    });
  }
  mapAt = null; map.invalidateSize({ pan: false }); map.setView([lat, lng], zoom, { animate: false }); mapAt = map.getCenter();
}
// Where the map opens: the middle of the area or city that was typed. Only a starting view, nothing is sent anywhere.
const AREAS = { 'johar town': [31.4697, 74.2728], 'model town': [31.4835, 74.3256], 'faisal town': [31.478, 74.304], 'garden town': [31.5, 74.322], 'iqbal town': [31.5103, 74.2866], 'wapda town': [31.4316, 74.265], 'bahria town': [31.367, 74.184], 'valencia': [31.4, 74.256], 'township': [31.45, 74.305], 'gulberg': [31.5102, 74.3441], 'samanabad': [31.535, 74.298], 'sabzazar': [31.517, 74.268], 'ichhra': [31.533, 74.318], 'cantt': [31.517, 74.385], 'dha': [31.475, 74.4], 'defence': [31.475, 74.4], 'baghbanpura': [31.581, 74.376], 'shahdara': [31.622, 74.284], 'hall road': [31.5637, 74.3183] };
const CITIES = { lahore: [31.5204, 74.3587], karachi: [24.8607, 67.0011], islamabad: [33.6844, 73.0479], rawalpindi: [33.5651, 73.0169], faisalabad: [31.4504, 73.135], multan: [30.1575, 71.5249], gujranwala: [32.1877, 74.1945], sialkot: [32.4945, 74.5229], peshawar: [34.0151, 71.5249], quetta: [30.1798, 66.975], hyderabad: [25.396, 68.3578], bahawalpur: [29.3956, 71.6836], sargodha: [32.0836, 72.6711], gujrat: [32.5731, 74.1005], sahiwal: [30.6682, 73.1114], sheikhupura: [31.7131, 73.9783], jhelum: [32.9425, 73.7257], abbottabad: [34.1688, 73.2215], 'rahim yar khan': [28.4212, 70.2989], sukkur: [27.7052, 68.8574] };
const startAt = (address, city) => {
  const c = city.trim().toLowerCase(), a = ' ' + address.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ', k = (!c || c === 'lahore') && Object.keys(AREAS).find(k => a.includes(' ' + k + ' '));
  return k ? [...AREAS[k], 14] : c && !CITIES[c] ? [30.4, 69.4, 6] : [...CITIES[c || 'lahore'], 12];
};
Object.assign(A, {
  async locme(b) {
    if (!navigator.geolocation) return locSay('This browser cannot share your location. Put a pin on the map instead.', true);
    b.disabled = true; locSay('Looking for you. Please press Allow if your phone asks.');
    try {
      const { coords: c } = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }));
      setLoc({ lat: c.latitude, lng: c.longitude, how: c.accuracy > 100 ? 'rough' : 'gps' }); await showMap(c.latitude, c.longitude, c.accuracy > 1500 ? 13 : 17);
    } catch (e) { if (e.user) return oops(e); locSay(e.code === 1 ? 'Your phone did not allow it. Switch location on for this site, or put a pin on the map.' : 'We could not find you. Switch on location (GPS) and try again, or put a pin on the map.', true); } finally { b.disabled = false; }
  },
  async locfind(b) {
    b.disabled = true; const l = ME.draft.loc;
    try { await showMap(...(l ? [l.lat, l.lng, 17] : startAt($('#o-address').value, $('#o-city').value))); if (!l) locSay('Zoom in with + and move the map until the pin is on your gate.'); } catch (e) { locSay(e.message, true); } finally { b.disabled = false; }
  },
  locok() { const l = ME.draft.loc; if (!l) return; if (map && map.getZoom() < 16) return toast('Please zoom in until you see your street.', true); setLoc({ ...l, how: 'pin' }); },
  locdel() { setLoc(null); mapAt = null; $('#locmap').hidden = true; }
});
const F = {
  find(d, fm) { f = { ...F0, q: d.q.trim() }; if (!f.q) return $('input', fm).focus(); go('shop'); },
  match(d) { const v = +d.v; if (!v) return $('#m-v').focus(); f = { ...F0, v: String(v), a: +d.a ? String(+d.a) : '' }; go('c-' + d.cat); },
  async order(d) {
    const b = $('#place'), was = b.innerHTML; b.disabled = true; b.textContent = LIVE ? 'Placing your order' : 'Opening WhatsApp';
    const key = box.get('key') || [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); box.set('key', key);
    try {
      const o = cur.order = await api('order', { ...d, loc: ME.draft.loc, coupon: ME.coupon?.code, items: ME.cart, key });
      if (!LIVE) { const a = document.createElement('a'); a.href = wa(orderText(o)); a.target = '_blank'; a.rel = 'noopener'; a.click(); }
      ME.cart = []; cartSave(); box.set('key', null); ME.draft = { ...d, note: '' }; box.set('draft', ME.draft); remember(o);
      count('Purchase', { value: o.total, transaction_id: o.id, content_ids: o.items.map(i => i.id), content_type: 'product' }); go('done'); load();
    } catch (e) { b.disabled = false; b.innerHTML = was; oops(e); }
  },
  track(d, fm) { if (route() !== 'track') { go('track'); $('#t-no').value = d.no; $('#t-phone').value = d.phone; fm = $('[data-f=track]'); } return lookup(d.no, d.phone, $('.btn', fm)); },
  model(d) { const a = document.createElement('a'); a.href = wa(`Hello Geo Corner, which charger do I need for this device? ${d.text.trim()}`); a.target = '_blank'; a.rel = 'noopener'; a.click(); },
  async message(d, fm) { const b = $('.btn', fm); b.disabled = true; try { await api('message', d); fm.reset(); toast('We have your message and will reply soon.'); } catch (e) { oops(e); } b.disabled = false; },
  async review(d, fm) { if (!d.stars) return toast('Please choose 1 to 5 stars.', true); const b = $('.btn', fm); b.disabled = true; try { await api('review', { ...d, no: fm.dataset.no, phone: fm.dataset.ph, product: fm.dataset.id }); shut(); toast('Thank you. Your review shows here once we have read it.'); } catch (e) { b.disabled = false; oops(e); } }
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) { const fn = A[b.dataset.a] || window.Admin?.act[b.dataset.a]; if (fn) { e.preventDefault(); Promise.resolve().then(() => fn(b)).catch(oops); } return; }
  const a = e.target.closest('a[href]'); if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  const x = new URL(a.href); if (x.origin !== location.origin || !x.pathname.startsWith(BASE) || /\.\w+$/.test(x.pathname)) return;
  if (route() === 'admin' || x.pathname === u('admin')) return; // a fresh page, so that no statistics script is ever open beside the admin
  e.preventDefault(); f = { ...F0 }; spots[last] = scrollY; moved = true; history.pushState(null, '', x.pathname + x.search); draw();
});
document.addEventListener('submit', e => { e.preventDefault(); const fm = e.target; if (!check(fm)) return; const fn = F[fm.dataset.f] || window.Admin?.forms[fm.dataset.f]; if (fn) Promise.resolve().then(() => fn(Object.fromEntries(new FormData(fm)), fm)).catch(oops); });
document.addEventListener('input', e => {
  const fm = e.target.form;
  if (e.target.id === 'qty' || e.target.dataset.cq) e.target.value = e.target.value.replace(/\D/g, '');
  if (e.target.id === 'qty') setQty(+e.target.value);
  if (fm?.dataset.f === 'match') { hold($('#track'), 6e5); const n = e.target.name; if (n !== 'cat') e.target.value = e.target.value.replace(',', '.').replace(/[^\d.]/g, ''); mt[n] = e.target.value;
    if (n === 'cat') { const p = S.products.find(p => p.cat === mt.cat && p.featured) || S.products.find(p => p.cat === mt.cat); mt.v = p?.v ?? ''; mt.a = p?.a ?? ''; $('#m-v').value = mt.v; $('#m-a').value = mt.a; }
    const r = finderResult(); $('#mled').className = 'led ' + r.on; $('#mres').innerHTML = r.html; }
  if (fm?.dataset.f === 'order' && e.target.name !== 'coupon') { ME.draft = { ...ME.draft, ...Object.fromEntries(new FormData(fm)) }; box.set('draft', { ...ME.draft, loc: undefined }); // a pin is for one order, so it is not kept on the phone
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'qty') { const p = P(cur.id); if (p.stock != null && +t.value > p.stock) toast(`We have only ${p.stock} of these in stock.`, true); t.value = cur.qty; }
  if (t.dataset?.cq) { const i = ME.cart[t.dataset.cq], p = P(i.id), max = Math.min(MAXQ, p.stock ?? MAXQ), n = +t.value || i.qty; if (n > max) toast(`We have only ${max} of these in stock.`, true); i.qty = Math.min(max, n); cartSave(); drawCart(); if (route() === 'checkout') keep(); }
  if (t.name === 'way' && t.form?.dataset.f === 'order') { keep(); $(`[name=way][value=${t.value}]`).focus(); }
  if (t.dataset?.f0) { f[t.dataset.f0] = t.value.replace(',', '.').trim(); if (t.dataset.f0 === 'a' && !(+f.a > 0)) f.a = ''; keep(); }
  if (t.id === 'rc' && t.files[0]) { t.disabled = true; try { await api('receipt', { no: t.dataset.no, phone: t.dataset.ph, img: await shrink(t.files[0], 1400, 'image/jpeg') }); t.closest('label').outerHTML = '<p class="good">We have your screenshot.</p>'; toast('We have your screenshot and will confirm your payment.'); } catch (x) { t.disabled = false; t.value = ''; oops(x); } }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') shut();
  if (e.key === 'Tab' && $('.sheet')) { const l = $$('.sheet a,.sheet button,.sheet input,.sheet select,.sheet textarea').filter(x => x.offsetParent), a = document.activeElement; if (e.shiftKey ? a === l[0] || a === $('.sheet') : a === l.at(-1)) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0)?.focus(); } }
});
addEventListener('popstate', draw); try { history.scrollRestoration = 'manual'; } catch {}
setInterval(() => { ME.now = Date.now(); const o = openNow(); $$('.now').forEach(x => x.innerHTML = nowTag(o)); }, 60000);

function pixels() {
  const { gaId, pixelId } = S.settings; if (pixels.done || route() === 'admin') return; pixels.done = !!(gaId || pixelId);
  const add = s => { const e = document.createElement('script'); e.async = true; e.src = s; document.head.append(e); };
  if (gaId) { window.dataLayer = []; window.gtag = function () { dataLayer.push(arguments); }; gtag('js', new Date()); gtag('config', gaId); add('https://www.googletagmanager.com/gtag/js?id=' + gaId); }
  if (pixelId) { const q = window.fbq = function () { q.callMethod ? q.callMethod.apply(q, arguments) : q.queue.push(arguments); }; q.push = q; q.loaded = true; q.version = '2.0'; q.queue = []; add('https://connect.facebook.net/en_US/fbevents.js'); fbq('init', pixelId); fbq('track', 'PageView'); }
}
// Paint from what the page already carries, then take the newest prices and stock.
async function load() {
  const x = await api('shop'); if (LIVE && !x.categories.length) return; // joined but not started yet
  if (LIVE) box.set('shop', x);
  const same = JSON.stringify(x) === JSON.stringify(S); S = x; pixels(); if (!same && route() !== 'admin' && !$('.sheet') && !(document.activeElement?.form?.dataset.f === 'order')) keep();
}
S = LIVE ? box.get('shop') || local({ op: 'shop' }) : local({ op: 'shop' });
S.settings.hasCodes = !LIVE && deviceDb.list('coupons').length > 0;
if (!LIVE && ['settings', 'categories', 'products', 'coupons', 'slides', 'ends', 'faults', 'faqs', 'rails'].some(k => Object.keys(deviceDb.own(k)).length)) ME.note = `<p class="note">You changed the shop on this device. Customers do not see it yet. <a href="${u('admin')}">Open admin</a></p>`;
ME.cart = ME.cart.filter(i => P(i.id) && i.qty > 0); draw(); pixels(); if (LIVE) load().catch(() => {});
