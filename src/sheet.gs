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
