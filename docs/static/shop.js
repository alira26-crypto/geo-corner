// Shop rules, written once. They run in two homes: in the browser while no Google Sheet is joined,
// and inside Google Apps Script (backend/Code.gs is built from this file). Everything here is synchronous.
var PAYS = { cod: 'Cash on delivery', shop: 'Pay at the shop', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', raast: 'Raast', bank: 'Bank transfer' };
var FLOW = { deliver: ['new', 'confirmed', 'packed', 'shipped', 'delivered'], pickup: ['new', 'confirmed', 'packed', 'delivered'] };
var KINDS = ['categories', 'products', 'coupons', 'reviews', 'messages', 'orders'];

function Bad(m, field, code) { var e = new Error(m); e.user = true; e.field = field; e.code = code; return e; }
function money(n) { return 'Rs ' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, ','); }
function cleanPhone(v, field) {
  var n = String(v || '').replace(/\D/g, '').replace(/^(0092|92|0)/, '');
  if (!/^3\d{9}$/.test(n)) throw Bad('Please enter a mobile number like 0300 1234567.', field || 'phone');
  return '0' + n;
}
function priceOf(p) { // [what the customer pays, full price]
  if (p.price == null) return [null, null];
  var d = p.disc || 0;
  return [d ? (p.discType === 'fixed' ? Math.max(1, p.price - d) : Math.floor((p.price * (100 - d) + 50) / 100)) : p.price, p.price];
}
function totalUp(o) { // open = at least one price still has to be told to the customer
  o.open = o.items.some(function (i) { return i.price == null; });
  o.sub = o.items.reduce(function (a, i) { return a + (i.price || 0) * i.qty; }, 0);
  o.saved = o.items.reduce(function (a, i) { return a + (i.price == null ? 0 : (i.list - i.price) * i.qty); }, 0);
  o.total = Math.max(0, o.sub - (o.disc || 0) - (o.extra || 0)) + (o.fee || 0);
  o.paid = (o.payments || []).reduce(function (a, p) { return a + p.amount; }, 0);
  o.due = o.total - o.paid;
  return o;
}
/* The match rule for chargers. Volts must be the same (laptops of 18.5 to 19.5 allow half a volt), amps the same or more. */
function fits(p, v, a) {
  if (v && !(p.v && (Math.abs(p.v - v) < 0.01 || (p.art === 'brick' && p.v >= 18.5 && p.v <= 19.5 && v >= 18.5 && v <= 19.5 && Math.abs(p.v - v) <= 0.51)))) return false;
  return !a || (p.a != null && p.a >= a - 0.001);
}

/* db: get(kind,id) -> {id,...} or null, set(kind,id,obj) del(kind,id) list(kind) -> [{id,...}]
   env: now() orderId(db) auth(token) save(dataUrl,isPublic) notify(what,record) limit(name,max,minutes) + account functions */
function makeCore(db, env) {
  var S = function (v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max || 200); };
  var N = function (v, what, field, max) {
    if (v === '' || v == null) return null;
    var n = Number(v); if (!isFinite(n) || n < 0 || n > (max || 1e8)) throw Bad('Please check the ' + what + '.', field);
    return n;
  };
  var W = function (v, what, field, max) { var n = N(v, what, field, max); if (n != null && n !== Math.floor(n)) throw Bad('The ' + what + ' must be a whole number.', field); return n; };
  var pic = function (u) { u = String(u || ''); return /^https:\/\/[^\s"'<>]+$/.test(u) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u) || /^static\/[\w./-]+$/.test(u) ? u : ''; };
  var web = function (u) { u = S(u, 300); return /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ''; };
  var settings = function () { return db.get('settings', 'main') || {}; };
  var paysOn = function () { return (settings().pays || []).filter(function (p) { return p.on && PAYS[p.id]; }); };
  var orderNo = function (v) { var t = S(v, 40).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GC/, ''); return 'GC-' + t; };
  var find = function (d) {
    var ph = cleanPhone(d.phone), id = orderNo(d.no);
    env.limit('track' + id, 12, 10);
    var o = db.get('orders', id);
    if (!o || o.phone !== ph) throw Bad('We could not find an order with this number and mobile number. Please check both.', 'no', 'none');
    return o;
  };
  var payInfo = function (o) { var p = paysOn().filter(function (p) { return p.id === o.pay; })[0] || {}; return { id: o.pay, name: PAYS[o.pay], title: p.title || '', no: p.no || '', note: p.note || '', qr: p.qr || '' }; };
  // What the customer may see of an order
  var open = function (o) {
    o = totalUp(o);
    var r = {}; ['id', 'name', 'phone', 'way', 'city', 'address', 'note', 'pay', 'coupon', 'disc', 'extra', 'fee', 'status', 'at', 'log', 'courier', 'open', 'sub', 'saved', 'total', 'paid', 'due'].forEach(function (k) { r[k] = o[k]; });
    r.items = o.items.map(function (i) { return { id: i.id, name: i.name, price: i.price, list: i.list, qty: i.qty }; });
    r.sent = (o.receipts || []).length; r.payInfo = payInfo(o);
    return r;
  };
  var linesOf = function (items) {
    if (!Array.isArray(items) || !items.length) throw Bad('Your cart is empty.');
    if (items.length > 40) throw Bad('Please send large orders to us on WhatsApp.');
    return items.map(function (i) {
      var p = db.get('products', S(i.id, 80)), q = Math.floor(Number(i.qty));
      if (!p || p.hidden) throw Bad('One item in your cart is no longer sold. Please remove it to continue.');
      if (!(q >= 1 && q <= 500)) throw Bad('Please check the quantity of ' + p.name + '.');
      var pr = priceOf(p);
      return { id: S(i.id, 80), name: p.name, price: pr[0], list: pr[1], cost: p.cost == null ? null : p.cost, qty: q };
    });
  };
  var useCoupon = function (code, lines) {
    code = S(code, 30).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) return { code: '', disc: 0 };
    var c = db.get('coupons', code), sub = lines.reduce(function (a, i) { return a + (i.price || 0) * i.qty; }, 0);
    if (!c || !c.active || (c.until && env.now() > c.until + 864e5)) throw Bad('This discount code is not valid. Please check the spelling.', 'coupon');
    if (!sub) throw Bad('This code works on items that show a price.', 'coupon');
    if (sub < (c.min || 0)) throw Bad('This code works on orders of ' + money(c.min) + ' or more.', 'coupon');
    return { code: code, disc: Math.min(sub, c.type === 'percent' ? Math.floor(sub * c.value / 100) : c.value) };
  };
  var moveStock = function (o, sign) {
    var by = {}; o.items.forEach(function (i) { by[i.id] = (by[i.id] || 0) + i.qty; });
    Object.keys(by).forEach(function (id) { var p = db.get('products', id); if (p && p.stock != null) { p.stock = Math.max(0, p.stock + sign * by[id]); db.set('products', id, p); } });
  };
  var need = function (id) { var o = db.get('orders', S(id, 40)); if (!o) throw Bad('This order is no longer here.'); return o; };
  var put = function (o) { totalUp(o); db.set('orders', o.id, o); return o; };

  var clean = {
    categories: function (d) { if (!S(d.name)) throw Bad('Please enter the category name.', 'name'); return { name: S(d.name, 60), art: S(d.art, 20) || 'wall', text: S(d.text, 200), img: pic(d.img), sort: N(d.sort, 'order', 'sort') || 0, hidden: !!d.hidden }; },
    products: function (d, id) {
      if (!S(d.name)) throw Bad('Please enter the product name.', 'name');
      if (!db.get('categories', S(d.cat, 60))) throw Bad('Please choose a category.', 'cat');
      var x = { name: S(d.name, 120), cat: S(d.cat, 60), art: S(d.art, 20) || 'wall', v: N(d.v, 'volts', 'v', 1000), a: N(d.a, 'amps', 'a', 1000), w: N(d.w, 'watts', 'w', 1e5), pin: S(d.pin, 80), fits: S(d.fits, 300), desc: S(d.desc, 1500), sku: S(d.sku, 40), price: W(d.price, 'price', 'price'), disc: W(d.disc, 'discount', 'disc') || 0, discType: d.discType === 'fixed' ? 'fixed' : 'percent', cost: W(d.cost, 'cost', 'cost'), stock: W(d.stock, 'stock', 'stock', 1e6), featured: !!d.featured, hidden: !!d.hidden, imgs: (d.imgs || []).map(pic).filter(Boolean).slice(0, 6), at: Number(d.at) || env.now() };
      if (x.price === 0) throw Bad('The price must be 1 or more. Leave it empty to show "Ask for price".', 'price');
      if (x.discType === 'percent' ? x.disc > 95 : x.price != null && x.disc >= x.price) throw Bad(x.discType === 'percent' ? 'The discount can be 95 percent at most.' : 'The discount must be less than the price.', 'disc');
      if (x.sku && db.list('products').some(function (p) { return p.id !== id && (p.sku || '').toLowerCase() === x.sku.toLowerCase(); })) throw Bad('Another product already uses this code.', 'sku');
      return x;
    },
    coupons: function (d) {
      var x = { type: d.type === 'fixed' ? 'fixed' : 'percent', value: W(d.value, 'discount', 'value'), min: W(d.min, 'minimum order', 'min') || 0, until: Number(d.until) || null, active: !!d.active };
      if (!x.value || (x.type === 'percent' && x.value > 95)) throw Bad('Please enter a discount from 1 to 95 percent, or an amount in rupees.', 'value');
      return x;
    },
    reviews: function (d, id) { var r = db.get('reviews', id); if (!r) throw Bad('This review is no longer here.'); r.status = d.status === 'shown' ? 'shown' : 'hidden'; return r; },
    messages: function (d, id) { var r = db.get('messages', id); if (!r) throw Bad('This message is no longer here.'); r.status = 'done'; return r; },
    settings: function (d) {
      var s = settings(), x = {}, k;
      for (k in s) if (k !== 'id') x[k] = s[k];
      ['name', 'tagline', 'address', 'announce', 'heroTitle', 'heroText'].forEach(function (k) { if (k in d) x[k] = S(d[k], 300); });
      ['about', 'policy'].forEach(function (k) { if (k in d) x[k] = S(d[k], 3000); });
      ['ig', 'fb', 'tt', 'yt', 'wach'].forEach(function (k) { if (k in d) x[k] = web(d[k]); });
      if ('phone' in d) { if (!/^\+?[\d\s-]{10,17}$/.test(S(d.phone))) throw Bad('Please enter a phone number like +92 300 1234567.', 'phone'); x.phone = S(d.phone, 20); }
      if ('wa' in d) { if (S(d.wa) && !/^\+?[\d\s-]{10,17}$/.test(S(d.wa))) throw Bad('Please enter a WhatsApp number like +92 300 1234567.', 'wa'); x.wa = S(d.wa, 20); }
      if ('email' in d) { if (S(d.email) && !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]{2,}$/.test(S(d.email))) throw Bad('Please enter an email like name@gmail.com.', 'email'); x.email = S(d.email, 120); }
      if ('deliveryFee' in d) x.deliveryFee = W(d.deliveryFee, 'delivery charge', 'deliveryFee');
      if ('freeOver' in d) x.freeOver = W(d.freeOver, 'amount', 'freeOver');
      if ('gaId' in d) { if (S(d.gaId) && !/^G-[A-Z0-9]{6,14}$/.test(S(d.gaId))) throw Bad('The Google Analytics ID looks like G-ABC1234567.', 'gaId'); x.gaId = S(d.gaId); }
      if ('pixelId' in d) { if (S(d.pixelId) && !/^\d{10,18}$/.test(S(d.pixelId))) throw Bad('The Meta Pixel ID is 15 or 16 digits.', 'pixelId'); x.pixelId = S(d.pixelId); }
      if (Array.isArray(d.hours) && d.hours.length === 7) x.hours = d.hours.map(function (h) { return Array.isArray(h) && h[0] >= 0 && h[1] <= 24 && h[0] < h[1] ? [Number(h[0]), Number(h[1])] : null; });
      if (Array.isArray(d.pays)) {
        x.pays = d.pays.filter(function (p) { return PAYS[p.id]; }).map(function (p) { return { id: p.id, on: !!p.on, title: S(p.title, 80), no: S(p.no, 60), note: S(p.note, 300), qr: pic(p.qr) }; });
        if (!x.pays.some(function (p) { return p.on; })) throw Bad('Please keep at least one way to pay switched on.');
        x.pays.forEach(function (p) { if (p.on && ['jazzcash', 'easypaisa', 'raast', 'bank'].indexOf(p.id) > -1 && !p.no) throw Bad('Please enter the account number for ' + PAYS[p.id] + '.', 'no-' + p.id); });
      }
      return x;
    }
  };

  var pub = {
    shop: function () {
      var s = settings(), out = {}, k; for (k in s) if (k !== 'id') out[k] = s[k];
      out.pays = paysOn().map(function (p) { return { id: p.id }; });
      var cats = db.list('categories').filter(function (c) { return !c.hidden; }).sort(function (a, b) { return a.sort - b.sort; }), on = {}; cats.forEach(function (c) { on[c.id] = 1; });
      return {
        settings: out, categories: cats,
        products: db.list('products').filter(function (p) { return !p.hidden && on[p.cat]; }).map(function (p) { var x = {}, k; for (k in p) if (k !== 'cost') x[k] = p[k]; return x; }),
        reviews: db.list('reviews').filter(function (r) { return r.status === 'shown'; }).map(function (r) { return { product: r.product, name: r.name, stars: r.stars, text: r.text, at: r.at }; })
      };
    },
    coupon: function (d) { return useCoupon(d.code, linesOf(d.items)); },
    order: function (d) {
      env.limit('order', 30, 5);
      var key = S(d.key, 60);
      if (key) { var old = db.list('orders').filter(function (o) { return o.key === key; })[0]; if (old) return open(old); }
      var name = S(d.name, 80); if (name.length < 3) throw Bad('Please enter your full name.', 'name');
      var ph = cleanPhone(d.phone), way = d.way === 'pickup' ? 'pickup' : 'deliver', city = S(d.city, 60), address = S(d.address, 300);
      if (way === 'deliver' && city.length < 3) throw Bad('Please enter your city.', 'city');
      if (way === 'deliver' && address.length < 10) throw Bad('Please enter the full address: house, street and area.', 'address');
      if (!paysOn().some(function (p) { return p.id === d.pay; }) || (way === 'pickup' && d.pay === 'cod') || (way === 'deliver' && d.pay === 'shop')) throw Bad('Please choose how you will pay.', 'pay');
      var items = linesOf(d.items), want = {}; items.forEach(function (i) { want[i.id] = (want[i.id] || 0) + i.qty; });
      Object.keys(want).forEach(function (id) { var p = db.get('products', id); if (p.stock != null && p.stock < want[id]) throw Bad(p.stock < 1 ? p.name + ' is sold out at the moment.' : 'Only ' + p.stock + ' left of ' + p.name + '. Please lower the quantity.'); });
      var c = useCoupon(d.coupon, items), s = settings(), anyOpen = items.some(function (i) { return i.price == null; }), sub = items.reduce(function (a, i) { return a + (i.price || 0) * i.qty; }, 0);
      var fee = way === 'pickup' ? 0 : !anyOpen && s.freeOver != null && sub - c.disc >= s.freeOver ? 0 : s.deliveryFee == null ? null : s.deliveryFee, at = env.now();
      var o = put({ id: env.orderId(db), key: key, name: name, phone: ph, way: way, city: way === 'pickup' ? '' : city, address: way === 'pickup' ? '' : address, note: S(d.note, 500), pay: d.pay, items: items, coupon: c.code, disc: c.disc, extra: 0, fee: fee, status: 'new', at: at, log: [['new', at]], payments: [], receipts: [], courier: null });
      moveStock(o, -1); env.notify('order', o);
      return open(o);
    },
    track: function (d) { return open(find(d)); },
    receipt: function (d) {
      var o = find(d); if ((o.receipts || []).length >= 5) throw Bad('We already have your screenshots. We will check them soon.');
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(d.img || '') || d.img.length > 4e6) throw Bad('Please choose a picture smaller than 3 MB.');
      o.receipts = (o.receipts || []).concat(env.save(d.img, false)); put(o); env.notify('receipt', o); return { sent: o.receipts.length };
    },
    review: function (d) {
      var o = find(d), id = S(d.product, 80), n = Math.floor(Number(d.stars));
      if (!o.items.some(function (i) { return i.id === id; })) throw Bad('This order does not have this product in it.', 'no');
      if (o.status !== 'delivered') throw Bad('You can write a review once your order is delivered.', 'no');
      if (!(n >= 1 && n <= 5)) throw Bad('Please choose 1 to 5 stars.');
      if (S(d.text).length < 3) throw Bad('Please write a few words.', 'text');
      db.set('reviews', o.id + '-' + id, { product: id, order: o.id, name: o.name.split(' ')[0], stars: n, text: S(d.text, 800), status: 'new', at: env.now() }); env.notify('review', o); return {};
    },
    message: function (d) {
      env.limit('message', 20, 5);
      if (S(d.text).length < 3) throw Bad('Please write your message.', 'text');
      var m = { name: S(d.name, 80), phone: cleanPhone(d.phone), text: S(d.text, 1000), status: 'new', at: env.now() };
      db.set('messages', env.now().toString(36) + Math.random().toString(36).slice(2, 6), m); env.notify('message', m); return {};
    },
    state: function (d) { return env.state(d); }, setup: function (d) {
      var r = env.setup(d);
      // First start: take the starting list from the website, only into an empty shop.
      if (d.seed && !db.get('settings', 'main')) { db.set('settings', 'main', d.seed.settings); ['categories', 'products'].forEach(function (k) { (d.seed[k] || []).forEach(function (x) { var y = {}, i; for (i in x) if (i !== 'id') y[i] = x[i]; db.set(k, x.id, y); }); }); }
      return r;
    }, login: function (d) { return env.login(d); }
  };
  var own = {
    all: function () { var r = { settings: settings() }; KINDS.forEach(function (k) { r[k] = db.list(k); }); r.orders.forEach(totalUp); r.orders.sort(function (a, b) { return b.at - a.at; }); return r; },
    save: function (d) {
      if (!clean[d.kind]) throw Bad('This cannot be saved.');
      var id = d.kind === 'settings' ? 'main' : S(d.id, 80);
      if (!/^[\w-]{1,80}$/.test(id)) throw Bad('Please use letters and numbers in the name.', 'name');
      if (d.fresh && db.get(d.kind, id)) throw Bad(d.kind === 'coupons' ? 'This code already exists.' : 'Something with this name already exists. Please choose another name.', d.kind === 'coupons' ? 'code' : 'name');
      var x = clean[d.kind](d.data || {}, id), now = d.kind === 'products' && db.get('products', id);
      // An order may have come in while the form was open: keep the difference, not the old number.
      if (now && d.data.stockWas != null && x.stock != null && now.stock != null) x.stock = Math.max(0, now.stock + x.stock - Number(d.data.stockWas));
      db.set(d.kind, id, x); x.id = id; return x;
    },
    del: function (d) {
      if (['categories', 'products', 'coupons', 'reviews', 'messages'].indexOf(d.kind) < 0) throw Bad('This cannot be deleted.');
      if (d.kind === 'categories' && db.list('products').some(function (p) { return p.cat === d.id; })) throw Bad('Please move or delete the products in this category first.');
      db.del(d.kind, S(d.id, 80)); return {};
    },
    status: function (d) {
      var o = need(d.id), was = o.status, to = d.status;
      if (to !== 'cancelled' && FLOW[o.way].indexOf(to) < 0) throw Bad('Please choose a step from the list.');
      if (d.courier) o.courier = S(d.courier.name) || S(d.courier.no) ? { name: S(d.courier.name, 60), no: S(d.courier.no, 60), url: web(d.courier.url) } : null;
      if (to !== was) { if (to === 'cancelled') moveStock(o, 1); else if (was === 'cancelled') moveStock(o, -1); o.status = to; o.log = o.log.concat([[to, env.now()]]); }
      return put(o);
    },
    amounts: function (d) {
      var o = need(d.id);
      (d.prices || []).forEach(function (v, i) { if (!o.items[i]) return; var n = W(v, 'price', 'pr-' + i); if (n === 0) throw Bad('The price must be 1 or more.', 'pr-' + i); if (n !== o.items[i].price) { o.items[i].price = n; if (n != null && !(o.items[i].list >= n)) o.items[i].list = n; } });
      o.fee = W(d.fee, 'delivery charge', 'fee'); o.extra = W(d.extra, 'discount', 'extra') || 0; totalUp(o);
      if (o.disc + o.extra > o.sub) throw Bad('The discount is more than the order.', 'extra');
      if (o.due < 0) throw Bad('The customer has already paid ' + money(o.paid) + ', which is more than this total.', 'extra');
      return put(o);
    },
    pay: function (d) {
      var o = totalUp(need(d.id)), n = W(d.amount, 'amount', 'amount');
      if (!n) throw Bad('Please enter the amount.', 'amount');
      if (o.open) throw Bad('Please set the missing prices first.', 'amount');
      if (n > o.due) throw Bad('Only ' + money(Math.max(0, o.due)) + ' is left to pay on this order.', 'amount');
      o.payments = (o.payments || []).concat({ amount: n, way: PAYS[d.way] ? d.way : 'cod', at: env.now() }); return put(o);
    },
    unpay: function (d) { var o = need(d.id); o.payments = (o.payments || []).filter(function (_, i) { return i !== Number(d.n); }); return put(o); },
    upload: function (d) { if (!/^data:image\/(png|jpeg|webp);base64,/.test(d.img || '') || d.img.length > 4e6) throw Bad('Please choose a picture smaller than 3 MB.'); return { url: env.save(d.img, true) }; },
    password: function (d) { return env.password(d); },
    logout: function (d) { return env.logout(d); }
  };
  return function (d) {
    var has = function (o) { return Object.prototype.hasOwnProperty.call(o, d.op); };
    if (has(pub)) return pub[d.op](d);
    if (has(own)) { if (!env.auth(d.token)) throw Bad('Please sign in again.', null, 'signin'); return own[d.op](d); }
    throw Bad('This request is not known.');
  };
}


// Drawings of the products, made from their own numbers. A real photo from admin takes their place.
var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
var Art = (function () {
  var C = { case: '#2b2e33', top: '#3d4148', edge: '#17191c', cord: '#24272b', metal: '#c9ced4', shade: '#9ba2aa', pale: '#e9ecef' };
  var cord = function (d, w, c) { return '<path d="' + d + '" fill="none" stroke="' + (c || C.cord) + '" stroke-width="' + (w || 9) + '" stroke-linecap="round" stroke-linejoin="round"/>'; };
  var num = function (n) { return String(n).replace(/\.0$/, ''); };
  // The rating label: what the buyer compares with the old charger
  var label = function (x, y, w, p, bat) {
    var k = w / 150, big = p.v == null ? '' : num(p.v) + 'V', amp = p.a == null ? '' : num(p.a) + 'A';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><rect width="150" height="76" rx="4" fill="#fff"/><g font-family="Archivo,Arial,sans-serif" fill="#111"><text x="9" y="17" font-size="10" font-weight="600">' + (bat ? 'BATTERY' : 'OUTPUT') + '</text>'
      + '<text x="8" y="52" font-size="' + (amp && (big + amp).length > 8 ? 28 : 33) + '" font-weight="800" style="font-stretch:75%"' + (amp ? ' textLength="' + Math.min(134, 17 * (big + amp).length + 8) + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + big + (amp ? ' ' + amp : '') + '</text></g>'
      + '<path d="M9 63h44M9 68h30" stroke="#8b9198" stroke-width="2"/><g fill="none" stroke="#111" stroke-width="1.6"><circle cx="112" cy="66" r="5"/><circle cx="112" cy="66" r="1" fill="#111"/><path d="M97 66h10M117 66h10M91 66h4M131 66h5M133.5 63.5v5"/></g></g>';
  };
  var led = function (x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="9" fill="#12d46b" opacity=".28"/><circle cx="' + x + '" cy="' + y + '" r="4.5" fill="#19e67a"/>'; };
  var tip = function (p, x, y, r) { // the end that goes into the device
    var s = p.pin || '', g;
    if (/usb-c/i.test(s)) g = '<rect x="0" y="-13" width="40" height="26" rx="5" fill="' + C.case + '"/><rect x="40" y="-9" width="24" height="18" rx="8" fill="' + C.metal + '"/><rect x="58" y="-3" width="5" height="6" rx="3" fill="#555"/>';
    else if (/square/i.test(s)) g = '<rect x="0" y="-14" width="42" height="28" rx="4" fill="' + C.case + '"/><rect x="42" y="-8" width="26" height="16" fill="#ffc400"/><path d="M50-8v16" stroke="#b88600" stroke-width="2"/>';
    else g = '<rect x="0" y="-12" width="42" height="24" rx="6" fill="' + C.case + '"/><rect x="42" y="-8" width="' + (/centre pin/.test(s) ? 24 : 30) + '" height="16" rx="2" fill="' + (/blue/i.test(s) ? '#2470d8' : C.metal) + '"/><path d="M42 5h28" stroke="#0003" stroke-width="4"/>';
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')">' + g + '</g>';
  };
  var T = {
    brick: function (p) {
      return cord('M-10 78C60 60 62 150 92 168') + cord('M306 214C372 226 388 292 330 306S214 292 196 322', 7) + tip(p, 200, 316, 122)
        + '<g transform="rotate(12 200 190)"><rect x="76" y="126" width="244" height="124" rx="17" fill="' + C.edge + '"/><rect x="76" y="118" width="244" height="122" rx="17" fill="' + C.case + '"/><path d="M93 119.5h210" stroke="' + C.top + '" stroke-width="3" stroke-linecap="round"/><rect x="66" y="160" width="14" height="40" rx="4" fill="' + C.edge + '"/><rect x="316" y="168" width="18" height="24" rx="4" fill="' + C.edge + '"/>' + label(100, 137, 164, p) + led(293, 180) + '</g>';
    },
    wall: function (p) {
      return cord('M200 292C200 356 120 366 112 316S180 262 268 330', 7) + tip(p, 264, 326, 38)
        + '<rect x="154" y="44" width="16" height="60" rx="7" fill="' + C.metal + '"/><rect x="230" y="44" width="16" height="60" rx="7" fill="' + C.metal + '"/><path d="M166 46v54M242 46v54" stroke="' + C.shade + '" stroke-width="4"/><path d="M132 92h136l10 24H122z" fill="' + C.top + '"/><rect x="112" y="112" width="176" height="176" rx="18" fill="' + C.edge + '"/><rect x="112" y="108" width="176" height="174" rx="18" fill="' + C.case + '"/><rect x="190" y="280" width="20" height="22" rx="4" fill="' + C.edge + '"/>' + label(125, 142, 150, p) + led(200, 252);
    },
    smps: function (p) {
      var h = '', i, j; for (i = 0; i < 13; i++) for (j = 0; j < 4; j++) h += '<circle cx="' + (150 + i * 16 + (j % 2) * 8) + '" cy="' + (112 + j * 14) + '" r="4.300"/>';
      var t = ''; for (i = 0; i < 6; i++) t += '<g transform="translate(52 ' + (128 + i * 27) + ')"><rect width="48" height="23" fill="#1b1d20"/><circle cx="26" cy="11.5" r="8" fill="' + C.metal + '"/><path d="M20 11.5h12" stroke="#555" stroke-width="2.400"/></g>';
      var w = ['#d9232e', '#111', '#0a8a45', '#111', '#d9232e', '#d9232e'].map(function (c, i) { return i === 2 ? '' : cord('M58 ' + (139.5 + i * 27) + 'C30 ' + (139 + i * 27) + ' 24 ' + (150 + i * 24) + ' -10 ' + (150 + i * 24), 6, c); }).join('');
      return w + '<path d="M96 90h268v214H96z" fill="' + C.shade + '"/><path d="M96 84h268v212H96z" fill="' + C.metal + '"/><path d="M96 84h268v8H96z" fill="#eef1f3"/><path d="M96 176h268v2H96z" fill="#aab1b8"/><g fill="#6d747c">' + h + '</g>' + t + label(128, 190, 178, p) + led(338, 276) + '<circle cx="348" cy="104" r="5" fill="#7d848c"/>';
    },
    clips: function (p) {
      var clip = function (x, y, r, c, d) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><path d="M-13 0h12l3 44 10 40-12 8-13-44z" fill="' + c + '"/><path d="M13 0H1l-3 44-6 34 8 12 13-46z" fill="' + d + '"/><path d="M-1 88l10-6 8 14-8 6zM-3 90l-8-4-6 14 8 6z" fill="' + C.metal + '"/><circle cy="44" r="6" fill="' + C.metal + '"/></g>'; };
      return cord('M126 262C110 322 70 300 72 268', 8, '#c21d27') + cord('M270 262C290 330 332 306 328 268', 8, '#111') + clip(72, 262, 12, '#e3262e', '#b31a22') + clip(328, 262, -12, '#33373c', '#111')
        + '<path d="M150 78V58q0-14 14-14h72q14 0 14 14v20" fill="none" stroke="' + C.edge + '" stroke-width="13"/><rect x="92" y="78" width="216" height="192" rx="14" fill="' + C.edge + '"/><rect x="92" y="74" width="216" height="188" rx="14" fill="' + C.case + '"/><rect x="112" y="92" width="176" height="58" rx="6" fill="#f6f7f8"/><path d="M136 142a64 64 0 0 1 128 0" fill="none" stroke="#c8cdd2" stroke-width="7"/><path d="M222 88a64 64 0 0 1 42 54" fill="none" stroke="#12a150" stroke-width="7"/><path d="M200 146l30-38" stroke="#d9232e" stroke-width="4" stroke-linecap="round"/>' + label(120, 166, 134, p) + led(278, 200);
    },
    scooty: function (p) {
      var f = '', i; for (i = 0; i < 9; i++) f += '<path d="M' + (292 + i * 6) + ' 112v124" stroke="' + (i % 2 ? C.edge : C.top) + '" stroke-width="3"/>';
      return cord('M-10 130C30 130 34 176 72 176') + cord('M348 190C396 196 392 292 330 300S250 296 226 320', 9) + '<g transform="translate(236 306) rotate(128)"><rect x="0" y="-20" width="48" height="40" rx="7" fill="' + C.case + '"/><rect x="48" y="-16" width="18" height="32" rx="4" fill="' + C.edge + '"/><path d="M66-8h12M66 8h12M66 0h9" stroke="' + C.metal + '" stroke-width="5"/></g>'
        + '<rect x="68" y="100" width="284" height="156" rx="16" fill="' + C.edge + '"/><rect x="68" y="94" width="284" height="154" rx="16" fill="' + C.case + '"/>' + f + '<path d="M86 95.5h196" stroke="' + C.top + '" stroke-width="3" stroke-linecap="round"/>' + label(90, 118, 180, p, true) + '<circle cx="98" cy="230" r="5" fill="#ff4b4b"/>' + led(120, 230);
    },
    torch: function (p) {
      return cord('M150 236C146 330 236 362 268 300', 7) + '<g transform="rotate(-24 270 210)"><path d="M232 78h84l-14 52h-56z" fill="' + C.top + '"/><rect x="228" y="62" width="92" height="20" rx="6" fill="' + C.edge + '"/><rect x="235" y="54" width="78" height="10" rx="5" fill="#ffe58a"/><rect x="248" y="128" width="52" height="196" rx="9" fill="' + C.case + '"/><path d="M256 206h36M256 218h36M256 230h36M256 242h36M256 254h36" stroke="' + C.edge + '" stroke-width="4"/><rect x="263" y="150" width="22" height="30" rx="8" fill="#e3262e"/><rect x="250" y="322" width="48" height="12" rx="5" fill="' + C.edge + '"/></g>'
        + '<rect x="104" y="62" width="13" height="46" rx="6" fill="' + C.metal + '"/><rect x="168" y="62" width="13" height="46" rx="6" fill="' + C.metal + '"/><rect x="72" y="104" width="142" height="134" rx="14" fill="' + C.edge + '"/><rect x="72" y="100" width="142" height="132" rx="14" fill="' + C.case + '"/>' + label(82, 124, 122, p) + led(143, 210);
    }
  };
  return { kinds: { brick: 'Laptop charger', wall: 'Plug adapter', smps: 'Metal power supply', clips: 'Battery charger with clips', scooty: 'Scooty charger', torch: 'Torch charger' }, svg: function (p, title) { return '<svg class="art" viewBox="0 0 400 400" role="img" aria-label="' + esc(title || p.name) + '">' + (T[p.art] || T.wall)(p) + '</svg>'; } };
})();


// Every page of the shop as HTML text. Used in the browser and by build.mjs, which writes real pages for Google.
var h = esc, rs = money;
var S = { settings: {}, categories: [], products: [], reviews: [] };
var ME = { cart: [], saved: [], mine: [], draft: {}, coupon: null, live: false, now: null }; // live = a Google Sheet is joined
var F0 = { q: '', v: '', a: '', sort: 'pick' }, f = { q: '', v: '', a: '', sort: 'pick' }, cur = { qty: 1 };
var KNOWN = {}; // products that have a page of their own on the host
var BASE = '/', ORIGIN = '';
var P = function (id) { return S.products.find(function (p) { return p.id === id; }); };
var Cat = function (id) { return S.categories.find(function (c) { return c.id === id; }); };
var u = function (r) { if (!r || r === 'home') return BASE; var m = /^([cp])-(.+)$/.exec(r); return m ? (KNOWN[r] ? BASE + m[1] + '/' + m[2] + '/' : BASE + m[1] + '/?id=' + encodeURIComponent(m[2])) : BASE + r + '/'; };
var IC = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', cart: '<path d="M3 4h3l2.5 11h9.500l2.5-8H7"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>', x: '<path d="M5 5l14 14M19 5 5 19"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  chat: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.800z"/><path d="M9 9.500c0 3 2.5 5.5 5.5 5.5"/>', heart: '<path d="M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20z"/>', pin: '<path d="M12 21s7-6.3 7-11.500a7 7 0 0 0-14 0C5 14.7 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.3"/>', phone: '<path d="M5 4h4l1.5 5-2.5 1.500a12 12 0 0 0 5.5 5.500L15 13.500l5 1.500v4a1.5 1.5 0 0 1-1.6 1.500A15.5 15.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.500v.01"/>', star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.300L12 17.1 6.4 20.200l1.2-6.300L3 9.600l6.3-.800z"/>', truck: '<path d="M2 6h12v10H2zM14 10h4l4 3v3h-8"/><circle cx="7" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>', photo: '<path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5"/>', edit: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', bin: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>'
};
var ic = function (n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; };
var BOLT = 'M13.5 1.5 4 14h6l-1.5 8.500L18.5 9.500h-6.200z';
var powerO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6 4.700a9 9 0 1 0 8.8 0M12 1.500v9" fill="none" stroke="currentColor" stroke-width="4.3"/></svg>';
var logo = function () { return '<span class="logo" role="img" aria-label="Geo Corner"><svg class="bolt" viewBox="0 0 22 24" aria-hidden="true"><path d="' + BOLT + '"/></svg><span aria-hidden="true">GE' + powerO + '</span><span aria-hidden="true">C' + powerO + 'RNER</span></span>'; };
var wa = function (t) { return 'https://wa.me/' + String(S.settings.wa || S.settings.phone || '').replace(/\D/g, '').replace(/^0(?=3)/, '92') + '?text=' + encodeURIComponent(t); };
var waLink = function (t, words, cls) { return '<a class="btn ' + (cls || '') + '" target="_blank" rel="noopener" href="' + h(wa(t)) + '">' + ic('chat') + words + '</a>'; };
var tel = function () { return 'tel:' + String(S.settings.phone || '').replace(/[^\d+]/g, ''); };
var mapUrl = function () { var s = S.settings; return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('GEO CORNER, ' + s.address) + (s.place ? '&destination_place_id=' + s.place : ''); };
var hr = function (n) { var m = Math.round(n % 1 * 60), k = Math.floor(n); return (k % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (k % 24 < 12 ? 'am' : 'pm'); };
var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var openNow = function () { // shop time is Pakistan time, wherever the visitor is
  if (!ME.now) return null; var d = new Date(ME.now + 5 * 36e5), t = (S.settings.hours || [])[d.getUTCDay()], n = d.getUTCHours() + d.getUTCMinutes() / 60;
  if (t && n >= t[0] && n < t[1]) return { on: true, day: d.getUTCDay(), text: 'Open now, until ' + hr(t[1]) };
  for (var i = t && n < t[0] ? 0 : 1; i < 8; i++) { var k = (d.getUTCDay() + i) % 7, x = (S.settings.hours || [])[k]; if (x) return { on: false, day: d.getUTCDay(), text: 'Closed now, opens ' + (i ? i === 1 ? 'tomorrow' : DAYS[k] : 'today') + ' at ' + hr(x[0]) }; }
  return null;
};
var hoursText = function () { // Monday to Saturday, 10am to 9pm
  var l = S.settings.hours || [], runs = []; [1, 2, 3, 4, 5, 6, 0].forEach(function (d) { var t = l[d]; if (!t) return; var r = runs[runs.length - 1]; if (r && r.t === t.join() && r.next === d) { r.b = d; r.next = (d + 1) % 7; } else runs.push({ a: d, b: d, next: (d + 1) % 7, t: t.join(), h: t }); });
  return runs.map(function (r) { return DAYS[r.a] + (r.a !== r.b ? ' to ' + DAYS[r.b] : '') + ', ' + hr(r.h[0]) + ' to ' + hr(r.h[1]); }).join('. ');
};
var spec = function (p) { return [p.v != null && p.v + 'V', p.a != null && p.a + 'A', p.w != null && p.w + 'W'].filter(Boolean); };
var sold = function (p) { return p.stock != null && p.stock < 1; };
var img = function (p, big) { var i = p.imgs && p.imgs[0]; return i ? '<img src="' + h(i) + '" alt="' + h(p.name) + '" width="600" height="600"' + (big ? '' : ' loading="lazy"') + ' decoding="async">' : Art.svg(p); };
var price = function (p) { var x = priceOf(p); return x[0] == null ? '<span class="price ask">Ask for price</span>' : '<span class="price">' + rs(x[0]) + '</span>' + (x[1] > x[0] ? ' <s>' + rs(x[1]) + '</s>' : ''); };
var heart = function (p) { var on = ME.saved.indexOf(p.id) > -1; return '<button class="heart" data-a="save" data-id="' + h(p.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove ' : 'Save ') + h(p.name) + '">' + ic('heart') + '</button>'; };
var stars = function (n) { var t = ''; for (var i = 1; i <= 5; i++) t += '<i class="' + (i <= Math.round(n) ? 'on' : '') + '">' + ic('star') + '</i>'; return '<span class="stars" role="img" aria-label="' + Math.round(n * 10) / 10 + ' out of 5 stars">' + t + '</span>'; };
var card = function (p, tag) {
  var x = priceOf(p), off = x[1] > x[0] ? (p.discType === 'fixed' ? rs(p.disc) + ' off' : p.disc + '% off') : ''; tag = typeof tag === 'string' ? tag : 'h3';
  return '<article class="card' + (sold(p) ? ' out' : '') + '"><a href="' + u('p-' + p.id) + '"><div class="pic">' + img(p) + (sold(p) ? '<b class="flag">Sold out</b>' : off ? '<b class="flag">' + off + '</b>' : '') + '</div><' + tag + '>' + h(p.name) + '</' + tag + '><p class="fit">' + h(p.fits || p.pin) + '</p><p>' + price(p) + '</p></a>' + heart(p) + (sold(p) ? '' : '<button class="btn line sm" data-a="quick" data-id="' + h(p.id) + '" aria-label="Add ' + h(p.name) + ' to cart">Add to cart</button>') + '</article>';
};
var matches = function (cat, v, a) { return S.products.filter(function (p) { return (!cat || p.cat === cat) && !sold(p) && fits(p, +v || 0, +a || 0); }).sort(function (x, y) { return Math.abs(x.v - v) - Math.abs(y.v - v) || (x.a || 0) - (y.a || 0); }); };
var many = function (n, w) { return n + ' ' + (n === 1 ? w : w + 's'); };

var header = function (r) {
  var n = ME.cart.reduce(function (a, i) { return a + i.qty; }, 0), o = openNow(), s = S.settings;
  return '<a class="skip" href="#main" data-a="skip">Skip to the chargers</a>' + (ME.note || '') + (s.announce ? '<p class="news">' + h(s.announce) + '</p>' : '')
    + '<header class="top"><div class="wrap"><a class="brand" href="' + u() + '">' + logo() + '</a><form class="find" data-f="find" role="search"><input id="q" name="q" type="search" placeholder="Search 19V 3.42A, router, scooty" aria-label="Search by number or device" value="' + h(f.q) + '"><button aria-label="Search">' + ic('search') + '</button></form>'
    + '<a class="tl" href="' + u('track') + '">' + ic('truck') + '<span>Track order</span></a><a class="tl" href="' + u('saved') + '">' + ic('heart') + '<span>Saved</span></a><button class="tl" data-a="cart" aria-label="Cart, ' + many(n, 'item') + '">' + ic('cart') + '<span>Cart</span><b id="cn"' + (n ? '' : ' hidden') + '>' + n + '</b></button></div>'
    + '<nav aria-label="Kinds of charger"><div class="wrap"><a href="' + u('shop') + '"' + (r === 'shop' ? ' aria-current="page"' : '') + '>All</a>' + S.categories.map(function (c) { return '<a href="' + u('c-' + c.id) + '"' + (r === 'c-' + c.id ? ' aria-current="page"' : '') + '>' + h(c.name) + '</a>'; }).join('') + '<span class="now" id="now">' + nowTag(o) + '</span></div></nav></header>';
};
var nowTag = function (o) { return o ? '<i class="led ' + (o.on ? 'g' : 'r') + '"></i>' + o.text : ''; };
var NET = [['ig', 'Instagram'], ['fb', 'Facebook'], ['tt', 'TikTok'], ['yt', 'YouTube'], ['wach', 'WhatsApp channel']];
var footer = function () {
  var s = S.settings, soc = NET.filter(function (n) { return s[n[0]]; });
  return '<footer><div class="wrap"><div>' + logo() + '<p>' + h(s.tagline) + '</p></div><div><h2>Shop</h2>' + S.categories.map(function (c) { return '<a href="' + u('c-' + c.id) + '">' + h(c.name) + '</a>'; }).join('') + '</div><div><h2>Help</h2><a href="' + u('track') + '">Track your order</a><a href="' + u('help') + '">Ordering and delivery</a><a href="' + u('saved') + '">Saved chargers</a>' + (s.policy ? '<a href="' + u('help') + '">Returns and exchange</a>' : '') + '</div><div><h2>Visit or call</h2><a href="' + h(mapUrl()) + '" target="_blank" rel="noopener">' + h(s.address) + '</a><a href="' + tel() + '">' + h(s.phone) + '</a>' + (s.email ? '<a href="mailto:' + h(s.email) + '">' + h(s.email) + '</a>' : '') + '<span>' + hoursText() + '</span>' + soc.map(function (n) { return '<a href="' + h(s[n[0]]) + '" target="_blank" rel="noopener">' + n[1] + '</a>'; }).join('') + '</div></div></footer><a class="float" target="_blank" rel="noopener" aria-label="Message us on WhatsApp" href="' + h(wa('Hello Geo Corner')) + '">' + ic('chat') + '</a>';
};

/* The finder on the front page */
var mt = { cat: 'laptop', v: '19', a: '3.42' };
var finderResult = function () {
  var c = Cat(mt.cat), v = +mt.v || 0, l = v ? matches(mt.cat, v, mt.a) : [], word = many(l.length, 'charger');
  if (!v) return { on: '', html: '<p>Enter the volts from your old charger.</p>' };
  if (!l.length) return { on: 'r', html: '<p>We have not listed that size yet. Send us a photo of the label and we will check the shop.</p>' + waLink('Hello Geo Corner, I need a charger: ' + (c ? c.name + ', ' : '') + mt.v + 'V ' + (mt.a ? mt.a + 'A' : '') + '. I am sending a photo of the label.', 'Send a photo', 'sm') };
  return { on: 'g', html: '<p><b>' + word + '</b> ' + (l.length === 1 ? 'fits' : 'fit') + ' these numbers. Now compare the pin.</p><ul>' + l.slice(0, 3).map(function (p) { return '<li><a href="' + u('p-' + p.id) + '">' + img(p) + '<span>' + h(p.name) + '<small>' + h(p.pin) + '</small></span></a></li>'; }).join('') + '</ul>' + '<button class="btn sm">Show ' + (l.length > 1 ? 'all ' + l.length : 'it') + ' with details</button>' };
};
var finder = function () {
  var r = finderResult();
  return '<form class="adp" data-f="match" novalidate><svg class="cord in" viewBox="0 0 1100 130" aria-hidden="true"><path d="M-10 100C260 120 420 116 620 104S900 40 1110 72"/></svg><svg class="cord dc" viewBox="0 0 300 300" aria-hidden="true"><path d="M-10 40C160 40 250 90 180 170S-10 190 60 262"/><g transform="translate(56 256) rotate(48)"><rect y="-13" width="50" height="26" rx="6"/><rect class="tip" x="50" y="-8" width="34" height="16" rx="2"/></g></svg><i class="led ' + r.on + '" id="mled"></i><div class="lbl"><label class="for">Charger for<select name="cat" id="m-cat">' + S.categories.map(function (c) { return '<option value="' + h(c.id) + '"' + (c.id === mt.cat ? ' selected' : '') + '>' + h(({ laptop: 'a laptop', internet: 'a router or internet device', lights: 'LED lights', battery: 'a battery', scooty: 'an electric scooty', torch: 'a torch' })[c.id] || c.name) + '</option>'; }).join('') + '</select></label>'
    + '<div class="out"><span>OUTPUT</span><label><input id="m-v" name="v" inputmode="decimal" autocomplete="off" maxlength="5" value="' + h(mt.v) + '" aria-label="Volts"><b>V</b></label><svg viewBox="0 0 30 20" aria-hidden="true"><path d="M0 5h30M0 14h7M11.5 14h7M23 14h7"/></svg><label><input id="m-a" name="a" inputmode="decimal" autocomplete="off" maxlength="5" value="' + h(mt.a) + '" aria-label="Amps"><b>A</b></label></div><div class="res" id="mres" aria-live="polite">' + r.html + '</div></div></form>';
};

var checks = function () {
  return '<section class="checks"><div class="wrap"><div class="big"><svg viewBox="0 0 520 250" role="img" aria-label="A charger label with the output volts, amps and pin sign marked"><rect x="2" y="2" width="516" height="246" rx="10" fill="#fff"/><g font-family="Archivo,Arial" fill="#111"><text x="28" y="44" font-size="17" font-weight="500">INPUT 100-240V~ 50/60Hz 1.5A</text><text x="28" y="80" font-size="17" font-weight="600">OUTPUT</text><text x="26" y="150" font-size="76" font-weight="800" style="font-stretch:75%">19V</text><text x="236" y="150" font-size="76" font-weight="800" style="font-stretch:75%">3.42A</text></g><path d="M166 118h46M166 134h11M183.5 134h11M201 134h11" stroke="#111" stroke-width="5"/><g fill="none" stroke="#111" stroke-width="4"><circle cx="106" cy="208" r="16"/><path d="M58 208h32M122 208h32"/><circle cx="44" cy="208" r="12"/><circle cx="168" cy="208" r="12"/><path d="M39 208h10M163 208h10M168 203v10"/></g><circle cx="106" cy="208" r="5" fill="#111"/><g fill="none" stroke="#d9232e" stroke-width="5"><rect x="18" y="88" width="134" height="76" rx="8"/><rect x="226" y="88" width="196" height="76" rx="8"/><rect x="22" y="186" width="168" height="44" rx="8"/></g></svg></div>'
    + '<div><h2>Three things must match</h2><dl><div><dt>Volts: the same</dt><dd>A higher number can burn the device. For laptops, half a volt more or less is fine.</dd></div><div><dt>Amps: the same or more</dt><dd>The device takes only what it needs, so extra amps are safe.</dd></div><div><dt>Pin: the same size and sign</dt><dd>Compare the tip and the small plus and minus drawing.</dd></div></dl>' + waLink('Hello Geo Corner, please check this charger label for me.', 'Send us a photo of your label') + '</div></div></section>';
};
var visit = function (tag) {
  var s = S.settings, o = openNow(); tag = tag || 'h2';
  return '<section class="visit" id="visit"><div class="map"><iframe title="Map of Geo Corner, ' + h(s.address) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=' + encodeURIComponent('GEO CORNER, Al-Khalil Center, 16 Hall Rd, Lahore') + '&amp;ll=' + s.lat + ',' + s.lng + '&amp;z=17&amp;output=embed"></iframe></div><div class="vt"><' + tag + '>Bring your old charger to the shop</' + tag + '><p class="ad">' + h(s.address) + '</p><p class="now">' + nowTag(o) + '</p><p>' + hoursText() + '</p><div class="row"><a class="btn" target="_blank" rel="noopener" href="' + h(mapUrl()) + '">' + ic('pin') + 'Get directions</a><a class="btn line" href="' + tel() + '">' + ic('phone') + h(s.phone) + '</a></div>' + (s.place ? '<p><a target="_blank" rel="noopener" href="https://search.google.com/local/writereview?placeid=' + h(s.place) + '">Review us on Google</a></p>' : '') + '</div></section>';
};
var rev = function (r) { return '<article class="rev">' + stars(r.stars) + '<p>' + h(r.text) + '</p><small>' + h(r.name) + (P(r.product) ? ', bought ' + h(P(r.product).name) : '') + '</small></article>'; };
var trackForm = function (no) { return '<form data-f="track" class="tform" novalidate><label for="t-no">Order number<input id="t-no" name="no" placeholder="GC-1001" autocapitalize="characters" autocomplete="off" value="' + h(no || '') + '"></label><label for="t-phone">Mobile number on the order<input id="t-phone" name="phone" type="tel" autocomplete="tel" placeholder="0300 1234567"></label><button class="btn">Track order</button></form>'; };

/* Orders */
var STEP = { new: 'Order received', confirmed: 'Confirmed', packed: 'Packed', shipped: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };
var stepName = function (o, s) { if (s === 'new' && !ME.live) return 'Order made'; return o.way === 'pickup' ? ({ packed: 'Ready to collect', delivered: 'Collected' })[s] || STEP[s] : STEP[s]; };
var day = function (t) { return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
var battery = function (o) { // progress as a battery that fills up
  if (o.status === 'cancelled') return '<p class="stop">' + ic('warn') + 'This order was cancelled on ' + day(o.log[o.log.length - 1][1]) + '.</p>';
  var l = FLOW[o.way || 'deliver'], at = l.indexOf(o.status);
  return '<ol class="bat s' + (at === l.length - 1 ? 'full' : at) + '" style="--n:' + l.length + '">' + l.map(function (s, i) { var t = (o.log || []).filter(function (x) { return x[0] === s; }).pop(); return '<li class="' + (i <= at ? 'on' : '') + (i === at && at < l.length - 1 ? ' at' : '') + '"' + (i === at ? ' aria-current="step"' : '') + '><i></i><b>' + stepName(o, s) + '</b><small>' + (i <= at && t ? day(t[1]) : '') + '</small></li>'; }).join('') + '</ol>';
};
var feeText = function (n) { return n == null ? 'We tell you by phone' : n ? rs(n) : 'Free'; };
var totals = function (o) {
  var r = function (a, b, c) { return '<div' + (c ? ' class="' + c + '"' : '') + '><dt>' + a + '</dt><dd>' + b + '</dd></div>'; };
  return '<dl class="tot">' + (o.sub ? r('Items', rs(o.sub + o.saved)) : '') + (o.saved ? r('Discount on items', '-' + rs(o.saved)) : '') + (o.disc ? r('Code ' + h(o.coupon), '-' + rs(o.disc)) : '') + (o.extra ? r('Special discount', '-' + rs(o.extra)) : '') + (o.way === 'pickup' ? r('Collect from the shop', 'Free') : r('Delivery', feeText(o.fee))) + (o.open ? r('Total', o.sub ? rs(o.total) + ' plus items we price by phone' : 'We confirm the price by phone', 't') : r('Total', rs(o.total) + (o.fee == null ? ' plus delivery' : ''), 't')) + (o.paid ? r('Paid', rs(o.paid)) + r('Left to pay', rs(o.due), 't') : '') + '</dl>';
};
var rowOf = function (i, x) { var p = P(i.id); return '<li><div class="pic">' + (p ? img(p) : ic('photo')) + '</div><div><b>' + h(i.name) + '</b><small>' + (i.price == null ? 'Price on request' : rs(i.price) + ' each') + (x ? '' : ', quantity ' + i.qty) + '</small>' + (x || '') + '</div><span>' + (i.price == null ? '' : rs(i.price * i.qty)) + '</span></li>'; };
var cartLines = function () { return ME.cart.map(function (i) { var p = P(i.id); if (!p) return null; var x = priceOf(p); return { id: i.id, name: p.name, qty: i.qty, price: x[0], list: x[1] }; }).filter(Boolean); };
var cartSum = function () {
  var items = cartLines(), s = S.settings, pick = ME.draft.way === 'pickup', sub = items.reduce(function (a, i) { return a + (i.price || 0) * i.qty; }, 0), disc = Math.min(ME.coupon ? ME.coupon.disc : 0, sub), un = items.some(function (i) { return i.price == null; });
  return totalUp({ items: items, way: pick ? 'pickup' : 'deliver', disc: disc, coupon: ME.coupon && ME.coupon.code, fee: pick ? 0 : !un && s.freeOver != null && sub - disc >= s.freeOver ? 0 : s.deliveryFee == null ? null : s.deliveryFee });
};
var summary = function () {
  var o = cartSum(), s = S.settings;
  return '<h2>Your order</h2><ul class="lines">' + o.items.map(function (i) { return rowOf(i); }).join('') + '</ul>' + (o.sub && (ME.live || s.hasCodes) ? '<div class="code"><label for="o-code">Discount code</label><div><input id="o-code" name="coupon" autocomplete="off" value="' + h(ME.coupon ? ME.coupon.code : '') + '"><button type="button" class="btn line" data-a="code">Apply</button></div>' + (ME.coupon ? '<p class="good">Code ' + h(ME.coupon.code) + ' is applied.</p>' : '') + '</div>' : '') + (s.freeOver != null && s.deliveryFee && o.way !== 'pickup' && !o.open && o.sub - o.disc < s.freeOver ? '<p class="good">Add ' + rs(s.freeOver - o.sub + o.disc) + ' more for free delivery.</p>' : '') + totals(o) + '<button class="btn" id="place">' + (ME.live ? 'Place order' : ic('chat') + 'Send order on WhatsApp') + '</button><p class="mut">' + (o.open ? 'You pay nothing now. We call you with the price first.' : 'We call you to confirm before we send anything.') + '</p>';
};
var orderText = function (o) { return 'Hello Geo Corner, my order ' + o.id + '\n\n' + o.items.map(function (i) { return i.qty + ' x ' + i.name + (i.price == null ? '' : ': ' + rs(i.price * i.qty)); }).join('\n') + '\n\n' + (o.open ? 'Please tell me the price.' : 'Total ' + rs(o.total) + (o.fee == null ? ' plus delivery' : '')) + '\nPayment: ' + PAYS[o.pay] + '\n\n' + o.name + '\n' + o.phone + '\n' + (o.way === 'pickup' ? 'I will collect it from the shop.' : o.address + ', ' + o.city) + (o.note ? '\nNote: ' + o.note : ''); };
var payBox = function (o) {
  var p = o.payInfo; if (!p || !p.no || o.status === 'cancelled' || o.due <= 0 && !o.open) return '';
  return '<div class="panel pay"><div><h2>Pay by ' + h(p.name) + '</h2>' + (o.open || o.fee == null ? '<p>Please wait for our call. We tell you the final amount first.</p>' : '<p>Amount: <b>' + rs(o.due) + '</b></p>') + '<dl class="tab">' + (p.title ? '<div><dt>Account name</dt><dd>' + h(p.title) + '</dd></div>' : '') + '<div><dt>Account number</dt><dd>' + h(p.no) + ' <button class="lk" data-a="copy" data-t="' + h(p.no) + '">Copy</button></dd></div></dl>' + (p.note ? '<p>' + h(p.note) + '</p>' : '') + '<p>Write ' + h(o.id) + ' in the payment note.</p>' + (o.sent ? '<p class="good">We have your screenshot.</p>' : '') + (!ME.live ? waLink('Hello Geo Corner, here is my payment screenshot for order ' + o.id + '.', 'Send screenshot on WhatsApp', 'line') : '<label class="btn line up">Send payment screenshot<input type="file" id="rc" accept="image/*" data-no="' + h(o.id) + '" data-ph="' + h(o.phone) + '"></label>') + '</div>' + (p.qr ? '<img src="' + h(p.qr) + '" alt="QR code for ' + h(p.name) + '" width="200" height="200">' : '') + '</div>';
};
var orderView = function (o) {
  var c = o.courier;
  return '<div class="panel ov"><div class="hd"><h2>' + h(o.id) + '</h2><p>' + stepName(o, o.status) + '</p></div>' + battery(o) + (c && (c.no || c.name) && o.status !== 'cancelled' ? '<p class="cour">' + ic('truck') + '<span>Sent with ' + h(c.name || 'courier') + (c.no ? ', tracking number <b>' + h(c.no) + '</b> <button class="lk" data-a="copy" data-t="' + h(c.no) + '">Copy</button>' : '') + (c.url ? ' <a target="_blank" rel="noopener" href="' + h(c.url) + '">Open courier page</a>' : '') + '</span></p>' : '') + '<ul class="lines">' + o.items.map(function (i) { return rowOf(i); }).join('') + '</ul>' + totals(o) + '<dl class="tab"><div><dt>' + (o.way === 'pickup' ? 'Collect from' : 'Deliver to') + '</dt><dd>' + h(o.way === 'pickup' ? S.settings.address : o.name + ', ' + o.address + ', ' + o.city) + '</dd></div><div><dt>Payment</dt><dd>' + h(PAYS[o.pay]) + '</dd></div></dl>' + (o.status === 'delivered' ? '<div class="row">' + o.items.filter(function (i) { return P(i.id); }).slice(0, 4).map(function (i) { return '<button class="btn line sm" data-a="review" data-no="' + h(o.id) + '" data-ph="' + h(o.phone) + '" data-id="' + h(i.id) + '">Review ' + h(i.name) + '</button>'; }).join('') + '</div>' : '') + '</div>' + payBox(o);
};
var empty = function (t, p, b) { return '<section class="wrap empty"><h1>' + t + '</h1><p>' + p + '</p>' + (b || '<a class="btn" href="' + u('shop') + '">See all chargers</a>') + '</section>'; };
var parseQ = function (q) { // "19v 3.42a hp" is a size search with a word
  var v = /(\d+(?:\.\d+)?)\s*v(?:olts?)?\b/i.exec(q), a = /(\d+(?:\.\d+)?)\s*a(?:mps?)?\b/i.exec(q), w = /(\d+)\s*w(?:atts?)?\b/i.exec(q);
  return { v: v ? +v[1] : 0, a: a ? +a[1] : 0, w: w ? +w[1] : 0, words: q.replace(/(\d+(?:\.\d+)?)\s*(v|a|w)(olts?|mps?|atts?)?\b/gi, ' ').toLowerCase().split(/[\s,]+/).filter(Boolean) };
};
var listFor = function (cat, all) {
  var q = parseQ(f.q), v = q.v || +f.v || 0, a = q.a || +f.a || 0;
  var l = S.products.filter(function (p) { var c = Cat(p.cat), text = [p.name, p.fits, p.pin, p.desc, p.sku, c && c.name, c && c.text].join(' ').toLowerCase(); return (!cat || p.cat === cat) && fits(p, v, a) && (!q.w || p.w >= q.w) && q.words.every(function (w) { return text.indexOf(w.replace(/s$/, '')) > -1; }); });
  var n = function (p, no) { var x = priceOf(p)[0]; return x == null ? no : x; }, ord = {}; S.categories.forEach(function (c, i) { ord[c.id] = i; });
  return l.sort({ low: function (x, y) { return n(x, 1e9) - n(y, 1e9); }, high: function (x, y) { return n(y, -1) - n(x, -1); }, new: function (x, y) { return y.at - x.at; }, pick: function (x, y) { return sold(x) - sold(y) || ord[x.cat] - ord[y.cat] || (x.v || 0) - (y.v || 0) || (x.a || 0) - (y.a || 0); } }[f.sort]);
};

var V = {
  home: function () {
    var s = S.settings, top = S.products.filter(function (p) { return p.featured && !sold(p); }), sale = S.products.filter(function (p) { return p.disc && p.price != null && !sold(p); });
    return '<section class="hero"><div class="wrap"><div class="ht"><h1>' + h(s.heroTitle) + '</h1><p>' + h(s.heroText) + '</p></div>' + finder() + '</div></section>'
      + '<section class="wrap kinds"><h2>What do you need to power?</h2><div>' + S.categories.map(function (c) { var p = S.products.find(function (p) { return p.cat === c.id && p.featured; }) || S.products.find(function (p) { return p.cat === c.id; }) || { art: c.art, name: c.name }; return '<a href="' + u('c-' + c.id) + '">' + (c.img ? '<img src="' + h(c.img) + '" alt="" loading="lazy" width="400" height="400">' : Art.svg(Object.assign({}, p, { art: c.art }), c.name)) + '<h3>' + h(c.name) + '</h3><p>' + h(c.text) + '</p></a>'; }).join('') + '</div></section>'
      + (sale.length ? '<section class="wrap list"><div class="hd"><h2>On sale</h2></div><div class="grid">' + sale.slice(0, 8).map(card).join('') + '</div></section>' : '')
      + (top.length ? '<section class="wrap list"><div class="hd"><h2>Common sizes</h2><a href="' + u('shop') + '">See all ' + S.products.length + '</a></div><div class="grid">' + top.slice(0, 8).map(card).join('') + '</div></section>' : '')
      + checks() + '<section class="wrap trk"><div><h2>Where is my order?</h2><p>Enter the order number we gave you.</p></div>' + trackForm() + '</section>'
      + (S.reviews.length ? '<section class="wrap revs"><h2>What customers say</h2><div>' + S.reviews.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 6).map(rev).join('') + '</div></section>' : '') + visit();
  },
  shop: function (cat) {
    var c = Cat(cat), l = listFor(cat), base = S.products.filter(function (p) { return !cat || p.cat === cat; }), volts = Array.from(new Set(base.map(function (p) { return p.v; }).filter(Boolean))).sort(function (a, b) { return a - b; });
    if (cat && !c) return V.lost();
    return '<section class="wrap list"><div class="hd"><div><h1>' + (f.q ? 'Results for ' + h(f.q) : h(c ? c.name : 'All chargers and power supplies')) + '</h1>' + (c && c.text ? '<p>' + h(c.text) + '</p>' : '') + '</div></div><div class="bar"><span role="status">' + many(l.length, 'product') + '</span><label>Volts<select data-f0="v"><option value="">Any</option>' + volts.map(function (v) { return '<option value="' + v + '"' + (String(v) === String(f.v) ? ' selected' : '') + '>' + v + 'V</option>'; }).join('') + (f.v && volts.indexOf(+f.v) < 0 ? '<option selected value="' + h(f.v) + '">' + h(f.v) + 'V</option>' : '') + '</select></label><label>Amps, at least<input data-f0="a" inputmode="decimal" maxlength="5" placeholder="Any" value="' + h(f.a) + '"></label><label>Sort<select data-f0="sort">' + [['pick', 'By size'], ['low', 'Price, low to high'], ['high', 'Price, high to low'], ['new', 'Newest']].map(function (x) { return '<option value="' + x[0] + '"' + (f.sort === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' + (f.q || f.v || f.a ? '<button class="lk" data-a="clear">Clear filters</button>' : '') + '</div>'
      + (l.length ? '<div class="grid">' + l.map(function (p) { return card(p, 'h2'); }).join('') + '</div>' : '<div class="none"><h2>No charger with those details</h2><p>The shop has more than we list here. Send us a photo of the label.</p><div class="row">' + waLink('Hello Geo Corner, do you have this charger? ' + [f.q, f.v && f.v + 'V', f.a && f.a + 'A'].filter(Boolean).join(' '), 'Ask on WhatsApp') + '<button class="btn line" data-a="clear">Clear filters</button></div></div>') + '</section>';
  },
  product: function (id) {
    var p = P(id); if (!p) return empty('This charger is not listed any more', 'It may be sold out or renamed.');
    var c = Cat(p.cat), x = priceOf(p), more = S.products.filter(function (y) { return y.cat === p.cat && y.id !== id; }).slice(0, 4), rv = S.reviews.filter(function (r) { return r.product === id; }), av = rv.length && rv.reduce(function (a, r) { return a + r.stars; }, 0) / rv.length;
    var t = [['Output', spec(p).slice(0, 2).join(' ')], ['Power', p.w && p.w + 'W'], ['Pin', p.pin], ['Fits', p.fits], ['Code', p.sku]].filter(function (r) { return r[1]; }), ims = p.imgs || [];
    if (p.art === 'scooty') t[0] = ['Battery', p.v + 'V' + (p.a ? ', ' + p.a + 'A' : '')];
    return '<section class="wrap pd"><nav class="crumb" aria-label="Where you are"><a href="' + u('shop') + '">All chargers</a>' + (c ? '<a href="' + u('c-' + c.id) + '">' + h(c.name) + '</a>' : '') + '</nav><div class="two"><div class="gal"><div class="pic" id="main-pic">' + img(p, 1) + '</div>' + (ims.length > 1 ? '<div class="thumbs">' + ims.map(function (i, n) { return '<button data-a="thumb" data-i="' + n + '" aria-label="Photo ' + (n + 1) + '"><img src="' + h(i) + '" alt=""></button>'; }).join('') + '</div>' : ims.length ? '' : '<p class="mut">Drawing. The real one may look different.</p>') + '</div>'
      + '<div class="buy"><div class="nm"><h1>' + h(p.name) + '</h1>' + heart(p) + '</div>' + (av ? '<p class="rate">' + stars(av) + many(rv.length, 'review') + '</p>' : '') + '<p class="big">' + price(p) + '</p>' + (x[0] == null ? '<p class="mut">Order it and we call you with the price. You decide then.</p>' : '')
      + '<dl class="tab">' + t.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + h(r[1]) + '</dd></div>'; }).join('') + '</dl>' + (p.desc ? '<p class="desc">' + h(p.desc) + '</p>' : '')
      + (sold(p) ? '<p class="low">Sold out right now. Ask us when it is back.</p>' : (p.stock != null && p.stock <= 5 ? '<p class="low">Only ' + p.stock + ' left</p>' : '') + '<div class="act"><div class="qty"><button data-a="q" data-by="-1" aria-label="One less">' + ic('minus') + '</button><output id="qty">' + cur.qty + '</output><button data-a="q" data-by="1" aria-label="One more">' + ic('plus') + '</button></div><button class="btn" data-a="add">Add to cart</button><button class="btn line" data-a="now">Buy now</button></div>')
      + waLink('Hello Geo Corner, I want to ask about ' + p.name + (p.pin ? ' (' + p.pin + ')' : '') + '. ' + ORIGIN + u('p-' + p.id), 'Ask on WhatsApp', 'line') + '<p class="mut">Not sure it fits? Send a photo of your old label before you order.</p><p><button class="lk" data-a="share">Copy link to this charger</button></p></div></div>'
      + (rv.length ? '<div class="revs"><h2>Reviews</h2><div>' + rv.map(rev).join('') + '</div></div>' : '') + (more.length ? '<h2 class="mh">Other sizes</h2><div class="grid">' + more.map(card).join('') + '</div>' : '') + '</section>';
  },
  checkout: function () {
    var l = cartLines(), s = S.settings, d = ME.draft, pick = d.way === 'pickup'; if (!l.length) return empty('Your cart is empty', 'Add a charger and come back here to order it.');
    var towns = 'Lahore,Karachi,Islamabad,Rawalpindi,Faisalabad,Multan,Gujranwala,Sialkot,Peshawar,Quetta,Hyderabad,Bahawalpur,Sargodha,Gujrat,Sahiwal,Sheikhupura,Jhelum,Abbottabad,Rahim Yar Khan,Sukkur'.split(',');
    var fld = function (k, n, a) { return '<label for="o-' + k + '">' + n + '<input id="o-' + k + '" name="' + k + '" value="' + h(d[k]) + '" ' + a + '></label>'; };
    var pays = (s.pays || []).filter(function (p) { return p.on !== false && p.id !== (pick ? 'cod' : 'shop'); }), now = pays.some(function (p) { return p.id === d.pay; }) ? d.pay : (pays[0] || {}).id;
    return '<section class="wrap co"><h1>Checkout</h1><form data-f="order" class="two" novalidate><div class="form"><fieldset><legend>How do you want to get it?</legend><div class="pick">' + [['deliver', 'Deliver to me', 'To your address by courier'], ['pickup', 'Collect from the shop', s.address]].map(function (w) { return '<label><input type="radio" name="way" value="' + w[0] + '"' + ((w[0] === 'pickup') === pick ? ' checked' : '') + '><span><b>' + w[1] + '</b>' + h(w[2]) + '</span></label>'; }).join('') + '</div></fieldset>'
      + '<fieldset><legend>Your details</legend>' + fld('name', 'Full name', 'autocomplete="name" maxlength="80"') + fld('phone', 'Mobile number', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="0300 1234567"') + (pick ? '' : fld('city', 'City', 'autocomplete="address-level2" list="towns" maxlength="60"') + '<datalist id="towns">' + towns.map(function (t) { return '<option value="' + t + '">'; }).join('') + '</datalist><label for="o-address">Full address<textarea id="o-address" name="address" rows="3" autocomplete="street-address" maxlength="300">' + h(d.address) + '</textarea></label>') + '<label for="o-note">Note for us, if any<textarea id="o-note" name="note" rows="2" maxlength="500" placeholder="Such as your laptop model">' + h(d.note) + '</textarea></label></fieldset>'
      + '<fieldset><legend>How will you pay?</legend><div class="pick">' + pays.map(function (p) { return '<label><input type="radio" name="pay" value="' + p.id + '"' + (p.id === now ? ' checked' : '') + '><span><b>' + PAYS[p.id] + '</b>' + (p.id === 'cod' ? 'Pay when it arrives.' : p.id === 'shop' ? 'Pay when you collect it.' : 'We show the account after you order.') + '</span></label>'; }).join('') + '</div></fieldset></div><aside class="panel sum" id="sum">' + summary() + '</aside></form></section>';
  },
  done: function () {
    var o = cur.order; if (!o) return V.track();
    return '<section class="wrap done"><h1>' + (ME.live ? 'We have your order' : 'One last step: send it on WhatsApp') + '</h1><p>' + (ME.live ? 'We will call ' + h(o.phone) + ' to confirm it.' : 'WhatsApp should be open with your order written in it. Press send there. If it did not open, use this button.') + '</p>' + waLink(orderText(o), ME.live ? 'Send a copy on WhatsApp' : 'Send order on WhatsApp', ME.live ? 'line' : '') + '<p>Your order number is <b>' + h(o.id) + '</b>. Keep it to <a href="' + u('track') + '">track your order</a>.</p>' + orderView(o) + '</section>';
  },
  track: function (no) {
    return '<section class="wrap co tr"><h1>Track your order</h1>' + trackForm(no) + '<div id="found" aria-live="polite"></div>' + (ME.mine.length ? '<div class="mine"><h2>Orders from this device</h2>' + ME.mine.map(function (m) { return '<button class="btn line sm" data-a="mine" data-no="' + h(m[0]) + '" data-ph="' + h(m[1]) + '">' + h(m[0]) + '</button>'; }).join('') + '</div>' : '') + '<p class="mut">Lost your order number? ' + '<a target="_blank" rel="noopener" href="' + h(wa('Hello Geo Corner, I lost my order number. My mobile number is ')) + '">Ask us on WhatsApp</a> or call <a href="' + tel() + '">' + h(S.settings.phone) + '</a>.</p></section>';
  },
  saved: function () { var l = ME.saved.map(P).filter(Boolean); return l.length ? '<section class="wrap list"><div class="hd"><h1>Saved chargers</h1></div><div class="grid">' + l.map(function (p) { return card(p, 'h2'); }).join('') + '</div></section>' : empty('Nothing saved yet', 'Tap the heart on a charger to keep it here.'); },
  help: function () {
    var s = S.settings, fee = s.deliveryFee == null ? 'We tell you the delivery charge by phone before we send anything.' : 'Delivery is ' + (s.deliveryFee ? rs(s.deliveryFee) : 'free') + '.' + (s.freeOver != null ? ' Orders of ' + rs(s.freeOver) + ' or more go free.' : ''), pays = (s.pays || []).filter(function (p) { return p.on !== false; }).map(function (p) { return PAYS[p.id].replace(/^(Cash|Pay|Bank)/, function (m) { return m.toLowerCase(); }); }).join(', ').replace(/, ([^,]*)$/, ' or $1');
    var q = [['How do I order?', 'Add a charger to your cart and fill in your details. ' + (ME.live ? 'We call you to confirm.' : 'Your order opens in WhatsApp; press send and we call you to confirm.')], ['Why do some chargers have no price?', 'We are still adding prices here. Order or ask, and we tell you the price before you pay.'], ['What does delivery cost?', fee], ['How can I pay?', 'You can choose ' + pays + '.'], ['How do I follow my order?', 'Open Track order and enter your order number and mobile number.']]; if (s.policy) q.push(['Returns and exchange', s.policy]);
    return '<section class="wrap hp"><h1>Ordering and delivery</h1>' + (s.about ? '<p class="desc">' + h(s.about) + '</p>' : '') + '<div class="two"><div class="faq">' + q.map(function (x, i) { return '<details' + (i ? '' : ' open') + '><summary>' + x[0] + '</summary><p>' + h(x[1]) + '</p></details>'; }).join('') + '</div><div class="panel"><h2>Send us a message</h2>' + (ME.live ? '<form data-f="message" class="form" novalidate><label for="g-name">Your name<input id="g-name" name="name" autocomplete="name" maxlength="80"></label><label for="g-phone">Mobile number<input id="g-phone" name="phone" type="tel" autocomplete="tel" placeholder="0300 1234567"></label><label for="g-text">Message<textarea id="g-text" name="text" rows="4" maxlength="1000"></textarea></label><button class="btn">Send message</button></form>' : '<p>For prices, large quantities or a photo of your label.</p><div class="row">' + waLink('Hello Geo Corner', 'Message on WhatsApp') + '<a class="btn line" href="' + tel() + '">' + ic('phone') + 'Call</a></div>') + '</div></div></section>' + visit();
  },
  lost: function () { return empty('We could not find that page', 'The link may be old. All the chargers are still here.'); }
};
var viewOf = function (r, no) { return r.slice(0, 2) === 'p-' ? V.product(r.slice(2)) : r.slice(0, 2) === 'c-' ? V.shop(r.slice(2)) : r === 'shop' ? V.shop() : V[r] ? V[r](no) : V.lost(); };
var titleOf = function (r) { var p = r.slice(0, 2) === 'p-' && P(r.slice(2)), c = r.slice(0, 2) === 'c-' && Cat(r.slice(2)); return p ? p.name + ' | Geo Corner, Lahore' : c ? c.name + ' in Lahore | Geo Corner' : ({ shop: 'All chargers and power supplies | Geo Corner', track: 'Track your order | Geo Corner', help: 'Ordering, delivery and contact | Geo Corner', checkout: 'Checkout | Geo Corner', saved: 'Saved chargers | Geo Corner', done: 'Your order | Geo Corner', lost: 'Page not found | Geo Corner' })[r] || 'Geo Corner | Chargers and power supplies, Hall Road, Lahore'; };

// Where the shop keeps its orders. With CONF.api set, everything goes to the owner's Google Sheet.
// Without it the same rules run on this device, and the order reaches the owner on WhatsApp.
const CONF = window.CONF || {}, LIVE = !!CONF.api, SEED = window.DATA;
const box = { get(k, d) { try { return JSON.parse(localStorage.getItem('geo.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('geo.' + k) : localStorage.setItem('geo.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const copy = x => x == null ? null : JSON.parse(JSON.stringify(x));
// Records are kept over the starting list, so a new version of the site still brings its own changes.
const deviceDb = {
  seed(k) { return k === 'settings' ? { main: SEED.settings } : Object.fromEntries((SEED[k] || []).map(({ id, ...x }) => [id, x])); },
  own(k) { return box.get('db.' + k, {}); },
  all(k) { const x = { ...this.seed(k), ...this.own(k) }; for (const i in x) if (x[i] === null) delete x[i]; return x; },
  get(k, id) { return Object.hasOwn(this.all(k), id) ? { ...copy(this.all(k)[id]), id } : null; },
  list(k) { return Object.entries(this.all(k)).map(([id, x]) => ({ ...copy(x), id })); },
  set(k, id, x) { const { id: _, ...y } = copy(x); if (!box.set('db.' + k, { ...this.own(k), [id]: y })) throw Bad('This device has no space left. Please remove some photos.'); },
  del(k, id) { const o = this.own(k); if (Object.hasOwn(this.seed(k), id)) o[id] = null; else delete o[id]; box.set('db.' + k, o); }
};
const local = makeCore(deviceDb, {
  now: () => Date.now(), auth: () => true, save: d => d, notify() {}, limit() {},
  orderId() { const d = new Date(), c = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', r = crypto.getRandomValues(new Uint8Array(4)); return 'GC-' + String(d.getDate()).padStart(2, '0') + String(d.getMonth() + 1).padStart(2, '0') + [...r].map(x => c[x % c.length]).join(''); },
  state: () => ({ device: true, signedIn: true })
});
async function api(op, d = {}) {
  if (!LIVE) return local({ ...d, op });
  let r;
  try {
    const x = await fetch(CONF.api, { method: 'POST', body: JSON.stringify({ ...d, op, token: box.get('token') }) }); // plain text body: Google answers this without a preflight
    r = await x.json();
  } catch { throw Bad('We could not reach the shop. Please check your internet and try again.'); }
  if (r.error) throw Bad(r.error, r.field, r.code);
  return r.ok;
}
// Pictures are made small before they are kept or sent.
async function shrink(file, max = 1000, type = 'image/webp') {
  if (!/^image\//.test(file.type)) throw Bad('Please choose a picture.');
  const im = await createImageBitmap(file).catch(() => { throw Bad('This picture could not be opened. Please choose a JPG or PNG.'); });
  const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
  let u = c.toDataURL(type, .82); if (!u.startsWith('data:' + type)) u = c.toDataURL('image/jpeg', .85); return u;
}

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
Object.assign(ME, { cart: box.get('cart', []), saved: box.get('saved', []), mine: box.get('mine', []), draft: box.get('draft', {}), live: LIVE, now: Date.now() });
BASE = window.ROOT || '/'; ORIGIN = location.origin;
for (const c of SEED.categories) KNOWN['c-' + c.id] = 1; for (const p of SEED.products) KNOWN['p-' + p.id] = 1;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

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
  track: { no: noRule, phone: phoneRule }, message: { phone: phoneRule, text: v => v.trim().length < 3 ? 'Please write your message.' : '' }, review: { text: v => v.trim().length < 3 ? 'Please write a few words.' : '' }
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
  document.body.className = ''; $('#app').innerHTML = header(r) + `<main id="main" tabindex="-1">${viewOf(r, no)}</main>` + footer();
  document.title = titleOf(r);
  if (last !== r) { shut(); if (last !== undefined) { scrollTo(0, moved ? 0 : spots[r] || 0); if (moved) $('#main').focus({ preventScroll: true }); } moved = false; }
  last = r;
}
// Redraw without losing the reader's place
const keep = () => { const y = scrollY, n = $('nav .wrap')?.scrollLeft, a = document.activeElement?.id, el = () => a && document.getElementById(a), at = el()?.selectionStart; draw(); scrollTo(0, y); if ($('nav .wrap')) $('nav .wrap').scrollLeft = n; const x = el(); if (x) { x.focus({ preventScroll: true }); try { x.setSelectionRange(at, at); } catch {} } };
function openAdmin() { if (window.Admin) return Admin.open(); const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = BASE + 'static/admin.css?' + window.V_; const s = document.createElement('script'); s.src = BASE + 'static/admin.js?' + window.V_; s.onload = () => Admin.open(); s.onerror = () => toast('The admin did not load. Please refresh the page.', true); document.head.append(c, s); }

/* ---------- cart ---------- */
const cartSave = () => { box.set('cart', ME.cart); ME.coupon = null; const n = ME.cart.reduce((a, i) => a + i.qty, 0), b = $('#cn'); if (b) { b.textContent = n; b.hidden = !n; b.parentElement.setAttribute('aria-label', 'Cart, ' + many(n, 'item')); } };
function add(id, qty) {
  const p = P(id), e = ME.cart.find(x => x.id === id), had = e?.qty || 0;
  if (p.stock != null && had + qty > p.stock) return toast(had ? `You already have ${had} in your cart, and we have ${p.stock} in stock.` : `We have only ${p.stock} of these in stock.`, true), false;
  if (had + qty > 500) return toast('For more than 500 pieces, please message us on WhatsApp.', true), false;
  e ? e.qty += qty : ME.cart.push({ id, qty }); cartSave(); count('AddToCart', { content_ids: [id], content_type: 'product', value: (priceOf(p)[0] || 0) * qty }); return true;
}
let back;
function openLayer(html, cls = '') { back = document.activeElement; $('#layer').innerHTML = `<div class="shade" data-a="shut"></div><div class="sheet ${cls}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; document.body.classList.add('lock'); $('.sheet').focus(); }
function shut() { if (!$('#layer').innerHTML) return; $('#layer').innerHTML = ''; document.body.classList.remove('lock'); back?.isConnected && back.focus(); }
const sheetTop = t => `<div class="sh"><h2>${t}</h2><button class="ib" data-a="shut" aria-label="Close">${ic('x')}</button></div>`;
function drawCart() {
  const l = cartLines(), t = totalUp({ items: l });
  const body = sheetTop('Your cart') + (l.length ? `<ul class="lines">${l.map((i, n) => rowOf(i, `<div class="qty"><button data-a="cq" data-i="${n}" data-by="-1" aria-label="One less ${h(i.name)}">${ic('minus')}</button><output>${i.qty}</output><button data-a="cq" data-i="${n}" data-by="1" aria-label="One more ${h(i.name)}">${ic('plus')}</button><button class="lk" data-a="cq" data-i="${n}" data-by="0">Remove</button></div>`)).join('')}</ul><div class="sf"><p><span>Total</span><b>${t.open ? (t.sub ? rs(t.sub) + ' plus items we price by phone' : 'We confirm the price by phone') : rs(t.sub)}</b></p><a class="btn" href="${u('checkout')}">Checkout</a></div>` : `<div class="none"><p>Nothing here yet.</p><a class="btn" href="${u('shop')}">See all chargers</a></div>`);
  const s = $('.sheet.cart'); s ? s.innerHTML = body : openLayer(body, 'cart');
}

const A = {
  shut, cart: drawCart, skip() { $('#main').focus(); },
  quick(b) { if (add(b.dataset.id, 1)) drawCart(); }, add() { if (add(cur.id, cur.qty)) drawCart(); }, now() { if (ME.cart.some(x => x.id === cur.id) || add(cur.id, cur.qty)) go('checkout'); },
  q(b) { const p = P(cur.id), n = cur.qty + +b.dataset.by; if (n < 1) return; if (p.stock != null && n > p.stock) return toast(`We have only ${p.stock} of these in stock.`, true); cur.qty = Math.min(500, n); $('#qty').textContent = cur.qty; },
  cq(b) {
    const i = ME.cart[b.dataset.i], by = +b.dataset.by, redo = () => { cartSave(); if ($('.sheet.cart')) drawCart(); if (route() === 'checkout') keep(); };
    if (by > 0) { add(i.id, 1); return redo(); }
    if (by < 0 && i.qty > 1) { i.qty--; return redo(); }
    const at = +b.dataset.i; ME.cart.splice(at, 1); redo(); toast(`${P(i.id).name} is removed.`, false, ['Undo', () => { ME.cart.splice(at, 0, i); redo(); }]);
  },
  save(b) { const id = b.dataset.id, on = !ME.saved.includes(id); ME.saved = on ? [id, ...ME.saved] : ME.saved.filter(x => x !== id); box.set('saved', ME.saved); if (route() === 'saved') return keep(); $$(`.heart[data-id="${CSS.escape(id)}"]`).forEach(x => { x.setAttribute('aria-pressed', on); x.setAttribute('aria-label', (on ? 'Remove ' : 'Save ') + P(id).name); }); },
  clear() { f = { ...F0 }; route() === 'shop' || route().startsWith('c-') ? keep() : go('shop'); },
  thumb(b) { $('#main-pic').innerHTML = `<img src="${h(P(cur.id).imgs[b.dataset.i])}" alt="${h(P(cur.id).name)}">`; },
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
const F = {
  find(d, fm) { f = { ...F0, q: d.q.trim() }; if (!f.q) return $('input', fm).focus(); go('shop'); },
  match(d) { const v = +d.v; if (!v) return $('#m-v').focus(); f = { ...F0, v: String(v), a: +d.a ? String(+d.a) : '' }; go('c-' + d.cat); },
  async order(d) {
    const b = $('#place'), was = b.innerHTML; b.disabled = true; b.textContent = LIVE ? 'Placing your order' : 'Opening WhatsApp';
    const key = box.get('key') || Math.random().toString(36).slice(2) + Date.now().toString(36); box.set('key', key);
    try {
      const o = cur.order = await api('order', { ...d, coupon: ME.coupon?.code, items: ME.cart, key });
      if (!LIVE) { const a = document.createElement('a'); a.href = wa(orderText(o)); a.target = '_blank'; a.rel = 'noopener'; a.click(); }
      ME.cart = []; cartSave(); box.set('key', null); ME.draft = { ...d, note: '' }; box.set('draft', ME.draft); remember(o);
      count('Purchase', { value: o.total, transaction_id: o.id, content_ids: o.items.map(i => i.id), content_type: 'product' }); go('done'); load();
    } catch (e) { b.disabled = false; b.innerHTML = was; oops(e); }
  },
  track(d, fm) { if (route() !== 'track') { go('track'); $('#t-no').value = d.no; $('#t-phone').value = d.phone; fm = $('[data-f=track]'); } return lookup(d.no, d.phone, $('.btn', fm)); },
  async message(d, fm) { const b = $('.btn', fm); b.disabled = true; try { await api('message', d); fm.reset(); toast('We have your message and will reply soon.'); } catch (e) { oops(e); } b.disabled = false; },
  async review(d, fm) { if (!d.stars) return toast('Please choose 1 to 5 stars.', true); const b = $('.btn', fm); b.disabled = true; try { await api('review', { ...d, no: fm.dataset.no, phone: fm.dataset.ph, product: fm.dataset.id }); shut(); toast('Thank you. Your review shows here once we have read it.'); } catch (e) { b.disabled = false; oops(e); } }
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) { const fn = A[b.dataset.a] || window.Admin?.act[b.dataset.a]; if (fn) { e.preventDefault(); Promise.resolve().then(() => fn(b)).catch(oops); } return; }
  const a = e.target.closest('a[href]'); if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  const x = new URL(a.href); if (x.origin !== location.origin || !x.pathname.startsWith(BASE) || /\.\w+$/.test(x.pathname)) return;
  e.preventDefault(); f = { ...F0 }; spots[last] = scrollY; moved = true; history.pushState(null, '', x.pathname + x.search); draw();
});
document.addEventListener('submit', e => { e.preventDefault(); const fm = e.target; if (!check(fm)) return; const fn = F[fm.dataset.f] || window.Admin?.forms[fm.dataset.f]; if (fn) Promise.resolve().then(() => fn(Object.fromEntries(new FormData(fm)), fm)).catch(oops); });
document.addEventListener('input', e => {
  const fm = e.target.form;
  if (fm?.dataset.f === 'match') { const n = e.target.name; if (n !== 'cat') e.target.value = e.target.value.replace(',', '.').replace(/[^\d.]/g, ''); mt[n] = e.target.value;
    if (n === 'cat') { const p = S.products.find(p => p.cat === mt.cat && p.featured) || S.products.find(p => p.cat === mt.cat); mt.v = p?.v ?? ''; mt.a = p?.a ?? ''; $('#m-v').value = mt.v; $('#m-a').value = mt.a; }
    const r = finderResult(); $('#mled').className = 'led ' + r.on; $('#mres').innerHTML = r.html; }
  if (fm?.dataset.f === 'order' && e.target.name !== 'coupon') { ME.draft = { ...ME.draft, ...Object.fromEntries(new FormData(fm)) }; box.set('draft', ME.draft); }
});
document.addEventListener('change', async e => {
  const t = e.target;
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
if (!LIVE && ['settings', 'categories', 'products', 'coupons'].some(k => Object.keys(deviceDb.own(k)).length)) ME.note = `<p class="note">You changed the shop on this device. Customers do not see it yet. <a href="${u('admin')}">Open admin</a></p>`;
ME.cart = ME.cart.filter(i => P(i.id) && i.qty > 0); draw(); pixels(); if (LIVE) load().catch(() => {});
