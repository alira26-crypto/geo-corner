// Geo Corner, code for Google Apps Script. Built from src/core.js and src/sheet.gs: change those, then run node build.mjs.
// Shop rules, written once. They run in two homes: in the browser while no Google Sheet is joined,
// and inside Google Apps Script (backend/Code.gs is built from this file). Everything here is synchronous.
var PAYS = { cod: 'Cash on delivery', shop: 'Pay at the shop', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', raast: 'Raast', bank: 'Bank transfer' };
var FLOW = { deliver: ['new', 'confirmed', 'packed', 'shipped', 'delivered'], pickup: ['new', 'confirmed', 'packed', 'delivered'] };
var KINDS = ['categories', 'products', 'coupons', 'reviews', 'messages', 'orders', 'slides', 'ends', 'faults', 'faqs', 'rails'];
// The parts of the front page the owner can switch, rename and move. The match finder always comes first.
// Sections the owner adds are kept as rails and stand in the same list as r-<id>.
var SECTIONS = ['strip', 'kinds', 'spot', 'sale', 'pick', 'ends', 'checks', 'calc', 'faults', 'ask', 'reviews', 'seen', 'visit'];

function Bad(m, field, code) { var e = new Error(m); e.user = true; e.field = field; e.code = code; return e; }
function money(n) { return 'Rs ' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, ','); }
// Where the rider goes: the pin of the customer, or a Google Maps search of the written address.
function mapLink(o) { return o.way === 'pickup' ? '' : 'https://www.google.com/maps/search/?api=1&query=' + (o.loc ? o.loc.lat + ',' + o.loc.lng : encodeURIComponent(o.address + ', ' + o.city + ', Pakistan')); }
function mapWords(o) { return !o.loc ? 'Map search of the address, no pin' : o.loc.how === 'rough' ? 'Rough location, please confirm' : 'Exact location'; }
function cleanLoc(l) {
  if (!l || l.lat == null || l.lng == null) return null; var a = Number(l.lat), b = Number(l.lng); if (!(Math.abs(a) <= 90 && Math.abs(b) <= 180) || (!a && !b)) return null;
  return { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(b * 1e6) / 1e6, how: l.how === 'gps' || l.how === 'pin' ? l.how : 'rough' };
}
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
// Retail or bulk: the lowest price this many pieces earn. bulk is [{min, price}], fewest pieces first.
var MAXQ = 20000;
function tierFor(p, qty) { return (p.bulk || []).filter(function (t) { return qty >= t.min; }).pop() || null; }
function priceFor(p, qty) { var x = priceOf(p), t = tierFor(p, qty); return t && (x[0] == null || t.price < x[0]) ? [t.price, Math.max(x[1] || 0, t.price), true] : [x[0], x[1], false]; }
// What a person in the admin may do. The owner may do everything, and only the owner sees Users.
var CAN = { orders: 'Orders and payments', products: 'Products, prices and categories', front: 'Front page', codes: 'Discount codes', talk: 'Reviews and messages', settings: 'Settings and payment accounts' };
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
  var has = function (o, k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); };
  var S = function (v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max || 200); };
  var N = function (v, what, field, max) {
    if (v === '' || v == null) return null;
    var n = Number(v); if (!isFinite(n) || n < 0 || n > (max || 1e8)) throw Bad('Please check the ' + what + '.', field);
    return n;
  };
  var W = function (v, what, field, max) { var n = N(v, what, field, max); if (n != null && n !== Math.floor(n)) throw Bad('The ' + what + ' must be a whole number.', field); return n; };
  var pic = function (u) { u = String(u || ''); return /^https:\/\/[^\s"'<>]+$/.test(u) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u) || /^(static|photos)\/[\w./-]+$/.test(u) ? u : ''; };
  var web = function (u) { u = S(u, 300); return /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ''; };
  var settings = function () { return db.get('settings', 'main') || {}; };
  var paysOn = function () { return (settings().pays || []).filter(function (p) { return p.on && PAYS[p.id]; }); };
  var orderNo = function (v) { var t = S(v, 40).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GC/, ''); return 'GC-' + t; };
  var find = function (d) {
    var ph = cleanPhone(d.phone), id = orderNo(d.no);
    // Both limits matter: many numbers for one phone, and many phones for one number.
    env.limit('track' + id, 12, 10); env.limit('phone' + ph, 15, 10);
    var o = db.get('orders', id);
    if (!o || o.phone !== ph) throw Bad('We could not find an order with this number and mobile number. Please check both.', 'no', 'none');
    return o;
  };
  var payInfo = function (o) { var p = paysOn().filter(function (p) { return p.id === o.pay; })[0] || {}; return { id: o.pay, name: PAYS[o.pay], title: p.title || '', no: p.no || '', note: p.note || '', qr: p.qr || '' }; };
  // What the customer may see of an order
  var open = function (o) {
    o = totalUp(o);
    var r = {}; ['id', 'name', 'phone', 'way', 'city', 'address', 'loc', 'note', 'pay', 'coupon', 'disc', 'extra', 'fee', 'status', 'at', 'log', 'courier', 'open', 'sub', 'saved', 'total', 'paid', 'due'].forEach(function (k) { r[k] = o[k]; });
    r.items = o.items.map(function (i) { return { id: i.id, name: i.name, price: i.price, list: i.list, bulk: !!i.bulk, qty: i.qty }; });
    r.sent = (o.receipts || []).length; r.payInfo = payInfo(o);
    return r;
  };
  var linesOf = function (items) {
    if (!Array.isArray(items) || !items.length) throw Bad('Your cart is empty.');
    if (items.length > 40) throw Bad('Please send large orders to us on WhatsApp.');
    return items.map(function (i) {
      var p = db.get('products', S(i.id, 80)), q = Math.floor(Number(i.qty));
      if (!p || p.hidden) throw Bad('One item in your cart is no longer sold. Please remove it to continue.');
      if (!(q >= 1 && q <= MAXQ)) throw Bad('Please check the quantity of ' + p.name + '.');
      var pr = priceFor(p, q);
      return { id: S(i.id, 80), name: p.name, price: pr[0], list: pr[1], bulk: pr[2], cost: p.cost == null ? null : p.cost, qty: q };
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

  var tiers = function (l) {
    var out = [];
    (Array.isArray(l) ? l : []).slice(0, 4).forEach(function (t, i) {
      var m = W(t && t.min, 'number of pieces', 'bm-' + i, MAXQ), p = W(t && t.price, 'bulk price', 'bp-' + i); if (m == null && p == null) return;
      if (m == null) throw Bad('Please enter from how many pieces this price counts.', 'bm-' + i); if (m < 2) throw Bad('Bulk starts at 2 pieces or more.', 'bm-' + i); if (!p) throw Bad('Please enter the bulk price for one piece.', 'bp-' + i);
      out.push({ min: m, price: p, i: i });
    });
    out.sort(function (a, b) { return a.min - b.min; });
    for (var i = 1; i < out.length; i++) { if (out[i].min === out[i - 1].min) throw Bad('Two bulk prices start at the same number of pieces.', 'bm-' + out[i].i); if (out[i].price >= out[i - 1].price) throw Bad('More pieces must cost less for each one.', 'bp-' + out[i].i); }
    return out.map(function (t) { return { min: t.min, price: t.price }; });
  };
  var clean = {
    categories: function (d) { if (!S(d.name)) throw Bad('Please enter the category name.', 'name'); return { name: S(d.name, 60), art: S(d.art, 20) || 'wall', text: S(d.text, 200), img: pic(d.img), guideTitle: S(d.guideTitle, 100), guide: S(d.guide, 1000), ask: S(d.ask, 40), short: S(d.short, 20), calc: d.calc === 'led' || d.calc === 'batt' ? d.calc : '', sort: N(d.sort, 'order', 'sort') || 0, hidden: !!d.hidden }; },
    products: function (d, id) {
      if (!S(d.name)) throw Bad('Please enter the product name.', 'name');
      if (!db.get('categories', S(d.cat, 60))) throw Bad('Please choose a category.', 'cat');
      var x = { name: S(d.name, 120), cat: S(d.cat, 60), art: S(d.art, 20) || 'wall', v: N(d.v, 'volts', 'v', 1000), a: N(d.a, 'amps', 'a', 1000), w: N(d.w, 'watts', 'w', 1e5), pin: S(d.pin, 80), fits: S(d.fits, 300), desc: S(d.desc, 1500), sku: S(d.sku, 40), end: S(d.end, 60), spot: !!d.spot, rows: (Array.isArray(d.rows) ? d.rows : []).filter(Array.isArray).map(function (r) { return [S(r[0], 40), S(r[1], 200)]; }).filter(function (r) { return r[0] && r[1]; }).slice(0, 12), price: W(d.price, 'price', 'price'), bulk: tiers(d.bulk), disc: W(d.disc, 'discount', 'disc') || 0, discType: d.discType === 'fixed' ? 'fixed' : 'percent', cost: W(d.cost, 'cost', 'cost'), stock: W(d.stock, 'stock', 'stock', 1e6), featured: !!d.featured, hidden: !!d.hidden, imgs: (d.imgs || []).map(pic).filter(Boolean).slice(0, 6), at: Number(d.at) || env.now() };
      if (x.price != null && x.bulk[0] && x.bulk[0].price >= x.price) throw Bad('The bulk price must be less than the retail price of ' + money(x.price) + '.', 'bp-0');
      if (x.price === 0) throw Bad('The price must be 1 or more. Leave it empty to show "Ask for price".', 'price');
      if (x.discType === 'percent' ? x.disc > 95 : x.price != null && x.disc >= x.price) throw Bad(x.discType === 'percent' ? 'The discount can be 95 percent at most.' : 'The discount must be less than the price.', 'disc');
      if (x.sku && db.list('products').some(function (p) { return p.id !== id && (p.sku || '').toLowerCase() === x.sku.toLowerCase(); })) throw Bad('Another product already uses this code.', 'sku');
      return x;
    },
    ends: function (d) { if (!S(d.name)) throw Bad('Please enter a name people know, such as Blue tip.', 'name'); return { group: d.group === 'cable' ? 'cable' : 'pin', name: S(d.name, 60), size: S(d.size, 40), devices: S(d.devices, 120), img: pic(d.img), sort: N(d.sort, 'place', 'sort') || 0, hidden: !!d.hidden }; },
    rails: function (d) {
      if (!S(d.title)) throw Bad('Please enter the heading.', 'title');
      var show = S(d.show, 90), to = S(d.link, 90); if (!/^(fav|new|sale|all|words)$/.test(show) && !(/^c-[\w-]+$/.test(show) && db.get('categories', show.slice(2)))) throw Bad('Please choose what this section shows.', 'show');
      if (to && !/^([cp]-[\w-]+|shop|track|help)$/.test(to)) throw Bad('Please choose a page from the list.', 'link');
      return { title: S(d.title, 80), text: S(d.text, show === 'words' ? 600 : 200), show: show, link: to, label: S(d.label, 40), img: pic(d.img) };
    },
    faults: function (d) { if (!S(d.title)) throw Bad('Please enter the problem.', 'title'); if (!S(d.heading)) throw Bad('Please enter the short answer.', 'heading'); return { title: S(d.title, 80), heading: S(d.heading, 80), text: S(d.text, 600), led: ['r', 'a', 'g'].indexOf(d.led) > -1 ? d.led : 'r', sort: N(d.sort, 'place', 'sort') || 0, hidden: !!d.hidden }; },
    faqs: function (d) { if (!S(d.q)) throw Bad('Please enter the question.', 'q'); if (!S(d.a)) throw Bad('Please enter the answer.', 'a'); return { q: S(d.q, 150), a: S(d.a, 1500), sort: N(d.sort, 'place', 'sort') || 0, hidden: !!d.hidden }; },
    slides: function (d) {
      if (!S(d.title)) throw Bad('Please enter the heading.', 'title');
      var to = S(d.link, 90); if (to && !/^([cp]-[\w-]+|shop|track|help)$/.test(to)) throw Bad('Please choose a page from the list.', 'link');
      return { title: S(d.title, 80), text: S(d.text, 200), link: to, label: S(d.label, 40), ground: ['ink', 'alu'].indexOf(d.ground) > -1 ? d.ground : 'volt', img: pic(d.img), sort: N(d.sort, 'place', 'sort') || 0, hidden: !!d.hidden };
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
      ['name', 'tagline', 'address', 'announce', 'heroTitle', 'heroText', 'findText', 'endPin', 'endCable'].forEach(function (k) { if (k in d) x[k] = S(d[k], 300); });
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
      if (Array.isArray(d.sections)) { var seen = {}; x.sections = d.sections.filter(function (r) { var ok = r && (SECTIONS.indexOf(r.id) > -1 || /^r-/.test(r.id) && db.get('rails', String(r.id).slice(2))) && !seen[r.id]; if (ok) seen[r.id] = 1; return ok; }).map(function (r) { return { id: r.id, on: !!r.on, title: S(r.title, 80), text: S(r.text, 200) }; }); }
      if (Array.isArray(d.checks)) x.checks = d.checks.map(function (r) { return [S(r && r[0], 60), S(r && r[1], 300)]; }).filter(function (r) { return r[0]; }).slice(0, 6);
      if ('ledWatts' in d) { x.ledWatts = (Array.isArray(d.ledWatts) ? d.ledWatts : String(d.ledWatts).split(/[,\s]+/)).map(Number).filter(function (n) { return n > 0 && n <= 100; }).slice(0, 8); if (!x.ledWatts.length) throw Bad('Please enter at least one number, such as 9.6.', 'ledWatts'); }
      if ('ledSpare' in d) { x.ledSpare = W(d.ledSpare, 'spare', 'ledSpare', 100); if (x.ledSpare == null) x.ledSpare = 20; }
      if (Array.isArray(d.pays)) {
        x.pays = d.pays.filter(function (p) { return PAYS[p.id]; }).map(function (p) { return { id: p.id, on: !!p.on, title: S(p.title, 80), no: S(p.no, 60), note: S(p.note, 300), qr: pic(p.qr) }; });
        if (!x.pays.some(function (p) { return p.on; })) throw Bad('Please keep at least one way to pay switched on.');
        x.pays.forEach(function (p) { if (p.on && ['jazzcash', 'easypaisa', 'raast', 'bank'].indexOf(p.id) > -1 && !p.no) throw Bad('Please enter the account number for ' + PAYS[p.id] + '.', 'no-' + p.id); });
      }
      return x;
    }
  };

  var shown = function (k) { return db.list(k).filter(function (x) { return !x.hidden; }).sort(function (a, b) { return a.sort - b.sort; }); };
  var pub = {
    shop: function () {
      var s = settings(), out = {}, k; for (k in s) if (k !== 'id') out[k] = s[k];
      out.pays = paysOn().map(function (p) { return { id: p.id }; });
      var cats = db.list('categories').filter(function (c) { return !c.hidden; }).sort(function (a, b) { return a.sort - b.sort; }), on = {}; cats.forEach(function (c) { on[c.id] = 1; });
      return {
        settings: out, categories: cats, slides: shown('slides'), ends: shown('ends'), faults: shown('faults'), faqs: shown('faqs'), rails: db.list('rails'),
        products: db.list('products').filter(function (p) { return !p.hidden && on[p.cat]; }).map(function (p) { var x = {}, k; for (k in p) if (k !== 'cost') x[k] = p[k]; return x; }),
        reviews: db.list('reviews').filter(function (r) { return r.status === 'shown'; }).map(function (r) { return { product: r.product, name: r.name, stars: r.stars, text: r.text, at: r.at }; })
      };
    },
    coupon: function (d) { env.limit('coupon', 60, 10); return useCoupon(d.code, linesOf(d.items)); },
    order: function (d) {
      var key = S(d.key, 60);
      var name = S(d.name, 80); if (name.length < 3) throw Bad('Please enter your full name.', 'name');
      var ph = cleanPhone(d.phone), way = d.way === 'pickup' ? 'pickup' : 'deliver', city = S(d.city, 60), address = S(d.address, 300);
      // The same order sent twice gives the first one back, but only to the phone that made it.
      if (key.length >= 8) { var old = db.list('orders').filter(function (o) { return o.key === key && o.phone === ph; })[0]; if (old) return open(old); }
      if (way === 'deliver' && city.length < 3) throw Bad('Please enter your city.', 'city');
      if (way === 'deliver' && address.length < 10) throw Bad('Please enter the full address: house, street and area.', 'address');
      if (!paysOn().some(function (p) { return p.id === d.pay; }) || (way === 'pickup' && d.pay === 'cod') || (way === 'deliver' && d.pay === 'shop')) throw Bad('Please choose how you will pay.', 'pay');
      var items = linesOf(d.items), want = {}; items.forEach(function (i) { want[i.id] = (want[i.id] || 0) + i.qty; });
      Object.keys(want).forEach(function (id) { var p = db.get('products', id); if (p.stock != null && p.stock < want[id]) throw Bad(p.stock < 1 ? p.name + ' is sold out at the moment.' : 'Only ' + p.stock + ' left of ' + p.name + '. Please lower the quantity.'); });
      env.limit('buyer' + ph, 8, 30); env.limit('order', 60, 5); // counted here, so that broken requests cannot use up the places of real customers
      var c = useCoupon(d.coupon, items), s = settings(), anyOpen = items.some(function (i) { return i.price == null; }), sub = items.reduce(function (a, i) { return a + (i.price || 0) * i.qty; }, 0);
      var fee = way === 'pickup' ? 0 : !anyOpen && s.freeOver != null && sub - c.disc >= s.freeOver ? 0 : s.deliveryFee == null ? null : s.deliveryFee, at = env.now();
      var o = put({ id: env.orderId(db), key: key, name: name, phone: ph, way: way, city: way === 'pickup' ? '' : city, address: way === 'pickup' ? '' : address, loc: way === 'pickup' ? null : cleanLoc(d.loc), note: S(d.note, 500), pay: d.pay, items: items, coupon: c.code, disc: c.disc, extra: 0, fee: fee, status: 'new', at: at, log: [['new', at]], payments: [], receipts: [], courier: null });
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
      if (d.seed && !db.get('settings', 'main')) { db.set('settings', 'main', d.seed.settings); ['categories', 'products', 'slides', 'ends', 'faults', 'faqs', 'rails'].forEach(function (k) { (d.seed[k] || []).forEach(function (x) { var y = {}, i; for (i in x) if (i !== 'id') y[i] = x[i]; db.set(k, x.id, y); }); }); }
      return r;
    }, login: function (d) { return env.login(d); }
  };
  // Who may do what. Checked here, on the server side, and not only by hiding buttons.
  var may = function (me, k) { return !!me.owner || (me.can || []).indexOf(k) > -1; };
  var KEY = { products: 'products', categories: 'products', coupons: 'codes', reviews: 'talk', messages: 'talk', slides: 'front', ends: 'front', faults: 'front', faqs: 'front', rails: 'front' };
  var allowed = function (me, d) {
    if (me.owner || /^(all|password|logout)$/.test(d.op)) return true;
    if (d.op === 'save' || d.op === 'del') return d.kind === 'settings' ? may(me, 'settings') || (d.op === 'save' && may(me, 'front')) : has(KEY, d.kind) && may(me, KEY[d.kind]);
    if (/^(status|amounts|pay|unpay)$/.test(d.op)) return may(me, 'orders');
    return d.op === 'upload' && (may(me, 'products') || may(me, 'front') || may(me, 'settings'));
  };
  var bare = function (r, me) { if (r && !may(me, 'products')) (Array.isArray(r.orders) ? r.orders : r.items ? [r] : []).forEach(function (o) { o.items = o.items.map(function (i) { var x = {}, k; for (k in i) if (k !== 'cost') x[k] = i[k]; return x; }); }); return r; };
  var own = {
    all: function (d, me) {
      var r = { settings: settings(), me: { id: me.id || '', name: me.name || 'Owner', owner: !!me.owner, can: me.owner ? Object.keys(CAN) : me.can } }, no = { orders: 'orders', coupons: 'codes', reviews: 'talk', messages: 'talk' };
      KINDS.forEach(function (k) { r[k] = no[k] && !may(me, no[k]) ? [] : db.list(k); }); r.orders.forEach(totalUp); r.orders.sort(function (a, b) { return b.at - a.at; });
      if (!may(me, 'products')) r.products.forEach(function (p) { delete p.cost; }); return r;
    },
    users: function () { return env.users(); },
    saveuser: function (d) {
      var id = S(d.id, 30).toLowerCase(); if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(id)) throw Bad('Please use 3 or more small letters or numbers, without spaces.', 'id');
      if (id === 'admin' || id === 'owner') throw Bad('This user name is for the owner. Please choose another.', 'id'); if (!S(d.name)) throw Bad('Please enter the name of the person.', 'name');
      var can = Object.keys(CAN).filter(function (k) { return (d.can || []).indexOf(k) > -1; }); if (!can.length) throw Bad('Please tick at least one thing this person may do.');
      return env.saveUser({ id: id, name: S(d.name, 60), can: can, on: d.on !== false }, d.password ? String(d.password) : '', !!d.fresh);
    },
    deluser: function (d) { return env.delUser(S(d.id, 30)); },
    save: function (d, me) {
      if (!has(clean, d.kind)) throw Bad('This cannot be saved.');
      if (d.kind === 'settings' && !may(me, 'settings')) { var only = {}; ['sections', 'checks', 'ledWatts', 'ledSpare'].forEach(function (k) { if (d.data && k in d.data) only[k] = d.data[k]; }); d.data = only; }
      var id = d.kind === 'settings' ? 'main' : S(d.id, 80);
      if (!/^[\w-]{1,80}$/.test(id) || /^__/.test(id)) throw Bad('Please use letters and numbers in the name.', 'name');
      if (d.fresh && db.get(d.kind, id)) throw Bad(d.kind === 'coupons' ? 'This code already exists.' : 'Something with this name already exists. Please choose another name.', d.kind === 'coupons' ? 'code' : 'name');
      var x = clean[d.kind](d.data || {}, id), now = d.kind === 'products' && db.get('products', id);
      // An order may have come in while the form was open: keep the difference, not the old number.
      if (now && d.data.stockWas != null && x.stock != null && now.stock != null) x.stock = Math.max(0, now.stock + x.stock - Number(d.data.stockWas));
      db.set(d.kind, id, x); x.id = id; return x;
    },
    del: function (d) {
      if (['categories', 'products', 'coupons', 'reviews', 'messages', 'slides', 'ends', 'faults', 'faqs', 'rails'].indexOf(d.kind) < 0) throw Bad('This cannot be deleted.');
      if (d.kind === 'categories' && db.list('products').some(function (p) { return p.cat === d.id; })) throw Bad('Please move or delete the products in this category first.');
      if (d.kind === 'categories' && db.list('rails').some(function (r) { return r.show === 'c-' + d.id; })) throw Bad('A section on the front page shows this category. Please change or delete that section first.');
      if (d.kind === 'ends' && db.list('products').some(function (p) { return p.end === d.id; })) throw Bad('Some products use this end. Please change them first, or hide the end.');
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
      (d.prices || []).forEach(function (v, i) { if (!o.items[i]) return; var n = W(v, 'price', 'pr-' + i); if (n === 0) throw Bad('The price must be 1 or more.', 'pr-' + i); if (n !== o.items[i].price) { o.items[i].price = n; o.items[i].bulk = false; if (n != null && !(o.items[i].list >= n)) o.items[i].list = n; } });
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
    password: function (d, me) { return env.password(d, me); },
    logout: function (d) { return env.logout(d); }
  };
  return function (d) {
    if (!d || typeof d !== 'object' || typeof d.op !== 'string') throw Bad('This request is not known.');
    if (has(pub, d.op)) return pub[d.op](d);
    if (has(own, d.op)) { var me = env.auth(d.token); if (!me) throw Bad('Please sign in again.', null, 'signin'); if (!allowed(me, d)) throw Bad('Your user does not have access to this. Please ask the owner.'); return bare(own[d.op](d, me), me); }
    throw Bad('This request is not known.');
  };
}


// ---- Google Sheet home of the shop. Run start() once, then Deploy > New deployment > Web app.
// No password or key is written here: they are kept in this script's own properties.
var HEAD = { orders: ['Date', 'Name', 'Mobile', 'City', 'Items', 'Total', 'Paid', 'Status'], products: ['Name', 'Retail price', 'Stock', 'Bulk prices'], categories: ['Name'], coupons: ['Discount', 'On'], reviews: ['Name', 'Stars', 'Text', 'Status'], messages: ['Name', 'Mobile', 'Message', 'Status'], settings: ['Phone'], slides: ['Heading', 'On'], ends: ['Name', 'Size', 'Devices'], faults: ['Problem', 'Answer'], faqs: ['Question', 'Answer'], rails: ['Heading', 'Shows'] };
var COLS = {
  orders: function (o) { return [Utilities.formatDate(new Date(o.at), 'Asia/Karachi', 'yyyy-MM-dd HH:mm'), o.name, o.phone, o.way === 'pickup' ? 'Collects' : o.city, o.items.map(function (i) { return i.qty + ' x ' + i.name; }).join(', '), o.open ? 'Price to set' : o.total, o.paid, o.status]; },
  products: function (p) { return [p.name, p.price, p.stock, (p.bulk || []).map(function (t) { return t.min + '+ pieces: ' + t.price; }).join(', ')]; }, categories: function (c) { return [c.name]; }, coupons: function (c) { return [c.value + (c.type === 'percent' ? '%' : ' Rs'), c.active ? 'Yes' : 'No']; },
  reviews: function (r) { return [r.name, r.stars, r.text, r.status]; }, messages: function (m) { return [m.name, m.phone, m.text, m.status]; }, settings: function (s) { return [s.phone]; }, slides: function (x) { return [x.title, x.hidden ? 'No' : 'Yes']; }, ends: function (x) { return [x.name, x.size, x.devices]; }, faults: function (x) { return [x.title, x.heading]; }, faqs: function (x) { return [x.q, x.a]; }, rails: function (x) { return [x.title, x.show]; }
};
var props = function () { return PropertiesService.getScriptProperties(); };
var book = function () { var id = props().getProperty('book'); return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive(); };
function safeCell(v) { v = v == null ? '' : v; return typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function sheetDb() {
  var b = book(), memo = {};
  var load = function (k) {
    if (memo[k]) return memo[k];
    var s = b.getSheetByName(k), rows = {}, last = s.getLastRow();
    if (last > 1) s.getRange(2, 1, last - 1, 2).getValues().forEach(function (r, i) { if (r[0]) rows[r[0]] = { n: i + 2, data: r[1] }; });
    return memo[k] = { s: s, rows: rows, last: Math.max(1, last) };
  };
  return {
    get: function (k, id) { var r = load(k).rows; if (!Object.prototype.hasOwnProperty.call(r, id)) return null; var x = JSON.parse(r[id].data); x.id = id; return x; },
    list: function (k) { var r = load(k).rows; return Object.keys(r).map(function (id) { var x = JSON.parse(r[id].data); x.id = id; return x; }); },
    set: function (k, id, x) {
      var y = {}, i; for (i in x) if (i !== 'id') y[i] = x[i];
      var t = JSON.stringify(y); if (t.length > 49000) throw Bad('This is too long to save. Please make the text shorter.');
      var m = load(k), row = [id, t].concat(COLS[k](x).map(safeCell)), n = m.rows[id] ? m.rows[id].n : ++m.last;
      m.s.getRange(n, 1, 1, row.length).setNumberFormat('@').setValues([row]); m.rows[id] = { n: n, data: t };
    },
    del: function (k, id) { var m = load(k); if (m.rows[id]) { m.s.deleteRow(m.rows[id].n); delete memo[k]; } }
  };
}
function sha(t) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)); }
function hashPw(pw, salt) { var x = salt + pw; for (var i = 0; i < 1500; i++) x = sha(salt + x); return x; }
// A session belongs to the owner ('') or to one user. Users live in this script's properties, passwords only as a hash.
function newToken(uid) {
  var all = props().getProperties(); Object.keys(all).forEach(function (k) { if (k.indexOf('t_') === 0 && !(Number(String(all[k]).split('|')[0]) > Date.now())) props().deleteProperty(k); });
  var t = Utilities.getUuid() + Utilities.getUuid(); props().setProperty('t_' + sha(t), (Date.now() + 7 * 864e5) + '|' + (uid || '')); return { token: t }; }
function getUser(id) { var t = /^[a-z0-9][a-z0-9._-]{2,29}$/.test(id) && props().getProperty('u_' + id); return t ? JSON.parse(t) : null; }
function openUser(u) { return { id: u.id, name: u.name, can: u.can, on: u.on, at: u.at, seen: u.seen || null }; }
function goodPw(pw) { pw = String(pw || ''); if (pw.length < 8 || pw.length > 200) throw Bad('Please use at least 8 characters.', 'password'); return pw; }
function dropTokens(uid) { var all = props().getProperties(); Object.keys(all).forEach(function (k) { if (k.indexOf('t_') === 0 && (String(all[k]).split('|')[1] || '') === (uid || '')) props().deleteProperty(k); }); }
function setPw(pw) { pw = goodPw(pw); var salt = Utilities.getUuid(); props().setProperties({ salt: salt, hash: hashPw(pw, salt) }); dropTokens(); }
function limit(name, max, minutes) { var c = CacheService.getScriptCache(), k = 'l_' + name, n = Number(c.get(k) || 0) + 1; if (n > max) throw Bad('Too many tries. Please wait ' + minutes + ' minutes, or message us on WhatsApp.'); c.put(k, String(n), minutes * 60); }
var ENV = {
  now: function () { return Date.now(); }, limit: limit,
  // Not 1001, 1002: a number that can be guessed would let a stranger look for other people's orders.
  orderId: function (db) { var c = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', id; do { id = 'GC-'; while (id.length < 10) id += c[parseInt(Utilities.getUuid().slice(0, 7), 16) % c.length]; } while (db.get('orders', id)); return id; },
  auth: function (t) {
    var e = t && props().getProperty('t_' + sha(String(t))); if (!e) return null; e = String(e).split('|'); if (!(Number(e[0]) > Date.now())) return null;
    if (!e[1]) return { owner: true }; var u = getUser(e[1]); return u && u.on ? { id: u.id, name: u.name, can: u.can } : null;
  },
  users: function () { var all = props().getProperties(); return Object.keys(all).filter(function (k) { return k.indexOf('u_') === 0; }).map(function (k) { return openUser(JSON.parse(all[k])); }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }); },
  saveUser: function (x, pw, fresh) {
    var was = getUser(x.id); if (fresh && was) throw Bad('This user name is taken. Please choose another.', 'id'); if (!fresh && !was) throw Bad('This user is no longer here.');
    if (!was && !pw) throw Bad('Please choose a password for this person.', 'password'); if (!was && ENV.users().length >= 30) throw Bad('You can have up to 30 users.');
    var u = was || { at: Date.now() }; u.id = x.id; u.name = x.name; u.can = x.can; u.on = x.on; if (pw) { goodPw(pw); u.salt = Utilities.getUuid(); u.hash = hashPw(pw, u.salt); }
    props().setProperty('u_' + u.id, JSON.stringify(u)); if (was && (pw || !u.on)) dropTokens(u.id); return openUser(u);
  },
  delUser: function (id) { if (getUser(id)) { props().deleteProperty('u_' + id); dropTokens(id); } return {}; },
  state: function (d) { return { started: !!props().getProperty('hash'), signedIn: !!ENV.auth(d.token) }; },
  setup: function (d) {
    if (props().getProperty('hash')) throw Bad('The admin is already set up. Please sign in.');
    limit('setup', 8, 15); var c = props().getProperty('code'); if (!c || String(d.code || '').replace(/\D/g, '') !== c) throw Bad('This setup code is not right. It is in your Google Sheet, on the Start here page.', 'code');
    setPw(d.password); props().deleteProperty('code'); var s = book().getSheetByName('Start here'); if (s) s.getRange('B2').setValue('Used'); return newToken();
  },
  login: function (d) {
    var id = String(d.user || '').trim().toLowerCase(); if (id === 'admin' || id === 'owner') id = ''; var u = id ? getUser(id) : { hash: props().getProperty('hash'), salt: props().getProperty('salt'), on: true }, l = 'login' + (u && id ? '_' + id : id ? '_x' : '');
    limit(l, id && !u ? 60 : 10, 15);
    if (!u || !u.hash || hashPw(String(d.password || ''), u.salt) !== u.hash) throw Bad('This user name or password is not right.', 'password');
    if (!u.on) throw Bad('This user is switched off. Please ask the owner.', 'user');
    CacheService.getScriptCache().remove('l_' + l); if (id) { u.seen = Date.now(); props().setProperty('u_' + id, JSON.stringify(u)); } return newToken(id);
  },
  password: function (d, me) {
    var id = me.owner ? '' : me.id, u = id ? getUser(id) : { hash: props().getProperty('hash'), salt: props().getProperty('salt') }; limit('login' + (id ? '_' + id : ''), 10, 15);
    if (hashPw(String(d.old || ''), u.salt) !== u.hash) throw Bad('The current password is not right.', 'old');
    if (!id) { setPw(d.password); return newToken(); }
    goodPw(d.password); u.salt = Utilities.getUuid(); u.hash = hashPw(d.password, u.salt); props().setProperty('u_' + id, JSON.stringify(u)); dropTokens(id); return newToken(id);
  },
  logout: function (d) { props().deleteProperty('t_' + sha(String(d.token))); return {}; },
  save: function (url, open) { // product photos are public, payment screenshots stay private to the owner
    var m = /^data:(image\/(png|jpeg|webp));base64,(.+)$/.exec(url), name = open ? 'Geo Corner photos' : 'Geo Corner payment screenshots', it = DriveApp.getFoldersByName(name), dir = it.hasNext() ? it.next() : DriveApp.createFolder(name);
    var f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], Utilities.getUuid() + '.' + m[2]));
    if (!open) return f.getUrl(); f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return 'https://lh3.googleusercontent.com/d/' + f.getId() + '=w1000';
  },
  notify: function (what, x) {
    try {
      var to = Session.getEffectiveUser().getEmail(), t = { order: ['New order ' + x.id, function () { return x.name + ', ' + x.phone + '\n' + (x.way === 'pickup' ? 'Collects from the shop' : x.address + ', ' + x.city + '\n' + mapWords(x) + ': ' + mapLink(x)) + '\n\n' + x.items.map(function (i) { return i.qty + ' x ' + i.name + (i.price == null ? '' : ', ' + money(i.price) + ' each' + (i.bulk ? ' (bulk)' : '')); }).join('\n') + '\n\n' + (x.open ? 'Some prices are not set yet.' : 'Total ' + money(x.total)) + (x.note ? '\nNote: ' + x.note : ''); }], receipt: ['Payment screenshot for ' + x.id, function () { return x.name + ', ' + x.phone; }], review: ['New review for ' + x.id, function () { return 'Open the admin to read it.'; }], message: ['New message from the website', function () { return x.name + ', ' + x.phone + '\n\n' + x.text; }] }[what];
      if (to && MailApp.getRemainingDailyQuota() > 0) MailApp.sendEmail(to, 'Geo Corner: ' + t[0], t[1]());
    } catch (e) { console.error(e); } // an email problem must never stop an order
  }
};
/** Run this once from the editor. */
function start() {
  var b = SpreadsheetApp.getActive(); props().setProperty('book', b.getId());
  Object.keys(HEAD).forEach(function (k) { var s = b.getSheetByName(k); if (s) return; s = b.insertSheet(k); s.getRange(1, 1, 1, HEAD[k].length + 2).setValues([['Id', 'Data'].concat(HEAD[k])]).setFontWeight('bold'); s.setFrozenRows(1); s.hideColumns(2); });
  var s = b.getSheetByName('Start here') || b.insertSheet('Start here', 0), code = props().getProperty('code');
  if (!props().getProperty('hash') && !code) { code = ''; while (code.length < 8) code += String(parseInt(sha(Utilities.getUuid()).replace(/\D/g, '') || '0', 10) % 10); props().setProperty('code', code); }
  s.getRange('A1:B3').setNumberFormat('@').setValues([['Geo Corner', ''], ['Setup code', code || 'Used'], ['Please change the shop in the admin, not in these pages.', '']]); s.setColumnWidth(1, 380); b.setActiveSheet(s);
  DriveApp.getRootFolder(); MailApp.getRemainingDailyQuota(); // asks for the two permissions now, not during the first order
}
/** Forgot the password? Run this, then start(), and use the new setup code. Orders and products stay. */
function forgotPassword() { ['hash', 'salt', 'code'].forEach(function (k) { props().deleteProperty(k); }); dropTokens(); }
function answer(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return answer({ ok: { shop: 'Geo Corner' } }); }
function doPost(e) {
  var d, lock = LockService.getScriptLock(), held = false;
  try {
    if (String(e.postData.contents).length > 5e6) throw Bad('This is too large.');
    try { d = JSON.parse(e.postData.contents); } catch (x) { d = null; } if (!d || typeof d !== 'object') throw Bad('This request is not known.');
    if (['shop', 'state', 'track', 'coupon', 'all'].indexOf(d.op) < 0) { held = lock.tryLock(25000); if (!held) throw Bad('The shop is busy. Please try again in a moment.'); }
    var r = makeCore(sheetDb(), ENV)(d); if (held) SpreadsheetApp.flush(); return answer({ ok: r === undefined ? {} : r });
  } catch (x) {
    if (!x.user) console.error(x.stack || x);
    return answer({ error: x.user ? x.message : 'Something went wrong on our side. Please try again.', field: x.field || null, code: x.code || null });
  } finally { if (held) lock.releaseLock(); }
}
