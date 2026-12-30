// Every page of the shop as HTML text. Used in the browser and by build.mjs, which writes real pages for Google.
var h = esc, rs = money;
var S = { settings: {}, categories: [], products: [], slides: [], ends: [], faults: [], faqs: [], rails: [], reviews: [] };
var ME = { cart: [], saved: [], mine: [], seen: [], draft: {}, coupon: null, live: false, now: null }; // live = a Google Sheet is joined
var F0 = { q: '', v: '', a: '', sort: 'pick' }, f = { q: '', v: '', a: '', sort: 'pick' }, cur = { qty: 1 };
var KNOWN = {}; // products that have a page of their own on the host
var BASE = '/', ORIGIN = '';
var P = function (id) { return S.products.find(function (p) { return p.id === id; }); };
var Cat = function (id) { return S.categories.find(function (c) { return c.id === id; }); };
var u = function (r) { if (!r || r === 'home') return BASE; var m = /^([cp])-(.+)$/.exec(r); return m ? (KNOWN[r] ? BASE + m[1] + '/' + m[2] + '/' : BASE + m[1] + '/?id=' + encodeURIComponent(m[2])) : BASE + r + '/'; };
var IC = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', cart: '<path d="M3 4h3l2.5 11h9.500l2.5-8H7"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>', x: '<path d="M5 5l14 14M19 5 5 19"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  chat: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.800z"/><path d="M9 9.500c0 3 2.5 5.5 5.5 5.5"/>', heart: '<path d="M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20z"/>', pin: '<path d="M12 21s7-6.3 7-11.500a7 7 0 0 0-14 0C5 14.7 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.3"/>', phone: '<path d="M5 4h4l1.5 5-2.5 1.500a12 12 0 0 0 5.5 5.500L15 13.500l5 1.500v4a1.5 1.5 0 0 1-1.6 1.500A15.5 15.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.500v.01"/>', star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.300L12 17.1 6.4 20.200l1.2-6.300L3 9.600l6.3-.800z"/>', truck: '<path d="M2 6h12v10H2zM14 10h4l4 3v3h-8"/><circle cx="7" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>', photo: '<path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5"/>', edit: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', bin: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M8 5v14l11-7z"/>'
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
var at = function (i) { return h(/^(photos|static)\//.test(i || '') ? BASE + i : i); };
var img = function (p, big) { var i = p.imgs && p.imgs[0]; return i ? '<img src="' + at(i) + '" alt="' + h(p.name) + '" width="600" height="600"' + (big ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">' : Art.svg(p); };
var price = function (p) { var x = priceOf(p); return x[0] == null ? '<span class="price ask">Ask for price</span>' : '<span class="price">' + rs(x[0]) + '</span>' + (x[1] > x[0] ? ' <s>' + rs(x[1]) + '</s>' : ''); };
var heart = function (p) { var on = ME.saved.indexOf(p.id) > -1; return '<button class="heart" data-a="save" data-id="' + h(p.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove ' : 'Save ') + h(p.name) + '">' + ic('heart') + '</button>'; };
var stars = function (n) { var t = ''; for (var i = 1; i <= 5; i++) t += '<i class="' + (i <= Math.round(n) ? 'on' : '') + '">' + ic('star') + '</i>'; return '<span class="stars" role="img" aria-label="' + Math.round(n * 10) / 10 + ' out of 5 stars">' + t + '</span>'; };
var card = function (p, tag) {
  var x = priceOf(p), off = x[1] > x[0] ? (p.discType === 'fixed' ? rs(p.disc) + ' off' : p.disc + '% off') : ''; tag = typeof tag === 'string' ? tag : 'h3';
  return '<article class="card' + (sold(p) ? ' out' : '') + '"><a href="' + u('p-' + p.id) + '"><div class="pic">' + img(p) + (sold(p) ? '<b class="flag">Sold out</b>' : off ? '<b class="flag">' + off + '</b>' : '') + '</div><' + tag + '>' + h(p.name) + '</' + tag + '><p class="fit">' + h(p.fits || p.pin) + '</p><p>' + price(p) + '</p></a>' + heart(p) + (sold(p) ? '' : '<button class="btn line sm" data-a="quick" data-id="' + h(p.id) + '" aria-label="Add to cart: ' + h(p.name) + '">Add to cart</button>') + '</article>';
};
var matches = function (cat, v, a) { return S.products.filter(function (p) { return (!cat || p.cat === cat) && !sold(p) && fits(p, +v || 0, +a || 0); }).sort(function (x, y) { return Math.abs(x.v - v) - Math.abs(y.v - v) || (x.a || 0) - (y.a || 0); }); };
var many = function (n, w) { return n + ' ' + (n === 1 ? w : w + 's'); };

var header = function (r) {
  var n = ME.cart.reduce(function (a, i) { return a + i.qty; }, 0), o = openNow(), s = S.settings;
  return '<a class="skip" href="#main" data-a="skip">Skip to the chargers</a>' + (ME.note || '') + (s.announce ? '<p class="news">' + h(s.announce) + '</p>' : '')
    + '<header class="top"><div class="wrap"><a class="brand" href="' + u() + '">' + logo() + '</a><form class="find" data-f="find" role="search"><input id="q" name="q" type="search" placeholder="' + h(s.findText || 'Search 19V 3.42A, router, scooty') + '" aria-label="Search by number or device" value="' + h(f.q) + '"><button aria-label="Search">' + ic('search') + '</button></form>'
    + '<a class="tl" aria-label="Track order" href="' + u('track') + '">' + ic('truck') + '<span>Track order</span></a><a class="tl" aria-label="Saved" href="' + u('saved') + '">' + ic('heart') + '<span>Saved</span></a><button class="tl" data-a="cart" aria-label="Cart, ' + many(n, 'item') + '">' + ic('cart') + '<span>Cart</span><b id="cn"' + (n ? '' : ' hidden') + '>' + n + '</b></button></div>'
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
  var kinds = S.categories.filter(function (c) { return S.products.some(function (p) { return p.cat === c.id && p.v; }); });
  if (kinds.length && !kinds.some(function (c) { return c.id === mt.cat; })) { var p0 = S.products.filter(function (p) { return p.cat === kinds[0].id && p.v; })[0]; mt = { cat: kinds[0].id, v: String(p0.v), a: String(p0.a || '') }; }
  var r = finderResult();
  return '<form class="adp" data-f="match" novalidate><svg class="cord in" viewBox="0 0 1100 130" aria-hidden="true"><path d="M-10 100C260 120 420 116 620 104S900 40 1110 72"/></svg><svg class="cord dc" viewBox="0 0 300 300" aria-hidden="true"><path d="M-10 40C160 40 250 90 180 170S-10 190 60 262"/><g transform="translate(56 256) rotate(48)"><rect y="-13" width="50" height="26" rx="6"/><rect class="tip" x="50" y="-8" width="34" height="16" rx="2"/></g></svg><i class="led ' + r.on + '" id="mled"></i><div class="lbl"><label class="for">Charger for<select name="cat" id="m-cat">' + kinds.map(function (c) { return '<option value="' + h(c.id) + '"' + (c.id === mt.cat ? ' selected' : '') + '>' + h(c.ask || c.name) + '</option>'; }).join('') + '</select></label>'
    + '<div class="out"><span>OUTPUT</span><label><input id="m-v" name="v" inputmode="decimal" autocomplete="off" maxlength="5" value="' + h(mt.v) + '" aria-label="Volts"><b>V</b></label><svg viewBox="0 0 30 20" aria-hidden="true"><path d="M0 5h30M0 14h7M11.5 14h7M23 14h7"/></svg><label><input id="m-a" name="a" inputmode="decimal" autocomplete="off" maxlength="5" value="' + h(mt.a) + '" aria-label="Amps"><b>A</b></label></div><div class="res" id="mres" aria-live="polite">' + r.html + '</div></div></form>';
};

var CHECKS = [['Volts: the same', 'A higher number can burn the device. For laptops, half a volt more or less is fine.'], ['Amps: the same or more', 'The device takes only what it needs, so extra amps are safe.'], ['Pin: the same size and sign', 'Compare the tip and the small plus and minus drawing.']];
var checks = function () {
  return '<section class="checks"><div class="wrap"><div class="big"><svg viewBox="0 0 520 250" role="img" aria-label="A charger label with the output volts, amps and pin sign marked"><rect x="2" y="2" width="516" height="246" rx="10" fill="#fff"/><g font-family="Archivo,Arial" fill="#111"><text x="28" y="44" font-size="17" font-weight="500">INPUT 100-240V~ 50/60Hz 1.5A</text><text x="28" y="80" font-size="17" font-weight="600">OUTPUT</text><text x="26" y="150" font-size="76" font-weight="800" style="font-stretch:75%">19V</text><text x="236" y="150" font-size="76" font-weight="800" style="font-stretch:75%">3.42A</text></g><path d="M166 118h46M166 134h11M183.5 134h11M201 134h11" stroke="#111" stroke-width="5"/><g fill="none" stroke="#111" stroke-width="4"><circle cx="106" cy="208" r="16"/><path d="M58 208h32M122 208h32"/><circle cx="44" cy="208" r="12"/><circle cx="168" cy="208" r="12"/><path d="M39 208h10M163 208h10M168 203v10"/></g><circle cx="106" cy="208" r="5" fill="#111"/><g fill="none" stroke="#d9232e" stroke-width="5"><rect x="18" y="88" width="134" height="76" rx="8"/><rect x="226" y="88" width="196" height="76" rx="8"/><rect x="22" y="186" width="168" height="44" rx="8"/></g></svg></div>'
    + '<div><h2>' + sec('checks').title + '</h2><dl>' + (S.settings.checks && S.settings.checks.length ? S.settings.checks : CHECKS).map(function (x) { return '<div><dt>' + h(x[0]) + '</dt><dd>' + h(x[1]) + '</dd></div>'; }).join('') + '</dl>' + waLink('Hello Geo Corner, please check this charger label for me.', 'Send us a photo of your label') + '</div></div></section>';
};
var visit = function (tag) {
  var s = S.settings, o = openNow(); tag = tag || 'h2';
  return '<section class="visit" id="visit"><div class="map"><iframe title="Map of Geo Corner, ' + h(s.address) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=' + encodeURIComponent('GEO CORNER, Al-Khalil Center, 16 Hall Rd, Lahore') + '&amp;ll=' + s.lat + ',' + s.lng + '&amp;z=17&amp;output=embed"></iframe></div><div class="vt"><' + tag + '>' + sec('visit').title + '</' + tag + '><p class="ad">' + h(s.address) + '</p><p class="now">' + nowTag(o) + '</p><p>' + hoursText() + '</p><div class="row"><a class="btn" target="_blank" rel="noopener" href="' + h(mapUrl()) + '">' + ic('pin') + 'Get directions</a><a class="btn line" href="' + tel() + '">' + ic('phone') + h(s.phone) + '</a></div>' + (s.place ? '<p><a target="_blank" rel="noopener" href="https://search.google.com/local/writereview?placeid=' + h(s.place) + '">Review us on Google</a></p>' : '') + '</div></section>';
};
var rev = function (r) { return '<article class="rev">' + stars(r.stars) + '<p>' + h(r.text) + '</p><small>' + h(r.name) + (P(r.product) ? ', bought ' + h(P(r.product).name) : '') + '</small></article>'; };
var trackForm = function (no) { return '<form data-f="track" class="tform" novalidate><label for="t-no">Order number<input id="t-no" name="no" placeholder="GC-1001" autocapitalize="characters" autocomplete="off" value="' + h(no || '') + '"></label><label for="t-phone">Mobile number on the order<input id="t-phone" name="phone" type="tel" autocomplete="tel" placeholder="0300 1234567"></label><button class="btn">Track order</button></form>'; };

/* Exact place for the delivery. The map itself is loaded only when someone asks for it. */
var locNote = function () {
  var l = ME.draft.loc; if (!l) return '';
  var see = ' <a target="_blank" rel="noopener" href="' + h(mapLink({ loc: l })) + '">Check it on Google Maps</a> <button type="button" class="lk" data-a="locdel">Remove</button>';
  return l.how === 'rough' ? '<p class="low">This is only near you. Move the map until the pin is on your gate.</p><p><button type="button" class="btn line sm" data-a="locok">The pin is right</button></p><p>' + see + '</p>' : '<p class="good">Your exact location goes with the order.</p><p>' + see + '</p>';
};
var locBox = function () { return '<div class="loc" role="group" aria-labelledby="loc-t"><b id="loc-t">Your location on the map</b><p class="mut">So the rider comes straight to your door. Use one of these.</p><div class="row"><button type="button" class="btn line sm" data-a="locme">' + ic('pin') + 'Use my current location</button><button type="button" class="btn line sm" data-a="locfind">' + ic('search') + 'Find my address on the map</button></div><div class="locmap" id="locmap" hidden><div id="lmap"></div><svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22.500s7.500-7 7.500-13a7.500 7.500 0 0 0-15 0c0 6 7.500 13 7.500 13z"/><circle cx="12" cy="9.500" r="2.800"/></svg></div><div id="loc-note" aria-live="polite">' + locNote() + '</div></div>'; };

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
var orderText = function (o) { return 'Hello Geo Corner, my order ' + o.id + '\n\n' + o.items.map(function (i) { return i.qty + ' x ' + i.name + (i.price == null ? '' : ': ' + rs(i.price * i.qty)); }).join('\n') + '\n\n' + (o.open ? 'Please tell me the price.' : 'Total ' + rs(o.total) + (o.fee == null ? ' plus delivery' : '')) + '\nPayment: ' + PAYS[o.pay] + '\n\n' + o.name + '\n' + o.phone + '\n' + (o.way === 'pickup' ? 'I will collect it from the shop.' : o.address + ', ' + o.city + '\n' + mapWords(o) + ': ' + mapLink(o)) + (o.note ? '\nNote: ' + o.note : ''); };
var payBox = function (o) {
  var p = o.payInfo; if (!p || !p.no || o.status === 'cancelled' || o.due <= 0 && !o.open) return '';
  return '<div class="panel pay"><div><h2>Pay by ' + h(p.name) + '</h2>' + (o.open || o.fee == null ? '<p>Please wait for our call. We tell you the final amount first.</p>' : '<p>Amount: <b>' + rs(o.due) + '</b></p>') + '<dl class="tab">' + (p.title ? '<div><dt>Account name</dt><dd>' + h(p.title) + '</dd></div>' : '') + '<div><dt>Account number</dt><dd>' + h(p.no) + ' <button class="lk" data-a="copy" data-t="' + h(p.no) + '">Copy</button></dd></div></dl>' + (p.note ? '<p>' + h(p.note) + '</p>' : '') + '<p>Write ' + h(o.id) + ' in the payment note.</p>' + (o.sent ? '<p class="good">We have your screenshot.</p>' : '') + (!ME.live ? waLink('Hello Geo Corner, here is my payment screenshot for order ' + o.id + '.', 'Send screenshot on WhatsApp', 'line') : '<label class="btn line up">Send payment screenshot<input type="file" id="rc" accept="image/*" data-no="' + h(o.id) + '" data-ph="' + h(o.phone) + '"></label>') + '</div>' + (p.qr ? '<img src="' + h(p.qr) + '" alt="QR code for ' + h(p.name) + '" width="200" height="200">' : '') + '</div>';
};
var orderView = function (o) {
  var c = o.courier;
  return '<div class="panel ov"><div class="hd"><h2>' + h(o.id) + '</h2><p>' + stepName(o, o.status) + '</p></div>' + battery(o) + (c && (c.no || c.name) && o.status !== 'cancelled' ? '<p class="cour">' + ic('truck') + '<span>Sent with ' + h(c.name || 'courier') + (c.no ? ', tracking number <b>' + h(c.no) + '</b> <button class="lk" data-a="copy" data-t="' + h(c.no) + '">Copy</button>' : '') + (c.url ? ' <a target="_blank" rel="noopener" href="' + h(c.url) + '">Open courier page</a>' : '') + '</span></p>' : '') + '<ul class="lines">' + o.items.map(function (i) { return rowOf(i); }).join('') + '</ul>' + totals(o) + '<dl class="tab"><div><dt>' + (o.way === 'pickup' ? 'Collect from' : 'Deliver to') + '</dt><dd>' + h(o.way === 'pickup' ? S.settings.address : o.name + ', ' + o.address + ', ' + o.city) + (o.loc ? ' <a target="_blank" rel="noopener" href="' + h(mapLink(o)) + '">See the pin on the map</a>' : '') + '</dd></div><div><dt>Payment</dt><dd>' + h(PAYS[o.pay]) + '</dd></div></dl>' + (o.status === 'delivered' ? '<div class="row">' + o.items.filter(function (i) { return P(i.id); }).slice(0, 4).map(function (i) { return '<button class="btn line sm" data-a="review" data-no="' + h(o.id) + '" data-ph="' + h(o.phone) + '" data-id="' + h(i.id) + '">Review ' + h(i.name) + '</button>'; }).join('') + '</div>' : '') + '</div>' + payBox(o);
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
  return l.sort({ low: function (x, y) { return n(x, 1e9) - n(y, 1e9); }, high: function (x, y) { return n(y, -1) - n(x, -1); }, new: function (x, y) { return y.at - x.at; }, pick: function (x, y) { return sold(x) - sold(y) || ord[x.cat] - ord[y.cat] || (x.v || 0) - (y.v || 0) || (x.v ? (x.a || 0) - (y.a || 0) : y.at - x.at); } }[f.sort]);
};

/* Sliders. They work by swiping and by the arrows; the ones that move alone have a pause button. */
var playBtn = function (what) { return '<button class="ib" data-a="play" data-on="' + (ME.auto ? 1 : 0) + '" aria-label="' + (ME.auto ? 'Pause ' : 'Play ') + what + '" data-what="' + what + '">' + ic(ME.auto ? 'pause' : 'play') + '</button>'; };
var rail = function (title, items, more, auto) {
  return '<div class="railbox"' + (auto ? ' data-auto="1"' : '') + '><div class="hd"><h2>' + title + '</h2><div class="arrows">' + (more || '') + '<button class="ib" data-a="slide" data-by="-1" aria-label="Back: ' + title + '">' + ic('left') + '</button><button class="ib" data-a="slide" data-by="1" aria-label="Next: ' + title + '">' + ic('right') + '</button>' + (auto ? playBtn(title) : '') + '</div></div><div class="rail" tabindex="0" role="region" aria-label="' + title + '">' + items.join('') + '</div></div>';
};
var slidePic = function (x) {
  if (x.img) return '<img src="' + at(x.img) + '" alt="" loading="lazy" decoding="async">';
  var id = String(x.link || ''), p = id.slice(0, 2) === 'p-' ? P(id.slice(2)) : id.slice(0, 2) === 'c-' ? S.products.find(function (p) { return p.cat === id.slice(2) && p.featured; }) || S.products.find(function (p) { return p.cat === id.slice(2); }) : S.products[0];
  return p ? img(p) : '';
};
var hero = function () {
  var s = S.settings, l = S.slides || [], n = l.length + 1;
  return '<section class="show" aria-roledescription="carousel" aria-label="Geo Corner"><div class="track" id="track"><div class="hero" role="group" aria-label="1 of ' + n + '"><div class="wrap"><div class="ht"><h1>' + h(s.heroTitle) + '</h1><p>' + h(s.heroText) + '</p><p class="alt"><button class="lk" data-a="jump" data-to="pins">No label? Choose by the pin</button></p></div>' + finder() + '</div></div>'
    + l.map(function (x, i) { return '<div class="hero sl ' + h(x.ground) + '" role="group" aria-label="' + (i + 2) + ' of ' + n + '"><div class="wrap"><div class="ht"><h2>' + h(x.title) + '</h2>' + (x.text ? '<p>' + h(x.text) + '</p>' : '') + (x.link ? '<a class="btn" href="' + u(x.link) + '">' + h(x.label || 'See more') + '</a>' : '') + '</div><div class="sp">' + slidePic(x) + '</div></div></div>'; }).join('') + '</div>'
    + (l.length ? '<div class="ctl"><div><button class="ib" data-a="turn" data-by="-1" aria-label="Previous slide">' + ic('left') + '</button>' + [0].concat(l).map(function (_, i) { return '<button class="dot" data-a="slideto" data-i="' + i + '" aria-label="Slide ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '></button>'; }).join('') + '<button class="ib" data-a="turn" data-by="1" aria-label="Next slide">' + ic('right') + '</button>' + playBtn('slides') + '</div></div>' : '') + '</section>';
};
var seenRail = function (not) { var l = ME.seen.filter(function (x) { return x !== not; }).map(P).filter(Boolean).slice(0, 12); return l.length > 1 ? '<section class="wrap list">' + rail(sec('seen').title, l.map(card), '', true) + '</section>' : ''; };

/* Tools on the front page: people tap, slide and choose, and get a charger as the answer. */
var tool = { ends: 'pin', pin: '', tab: 'led', m: 5, wm: 9.6, lv: 12, ah: 100, ba: '', fault: 0 };
// The front page is a list of sections. The owner can rename, move and hide them in admin.
var SECT = {
  strip: ['Moving strip of sizes', ''], kinds: ['What do you need to power?', ''], spot: ['In the spotlight', ''], sale: ['On sale', ''], pick: ['Pick your charger', ''],
  ends: ['Which end does yours have?', 'Look at the end of your old charger or cable and tap the same picture. The pencil shows the real size.'], checks: ['Three things must match', ''], calc: ['Work out what you need', ''],
  faults: ['What is your old charger doing?', ''], ask: ['Cannot read the label?', 'Tell us the device. We find the charger and reply on WhatsApp.'], reviews: ['What customers say', ''], seen: ['Seen recently', ''], visit: ['Bring your old charger to the shop', '']
};
var secs = function () { var own = S.settings.sections || [], rails = S.rails || [], R = function (id) { return rails.filter(function (r) { return 'r-' + r.id === id; })[0]; }, l = own.filter(function (x) { return SECT[x.id] || R(x.id); }).slice(); SECTIONS.forEach(function (id, i) { if (!l.some(function (x) { return x.id === id; })) l.splice(own.length ? l.length : i, 0, { id: id, on: true }); }); rails.forEach(function (r) { if (l.some(function (x) { return x.id === 'r-' + r.id; })) return; var i = l.map(function (x) { return x.id; }).indexOf('pick'); l.splice(i < 0 ? l.length : i + 1, 0, { id: 'r-' + r.id, on: true }); }); return l.map(function (x) { var r = R(x.id); if (r) return { id: x.id, on: x.on, title: r.title, text: r.text, own: r }; return { id: x.id, on: x.on, title: x.title || SECT[x.id][0], text: x.text || SECT[x.id][1] }; }); };
var sec = function (id) { var x = secs().filter(function (x) { return x.id === id; })[0]; return { title: h(x.title), text: h(x.text), on: x.on }; };
var End = function (id) { return (S.ends || []).filter(function (e) { return e.id === id; })[0]; };
var withEnd = function (id) { return S.products.filter(function (p) { return p.end === id && !sold(p); }); };
var mini = function (p) { return '<li><a href="' + u('p-' + p.id) + '">' + img(p) + '<span>' + h(p.name) + '<small>' + h(p.fits || '') + '</small></span></a></li>'; };
var endResult = function () {
  var e = End(tool.pin); if (!e) return ''; var l = withEnd(e.id);
  if (!l.length) return '<p><b>' + h(e.name) + (e.size ? ', ' + h(e.size) : '') + '.</b> We have not listed one on the site yet. Ask us, the shop may have it.</p>' + waLink('Hello Geo Corner, do you have one with this end: ' + e.name + ' ' + e.size + '?', 'Ask on WhatsApp', 'sm');
  return '<p><b>' + h(e.name) + (e.size ? ', ' + h(e.size) : '') + ':</b> ' + many(l.length, 'product') + (e.group === 'cable' ? '.' : '. Check the volts too.') + '</p><ul class="minis">' + l.slice(0, 6).map(mini).join('') + '</ul>';
};
var endTiles = function () { return (S.ends || []).filter(function (e) { return e.group === tool.ends; }).map(function (e) { return '<button data-a="pin" data-v="' + h(e.id) + '" aria-pressed="' + (e.id === tool.pin) + '">' + (e.img ? '<img src="' + at(e.img) + '" alt="" width="420" height="315" loading="lazy" decoding="async">' : '<i class="noimg">' + ic('photo') + '</i>') + '<b>' + h(e.name) + '</b><span>' + h(e.devices) + '</span><small>' + h(e.size) + '</small></button>'; }).join(''); };
var ends = function () {
  var has = function (g) { return (S.ends || []).some(function (e) { return e.group === g; }); }; if (!has('pin') && !has('cable')) return ''; if (!has(tool.ends)) tool.ends = has('pin') ? 'pin' : 'cable'; if (tool.pin && !End(tool.pin)) tool.pin = '';
  return '<section class="band alu" id="pins"><div class="wrap"><h2>' + sec('ends').title + '</h2><p class="lead">' + sec('ends').text + '</p>' + (has('pin') && has('cable') ? '<div class="tabs" role="group" aria-label="Kind of end">' + [['pin', h(S.settings.endPin || 'Charger pin')], ['cable', h(S.settings.endCable || 'Power cable')]].map(function (t) { return '<button data-a="ends" data-v="' + t[0] + '" aria-pressed="' + (tool.ends === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' : '') + '<div class="pinl" id="pinl" role="group" aria-label="Ends">' + endTiles() + '</div><div class="ans" id="pin-out" aria-live="polite">' + endResult() + '</div></div></section>';
};
var chips = function (k, l) { return '<div class="chips" role="group" aria-label="' + ({ wm: 'Strip brightness', lv: 'Strip volts', ba: 'Charger' })[k] + '">' + l.map(function (x) { return '<button type="button" data-a="set" data-k="' + k + '" data-v="' + h(x[0]) + '" aria-pressed="' + (String(tool[k]) === String(x[0])) + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
var slider = function (k, label, min, max, step, unit) { return '<label class="sld" for="tl-' + k + '"><span>' + label + ' <b><output id="tv-' + k + '">' + tool[k] + '</output> ' + unit + '</b></span><input type="range" id="tl-' + k + '" data-tool="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + tool[k] + '"></label>'; };
// Which calculator a category feeds. Categories saved before this choice existed keep their old one.
var calcOf = function (p) { var c = Cat(p.cat) || {}; return c.calc == null ? ({ lights: 'led', battery: 'batt' })[c.id] : c.calc; };
var batts = function () { return S.products.filter(function (p) { return calcOf(p) === 'batt' && p.a && !sold(p); }).sort(function (a, b) { return a.a - b.a; }); };
// Watts of the strip plus a fifth to spare, then the smallest supply that covers it.
var ledPick = function (m, wm, v) { var w = m * wm, need = Math.ceil(w * (1 + (S.settings.ledSpare == null ? 20 : S.settings.ledSpare) / 100) - 1e-9); return { w: Math.round(w * 10) / 10, need: need, p: S.products.filter(function (p) { return calcOf(p) === 'led' && p.v === v && !sold(p) && (p.w || p.v * (p.a || 0)) >= need; }).sort(function (a, b) { return (a.w || a.v * a.a) - (b.w || b.v * b.a); })[0] }; };
// Lead-acid: about a fifth is lost while charging, and the current should stay under a quarter of the Ah.
var battTime = function (ah, a) { return { h: Math.max(1, Math.round(ah * 1.2 / a)), strong: a > ah * .25 + 1e-9 }; };
var pickCard = function (p) { return '<div class="got">' + img(p) + '<div><h3>' + h(p.name) + '</h3><p>' + price(p) + '</p><div class="row"><button class="btn sm" data-a="quick" data-id="' + h(p.id) + '">Add to cart</button><a class="btn line sm" href="' + u('p-' + p.id) + '">Details</a></div></div></div>'; };
var calcResult = function () {
  if (tool.tab === 'led') {
    var r = ledPick(+tool.m, +tool.wm, +tool.lv);
    return '<p class="sum1">' + tool.m + ' m uses <b>' + r.w + 'W</b>. With some to spare you need <b>' + r.need + 'W</b>.</p>' + (r.p ? pickCard(r.p) : '<p>That is more than one supply on our list can give. Split the strip over two supplies, or ask us.</p>' + waLink('Hello Geo Corner, I have ' + tool.m + ' metres of ' + tool.lv + 'V LED strip, ' + tool.wm + 'W per metre. Which power supply do I need?', 'Ask on WhatsApp', 'sm')) + (tool.m > 5 ? '<p class="tip">Connect every 5 metres of strip to the supply on its own, or the far end gets dim.</p>' : '');
  }
  var l = batts(), p = l.filter(function (p) { return p.id === tool.ba; })[0] || l[0]; if (!p) return ''; var t = battTime(+tool.ah, p.a);
  return '<p class="sum1">An empty ' + tool.ah + ' Ah battery takes about <b>' + (t.h > 48 ? Math.round(t.h / 24) + ' days' : many(t.h, 'hour')) + '</b> at ' + p.a + 'A.</p>' + (t.strong ? '<p class="tip">' + p.a + 'A is strong for a battery this small. Look for about ' + Math.max(1, Math.floor(tool.ah / 4)) + 'A or less, and check the battery label.</p>' : '') + pickCard(p) + '<p class="tip">This is a guide for 12V lead-acid batteries. An old battery can take longer.</p>';
};
var calcForm = function () {
  if (tool.tab === 'led') return slider('m', 'Length of your strip', 1, 40, 1, 'm') + '<div><b class="lb">Brightness on the reel</b>' + chips('wm', (S.settings.ledWatts || [9.6]).map(function (w) { return [w, w + ' W per m']; })) + '</div><div><b class="lb">Strip volts</b>' + chips('lv', [[12, '12V'], [24, '24V']]) + '</div>';
  var l = batts(); if (!l.some(function (p) { return p.id === tool.ba; })) tool.ba = (l[0] || {}).id; return slider('ah', 'Size of your battery', 20, 250, 5, 'Ah') + '<div><b class="lb">Charger</b>' + chips('ba', l.map(function (p) { return [p.id, p.a + 'A']; })) + '</div>';
};
var calcs = function () {
  var a = S.products.some(function (p) { return calcOf(p) === 'led' && p.v; }), b = batts().length; if (!a && !b) return ''; if (!a) tool.tab = 'batt'; if (!b) tool.tab = 'led';
  return '<section class="band ink" id="calc"><div class="wrap"><h2>' + sec('calc').title + '</h2>' + (a && b ? '<div class="tabs" role="group" aria-label="Calculator">' + [['led', 'LED strip'], ['batt', 'Battery charging time']].map(function (t) { return '<button data-a="calc" data-v="' + t[0] + '" aria-pressed="' + (tool.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' : '') + '<div class="calc"><div class="cf" id="calc-form">' + calcForm() + '</div><div class="cr" id="calc-out" aria-live="polite">' + calcResult() + '</div></div></div></section>';
};
var faultOut = function () { var x = S.faults[tool.fault] || S.faults[0]; return '<i class="led ' + h(x.led) + '"></i><h3>' + h(x.heading) + '</h3><p>' + h(x.text) + '</p><div class="row"><button class="btn sm" data-a="jump" data-to="m-v">Match a new charger</button>' + waLink('Hello Geo Corner, my charger has a problem: ' + x.title.toLowerCase() + '. I am sending a photo of its label.', 'Ask on WhatsApp', 'line sm') + '</div>'; };
var faults = function () { if (!(S.faults || []).length) return ''; if (tool.fault >= S.faults.length) tool.fault = 0; return '<section class="wrap flt" id="faults"><h2>' + sec('faults').title + '</h2><div><div class="fl" role="group" aria-label="Problems">' + S.faults.map(function (x, i) { return '<button data-a="fault" data-v="' + i + '" aria-pressed="' + (i === tool.fault) + '">' + h(x.title) + '</button>'; }).join('') + '</div><div class="fo" id="fault-out" aria-live="polite">' + faultOut() + '</div></div></section>'; };
var askModel = function () { return '<div><h2>' + sec('ask').title + '</h2><p>' + sec('ask').text + '</p><form data-f="model" class="form" novalidate><label for="md-t">Device and model<input id="md-t" name="text" maxlength="120" autocomplete="off" placeholder="HP 15-dw1000 laptop"></label><button class="btn">' + ic('chat') + 'Ask on WhatsApp</button></form></div>'; };

/* Sizes that run past under the front slider. The second copy only fills the loop. */
var ticker = function () {
  var l = S.products.filter(function (p) { return !sold(p) && p.v; }); if (l.length < 8) return '';
  var one = function (dup) { return '<ul' + (dup ? ' aria-hidden="true"' : '') + '>' + l.map(function (p) { return '<li><a href="' + u('p-' + p.id) + '"' + (dup ? ' tabindex="-1"' : '') + '><b>' + spec(p).slice(0, 2).join(' ') + '</b> ' + h((Cat(p.cat) || {}).short || (Cat(p.cat) || {}).name) + '</a></li>'; }).join('') + '</ul>'; };
  return '<nav class="strip" aria-label="All sizes"><div>' + one() + one(1) + '</div></nav>';
};
/* Spotlight: chargers turn past in a row and the one in the middle can be bought. */
var flowList = function () { var own = S.products.filter(function (p) { return p.spot && !sold(p); }); if (own.length > 4) return own.slice(0, 12); var l = own, c = S.categories, i, j; for (i = 0; i < 2; i++) for (j = 0; j < c.length; j++) { var x = S.products.filter(function (p) { return p.cat === c[j].id && p.featured && p.v && !sold(p) && l.indexOf(p) < 0; })[i]; if (x) l.push(x); } return l.slice(0, 9); };
var flowInfo = function (p) { return '<h3>' + h(p.name) + '</h3><p>' + h(p.fits || p.pin) + '</p><p>' + price(p) + '</p><div class="row"><button class="btn" data-a="quick" data-id="' + h(p.id) + '">Add to cart</button><a class="btn line" href="' + u('p-' + p.id) + '">Details</a></div>'; };
var spot = function () {
  var l = flowList(); if (l.length < 5) return '';
  return '<section class="spot" aria-roledescription="carousel" aria-label="In the spotlight"><div class="wrap"><h2>' + sec('spot').title + '</h2></div><div class="flow" id="flow">' + l.map(function (p, i) { return '<button data-a="flowpick" data-i="' + i + '" data-id="' + h(p.id) + '" aria-label="' + h(p.name) + '">' + img(p) + '</button>'; }).join('') + '</div><div class="fbar"><button class="ib" data-a="flow" data-by="-1" aria-label="Previous charger">' + ic('left') + '</button><div class="fi" id="flow-info">' + flowInfo(l[Math.min(2, l.length - 1)]) + '</div><button class="ib" data-a="flow" data-by="1" aria-label="Next charger">' + ic('right') + '</button></div><div class="fplay">' + playBtn('spotlight') + '</div></section>';
};
/* One carousel, all kinds: the buttons above it change what is inside. */
var pickCat = '', pickItems = function () { return S.products.filter(function (p) { return !sold(p) && (pickCat ? p.cat === pickCat : p.featured); }).slice(0, 16).map(card).join(''); };
var picks = function () {
  if (pickCat && !Cat(pickCat)) pickCat = '';
  return '<section class="wrap list" id="pick">' + rail(sec('pick').title, [pickItems()], '<a href="' + u('shop') + '">See all ' + S.products.length + '</a>', true).replace('<div class="rail"', '<div class="kchips" role="group" aria-label="Kind of charger">' + [{ id: '', name: 'Favourites' }].concat(S.categories).map(function (c) { return '<button data-a="railcat" data-v="' + h(c.id) + '" aria-pressed="' + (c.id === pickCat) + '">' + h(c.name) + '</button>'; }).join('') + '</div><div class="rail"') + '</section>';
};
var kindTile = function (c) { var p = S.products.find(function (p) { return p.cat === c.id && p.featured; }) || S.products.find(function (p) { return p.cat === c.id; }) || { art: c.art, name: c.name }; return '<a href="' + u('c-' + c.id) + '">' + (c.img || (p.imgs || [])[0] && !p.v ? '<img src="' + at(c.img || p.imgs[0]) + '" alt="" loading="lazy" width="400" height="400">' : Art.svg(Object.assign({}, p, { art: c.art }), c.name)) + '<h3>' + h(c.name) + '</h3><p>' + h(c.text) + '</p></a>'; };

/* Sections made by the owner in admin */
var ownSec = function (r) {
  var more = r.link ? '<a href="' + u(r.link) + '">' + h(r.label || 'See all') + '</a>' : '';
  if (r.show === 'words') return '<section class="band alu"><div class="wrap ' + (r.img ? 'duo own' : 'own') + '"><div><h2>' + h(r.title) + '</h2><p>' + h(r.text) + '</p>' + (r.link ? '<a class="btn" href="' + u(r.link) + '">' + h(r.label || 'See more') + '</a>' : '') + '</div>' + (r.img ? '<img src="' + at(r.img) + '" alt="" loading="lazy" decoding="async">' : '') + '</div></section>';
  var l = S.products.filter(function (p) { return !sold(p) && (r.show === 'fav' ? p.featured : r.show === 'sale' ? p.disc && p.price != null : r.show.slice(0, 2) === 'c-' ? p.cat === r.show.slice(2) : true); });
  if (r.show === 'new') l = l.slice().sort(function (a, b) { return b.at - a.at; });
  return l.length ? '<section class="wrap list" id="r-' + h(r.id) + '">' + rail(h(r.title), l.slice(0, 16).map(card), more, true).replace('<div class="rail"', (r.text ? '<p class="lead">' + h(r.text) + '</p>' : '') + '<div class="rail"') + '</section>' : '';
};

var V = {
  home: function () {
    var wrap = function (b) { return '<section class="wrap list">' + b + '</section>'; }, live = S.products.filter(function (p) { return !sold(p); });
    var D = {
      strip: ticker, kinds: function (x) { return '<section class="wrap kinds list">' + rail(x.title, S.categories.map(kindTile), '', true) + '</section>'; }, spot: spot,
      sale: function (x) { var l = live.filter(function (p) { return p.disc && p.price != null; }); return l.length ? wrap(rail(x.title, l.slice(0, 12).map(card), '', true)) : ''; },
      pick: function () { return live.length ? picks() : ''; }, ends: ends, checks: checks, calc: calcs, faults: faults,
      ask: function () { return '<section class="band alu"><div class="wrap duo">' + askModel() + '<div><h2>Where is my order?</h2><p>Enter the order number we gave you.</p>' + trackForm() + '</div></div></section>'; },
      reviews: function (x) { return S.reviews.length ? wrap(rail(x.title, S.reviews.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 12).map(rev), '', true)) : ''; },
      seen: function () { return seenRail(); }, visit: function () { return visit(); }
    };
    return hero() + secs().filter(function (x) { return x.on; }).map(function (x) { return x.own ? ownSec(x.own) : D[x.id](sec(x.id)); }).join('');
  },
  shop: function (cat) {
    var c = Cat(cat), l = listFor(cat), base = S.products.filter(function (p) { return !cat || p.cat === cat; }), volts = Array.from(new Set(base.map(function (p) { return p.v; }).filter(Boolean))).sort(function (a, b) { return a - b; });
    if (cat && !c) return V.lost();
    return '<section class="wrap list"><div class="hd"><div><h1>' + (f.q ? 'Results for ' + h(f.q) : h(c ? c.name : 'All chargers and power supplies')) + '</h1>' + (c && c.text ? '<p>' + h(c.text) + '</p>' : '') + '</div></div><div class="bar"><span role="status">' + many(l.length, 'product') + '</span><label>Volts<select data-f0="v"><option value="">Any</option>' + volts.map(function (v) { return '<option value="' + v + '"' + (String(v) === String(f.v) ? ' selected' : '') + '>' + v + 'V</option>'; }).join('') + (f.v && volts.indexOf(+f.v) < 0 ? '<option selected value="' + h(f.v) + '">' + h(f.v) + 'V</option>' : '') + '</select></label><label>Amps, at least<input data-f0="a" inputmode="decimal" maxlength="5" placeholder="Any" value="' + h(f.a) + '"></label><label>Sort<select data-f0="sort">' + [['pick', 'By size'], ['low', 'Price, low to high'], ['high', 'Price, high to low'], ['new', 'Newest']].map(function (x) { return '<option value="' + x[0] + '"' + (f.sort === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' + (f.q || f.v || f.a ? '<button class="lk" data-a="clear">Clear filters</button>' : '') + '</div>'
      + (l.length ? '<div class="grid">' + l.map(function (p) { return card(p, 'h2'); }).join('').replace(' loading="lazy"', ' fetchpriority="high"') + '</div>' : '<div class="none"><h2>No charger with those details</h2><p>The shop has more than we list here. Send us a photo of the label.</p><div class="row">' + waLink('Hello Geo Corner, do you have this charger? ' + [f.q, f.v && f.v + 'V', f.a && f.a + 'A'].filter(Boolean).join(' '), 'Ask on WhatsApp') + '<button class="btn line" data-a="clear">Clear filters</button></div></div>') + (c && c.guide && !f.q ? '<div class="guide"><h2>' + h(c.guideTitle || c.name) + '</h2><p>' + h(c.guide) + '</p></div>' : '') + '</section>';
  },
  product: function (id) {
    var p = P(id); if (!p) return empty('This charger is not listed any more', 'It may be sold out or renamed.');
    var c = Cat(p.cat), x = priceOf(p), more = S.products.filter(function (y) { return y.cat === p.cat && y.id !== id; }).slice(0, 12), rv = S.reviews.filter(function (r) { return r.product === id; }), av = rv.length && rv.reduce(function (a, r) { return a + r.stars; }, 0) / rv.length;
    var t = [[p.v ? 'Output' : 'Current', p.v ? spec(p).slice(0, 2).join(' ') : p.a && 'Up to ' + p.a + 'A'], ['Power', p.w && (p.v ? '' : 'Up to ') + p.w + 'W'], [p.art === 'cable' ? 'Ends' : 'Pin', p.pin], ['Fits', p.fits]].concat(p.rows || [], [['Code', p.sku]]).filter(function (r) { return r[1]; }), ims = p.imgs || [];
    if (p.art === 'scooty') t[0] = ['Battery', p.v + 'V' + (p.a ? ', ' + p.a + 'A' : '')];
    return '<section class="wrap pd"><nav class="crumb" aria-label="Where you are"><a href="' + u('shop') + '">All chargers</a>' + (c ? '<a href="' + u('c-' + c.id) + '">' + h(c.name) + '</a>' : '') + '</nav><div class="two"><div class="gal">' + (ims.length > 1 ? '<div class="reel" id="reel" tabindex="0" role="region" aria-label="Photos, swipe for more">' + ims.map(function (i, n) { return '<div class="pic"><img src="' + at(i) + '" alt="' + h(p.name) + ', photo ' + (n + 1) + '" width="600" height="600"' + (n ? ' loading="lazy"' : '') + ' decoding="async"></div>'; }).join('') + '</div>' : '<div class="pic">' + img(p, 1) + '</div>') + (ims.length > 1 ? '<div class="thumbs">' + ims.map(function (i, n) { return '<button data-a="thumb" data-i="' + n + '"' + (n ? '' : ' aria-current="true"') + ' aria-label="Photo ' + (n + 1) + '"><img src="' + at(i) + '" alt=""></button>'; }).join('') + '</div>' : ims.length ? '' : '<p class="mut">Drawing. The real one may look different.</p>') + (/^photos\/cable-/.test(ims[0] || '') ? '<p class="mut">Computer picture. The real one may look different.</p>' : '') + '</div>'
      + '<div class="buy"><div class="nm"><h1>' + h(p.name) + '</h1>' + heart(p) + '</div>' + (av ? '<p class="rate">' + stars(av) + many(rv.length, 'review') + '</p>' : '') + '<p class="big">' + price(p) + '</p>' + (x[0] == null ? '<p class="mut">Order it and we call you with the price. You decide then.</p>' : '')
      + '<dl class="tab">' + t.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + h(r[1]) + '</dd></div>'; }).join('') + '</dl>' + (p.desc ? '<p class="desc">' + h(p.desc) + '</p>' : '')
      + (sold(p) ? '<p class="low">Sold out right now. Ask us when it is back.</p>' : (p.stock != null && p.stock <= 5 ? '<p class="low">Only ' + p.stock + ' left</p>' : '') + '<div class="act"><div class="qty"><button data-a="q" data-by="-1" aria-label="One less">' + ic('minus') + '</button><output id="qty">' + cur.qty + '</output><button data-a="q" data-by="1" aria-label="One more">' + ic('plus') + '</button></div><button class="btn" data-a="add">Add to cart</button><button class="btn line" data-a="now">Buy now</button></div>')
      + waLink('Hello Geo Corner, I want to ask about ' + p.name + (p.pin ? ' (' + p.pin + ')' : '') + '. ' + ORIGIN + u('p-' + p.id), 'Ask on WhatsApp', 'line') + '<p class="mut">Not sure it fits? Send a photo of your old label before you order.</p><p><button class="lk" data-a="share">Copy link to this charger</button></p></div></div>'
      + (rv.length ? '<div class="revs"><h2>Reviews</h2><div>' + rv.map(rev).join('') + '</div></div>' : '') + (more.length ? '<div class="mh">' + rail(c ? 'More in ' + h(c.name) : 'More like this', more.map(card), '', true) + '</div>' : '') + '</section>' + seenRail(id);
  },
  checkout: function () {
    var l = cartLines(), s = S.settings, d = ME.draft, pick = d.way === 'pickup'; if (!l.length) return empty('Your cart is empty', 'Add a charger and come back here to order it.');
    var towns = 'Lahore,Karachi,Islamabad,Rawalpindi,Faisalabad,Multan,Gujranwala,Sialkot,Peshawar,Quetta,Hyderabad,Bahawalpur,Sargodha,Gujrat,Sahiwal,Sheikhupura,Jhelum,Abbottabad,Rahim Yar Khan,Sukkur'.split(',');
    var fld = function (k, n, a) { return '<label for="o-' + k + '">' + n + '<input id="o-' + k + '" name="' + k + '" value="' + h(d[k]) + '" ' + a + '></label>'; };
    var pays = (s.pays || []).filter(function (p) { return p.on !== false && p.id !== (pick ? 'cod' : 'shop'); }), now = pays.some(function (p) { return p.id === d.pay; }) ? d.pay : (pays[0] || {}).id;
    return '<section class="wrap co"><h1>Checkout</h1><form data-f="order" class="two" novalidate><div class="form"><fieldset><legend>How do you want to get it?</legend><div class="pick">' + [['deliver', 'Deliver to me', 'To your address by courier'], ['pickup', 'Collect from the shop', s.address]].map(function (w) { return '<label><input type="radio" name="way" value="' + w[0] + '"' + ((w[0] === 'pickup') === pick ? ' checked' : '') + '><span><b>' + w[1] + '</b>' + h(w[2]) + '</span></label>'; }).join('') + '</div></fieldset>'
      + '<fieldset><legend>Your details</legend>' + fld('name', 'Full name', 'autocomplete="name" maxlength="80"') + fld('phone', 'Mobile number', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="0300 1234567"') + (pick ? '' : fld('city', 'City', 'autocomplete="address-level2" list="towns" maxlength="60"') + '<datalist id="towns">' + towns.map(function (t) { return '<option value="' + t + '">'; }).join('') + '</datalist><label for="o-address">Full address<textarea id="o-address" name="address" rows="3" autocomplete="street-address" maxlength="300">' + h(d.address) + '</textarea></label>' + locBox()) + '<label for="o-note">Note for us, if any<textarea id="o-note" name="note" rows="2" maxlength="500" placeholder="Such as your laptop model">' + h(d.note) + '</textarea></label></fieldset>'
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
    var q = [['How do I order?', 'Add a charger to your cart and fill in your details. ' + (ME.live ? 'We call you to confirm.' : 'Your order opens in WhatsApp; press send and we call you to confirm.')], ['Why do some chargers have no price?', 'We are still adding prices here. Order or ask, and we tell you the price before you pay.'], ['What does delivery cost?', fee], ['How can I pay?', 'You can choose ' + pays + '.'], ['How do I follow my order?', 'Open Track order and enter your order number and mobile number.']]; (S.faqs || []).forEach(function (x) { q.push([h(x.q), x.a]); }); if (s.policy) q.push(['Returns and exchange', s.policy]);
    return '<section class="wrap hp"><h1>Ordering and delivery</h1>' + (s.about ? '<p class="desc">' + h(s.about) + '</p>' : '') + '<div class="two"><div class="faq">' + q.map(function (x, i) { return '<details' + (i ? '' : ' open') + '><summary>' + x[0] + '</summary><p>' + h(x[1]) + '</p></details>'; }).join('') + '</div><div class="panel"><h2>Send us a message</h2>' + (ME.live ? '<form data-f="message" class="form" novalidate><label for="g-name">Your name<input id="g-name" name="name" autocomplete="name" maxlength="80"></label><label for="g-phone">Mobile number<input id="g-phone" name="phone" type="tel" autocomplete="tel" placeholder="0300 1234567"></label><label for="g-text">Message<textarea id="g-text" name="text" rows="4" maxlength="1000"></textarea></label><button class="btn">Send message</button></form>' : '<p>For prices, large quantities or a photo of your label.</p><div class="row">' + waLink('Hello Geo Corner', 'Message on WhatsApp') + '<a class="btn line" href="' + tel() + '">' + ic('phone') + 'Call</a></div>') + '</div></div></section>' + visit();
  },
  lost: function () { return empty('We could not find that page', 'The link may be old. All the chargers are still here.'); }
};
var viewOf = function (r, no) { return r.slice(0, 2) === 'p-' ? V.product(r.slice(2)) : r.slice(0, 2) === 'c-' ? V.shop(r.slice(2)) : r === 'shop' ? V.shop() : V[r] ? V[r](no) : V.lost(); };
var titleOf = function (r) { var p = r.slice(0, 2) === 'p-' && P(r.slice(2)), c = r.slice(0, 2) === 'c-' && Cat(r.slice(2)); return p ? p.name + ' | Geo Corner, Lahore' : c ? c.name + ' in Lahore | Geo Corner' : ({ shop: 'All chargers and power supplies | Geo Corner', track: 'Track your order | Geo Corner', help: 'Ordering, delivery and contact | Geo Corner', checkout: 'Checkout | Geo Corner', saved: 'Saved chargers | Geo Corner', done: 'Your order | Geo Corner', lost: 'Page not found | Geo Corner' })[r] || 'Geo Corner | Chargers and power supplies, Hall Road, Lahore'; };
