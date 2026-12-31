// node --test tests/*.mjs      Runs the shop rules, and the real backend/Code.gs against stand-ins for Google's services.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto';
import * as seed from '../src/shop-data.mjs';
const SEED = JSON.parse(JSON.stringify({ settings: seed.settings, categories: seed.categories, products: seed.products, slides: seed.slides, ends: seed.ends, faults: seed.faults, faqs: seed.faqs, rails: seed.rails }));
function google() {
  const props = {}, cache = {}, mail = [], files = [], sheets = {};
  const sheet = name => sheets[name] ??= { name, g: [], getLastRow() { return this.g.length; }, setFrozenRows() {}, hideColumns() {}, setColumnWidth() {}, deleteRow(n) { this.g.splice(n - 1, 1); },
    getRange(r, c, h = 1, w = 1) { if (typeof r === 'string') { const m = /^B(\d)$/.exec(r); if (m) { c = 2; r = +m[1]; } else { r = 1; c = 1; h = 3; w = 2; } } const s = this, api = { getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => s.g[r - 1 + i]?.[c - 1 + j] ?? '')), setValues(v) { v.forEach((row, i) => row.forEach((x, j) => { (s.g[r - 1 + i] ??= [])[c - 1 + j] = x; })); return api; }, setValue: v => api.setValues([[v]]), setNumberFormat: () => api, setFontWeight: () => api }; return api; } };
  const book = { getId: () => 'b', getSheetByName: n => sheets[n] || null, insertSheet: n => sheet(n), setActiveSheet() {} };
  const ctx = vm.createContext({ console, Utilities: { DigestAlgorithm: {}, Charset: {}, computeDigest: (a, t) => crypto.createHash('sha256').update(t).digest(), base64Encode: b => Buffer.from(b).toString('base64'), base64Decode: t => Buffer.from(t, 'base64'), newBlob: (b, t, n) => ({ t, n }), getUuid: () => crypto.randomUUID(), formatDate: () => 'date' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty(k, v) { props[k] = v; }, setProperties(o) { Object.assign(props, o); }, deleteProperty(k) { delete props[k]; }, getProperties: () => ({ ...props }) }) }, CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put(k, v) { cache[k] = v; }, remove(k) { delete cache[k]; } }) },
    SpreadsheetApp: { getActive: () => book, openById: () => book, flush() {} }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) }, MailApp: { getRemainingDailyQuota: () => 50, sendEmail: (...a) => mail.push(a) },
    DriveApp: { Access: {}, Permission: {}, getRootFolder() {}, getFoldersByName: () => ({ hasNext: () => false }), createFolder: n => ({ createFile: () => { const f = { dir: n, open: false, setSharing() { f.open = true; }, getUrl: () => 'https://drive.google.com/file/d/x/view', getId: () => 'x' }; files.push(f); return f; } }) }, ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) } });
  vm.runInContext(fs.readFileSync(new URL('../backend/Code.gs', import.meta.url), 'utf8'), ctx);
  const call = (op, d = {}) => { const r = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ op, ...d }) } })); return r; }, ok = (op, d) => { const r = call(op, d); assert.ok(r.ok, op + ': ' + r.error); return r.ok; };
  return { ctx, props, cache, mail, files, sheets, call, ok };
}
function ready() { const g = google(); g.ctx.start(); const { token } = g.ok('setup', { code: g.props.code, password: 'long enough', seed: SEED }); g.a = (op, d) => g.ok(op, { ...d, token }); g.token = token; return g; }
const calm = g => { for (const k in g.cache) delete g.cache[k]; return g; }; // forget the counted tries
const who = { name: 'Bilal Khan', phone: '+92 300 1112223', city: 'Lahore', address: 'House 4, Street 9, Johar Town', way: 'deliver', pay: 'cod' }, item = [{ id: 'laptop-19v-3-42a', qty: 2 }];
const price = (g, id, x) => { const p = g.a('all').products.find(p => p.id === id); return g.a('save', { kind: 'products', id, data: { ...p, ...x, stockWas: p.stock } }); };

test('setup needs the code, happens once, and signs in', () => {
  const g = google(); g.ctx.start(); assert.match(g.props.code, /^\d{8}$/); assert.equal(g.sheets['Start here'].g[1][1], g.props.code);
  assert.match(g.call('setup', { code: '1', password: 'long enough' }).error, /setup code/); const c = g.props.code;
  assert.ok(g.ok('setup', { code: c, password: 'long enough', seed: SEED }).token); assert.ok(g.call('setup', { code: c, password: 'another one' }).error);
  assert.equal(g.sheets['Start here'].g[1][1], 'Used'); assert.ok(!JSON.stringify(g.props).includes('long enough'));
  assert.equal(g.call('login', { password: 'wrong' }).field, 'password'); assert.ok(g.ok('login', { password: 'long enough' }).token);
});
test('every owner action needs a session', () => { const g = ready(); for (const op of ['all', 'save', 'del', 'status', 'amounts', 'pay', 'unpay', 'upload', 'password', 'logout']) for (const token of [undefined, 'x', '__proto__']) assert.equal(g.call(op, { token }).code, 'signin', op); assert.ok(g.call('constructor').error); });
test('login stops after many wrong tries', () => { const g = ready(); for (let i = 0; i < 10; i++) g.call('login', { password: 'no' + i }); assert.match(g.call('login', { password: 'long enough' }).error, /Too many/); });
test('changing the password signs other devices out', () => { const g = ready(); assert.ok(g.call('password', { token: g.token, old: 'no', password: 'brand new one' }).error); const t = g.a('password', { old: 'long enough', password: 'brand new one' }).token; assert.equal(g.call('all', { token: g.token }).code, 'signin'); assert.ok(g.ok('all', { token: t })); });
test('order without prices, then priced, paid, sent, tracked', () => {
  const g = ready(), o = g.ok('order', { ...who, items: item, key: 'key-one-1' });
  assert.match(o.id, /^GC-/); assert.equal(o.phone, '03001112223'); assert.equal(o.open, true); assert.equal(o.fee, null);
  assert.equal(g.ok('order', { ...who, items: item, key: 'key-one-1' }).id, o.id); assert.equal(g.a('all').orders.length, 1); assert.equal(g.mail.length, 1); assert.match(g.mail[0][0] + g.mail[0][1], new RegExp(o.id));
  assert.match(g.call('pay', { token: g.token, id: o.id, amount: 10, way: 'cod' }).error, /missing prices/);
  let x = g.a('amounts', { id: o.id, prices: ['2500'], fee: '250', extra: '100' }); assert.equal(x.total, 5150);
  assert.ok(g.call('pay', { token: g.token, id: o.id, amount: 6000, way: 'cod' }).error); x = g.a('pay', { id: o.id, amount: 5150, way: 'cod' }); assert.equal(x.due, 0);
  g.a('status', { id: o.id, status: 'shipped', courier: { name: 'TCS', no: '779', url: 'javascript:alert(1)' } });
  const t = g.ok('track', { no: o.id.toLowerCase().replace('-', ' '), phone: '0300-1112223' }); assert.equal(t.status, 'shipped'); assert.equal(t.courier.no, '779'); assert.equal(t.courier.url, ''); assert.ok(!('key' in t) && !('payments' in t)); assert.ok(!JSON.stringify(t).includes('cost'));
  assert.equal(g.call('track', { no: o.id.toLowerCase().replace('-', ' '), phone: '03009999999' }).code, 'none');
  assert.equal(g.a('unpay', { id: o.id, n: 0 }).due, 5150);
});
test('track stops guessing', () => { const g = ready(); const o = g.ok('order', { ...who, items: item }); let r; for (let i = 0; i < 13; i++) r = g.call('track', { no: o.id.toLowerCase().replace('-', ' '), phone: '0300123456' + i % 10 }); assert.match(r.error, /Too many/); });
test('the price comes from the shop, never from the customer', () => { const g = ready(); price(g, item[0].id, { price: 3000, disc: 10 }); const o = g.ok('order', { ...who, items: [{ ...item[0], price: 1 }], fee: 0, disc: 999 }); assert.equal(o.sub, 5400); assert.equal(o.saved, 600); assert.equal(o.disc, 0); });
test('delivery charge, free delivery and collecting', () => {
  const g = ready(); price(g, item[0].id, { price: 1000 }); g.a('save', { kind: 'settings', data: { deliveryFee: 300, freeOver: 3000 } });
  assert.equal(g.ok('order', { ...who, items: item }).total, 2300); assert.equal(g.ok('order', { ...who, items: [{ id: item[0].id, qty: 3 }] }).total, 3000);
  const p = g.ok('order', { name: 'Sana Ali', phone: '03211234567', way: 'pickup', pay: 'shop', items: item }); assert.equal(p.total, 2000); assert.equal(p.address, '');
  assert.equal(g.call('order', { ...who, way: 'pickup', pay: 'cod', items: item }).field, 'pay'); assert.ok(g.call('status', { token: g.token, id: p.id, status: 'shipped' }).error);
});
test('stock goes down, comes back on cancel, and never sells twice', () => {
  const g = ready(), st = () => g.a('all').products.find(p => p.id === item[0].id).stock; price(g, item[0].id, { stock: 3 });
  const o = g.ok('order', { ...who, items: item }); assert.equal(st(), 1); assert.match(g.call('order', { ...who, items: item }).error, /Only 1 left/); assert.match(g.call('order', { ...who, items: [{ id: item[0].id, qty: 1 }, { id: item[0].id, qty: 1 }] }).error, /Only 1 left/);
  g.a('status', { id: o.id, status: 'cancelled' }); assert.equal(st(), 3); g.a('status', { id: o.id, status: 'cancelled' }); assert.equal(st(), 3); g.a('status', { id: o.id, status: 'new' }); assert.equal(st(), 1);
});
test('discount codes', () => {
  const g = ready(); price(g, item[0].id, { price: 1000 }); g.a('save', { kind: 'coupons', id: 'EID10', data: { type: 'percent', value: 10, min: 1500, active: true } });
  assert.equal(g.ok('coupon', { code: 'eid10', items: item }).disc, 200); assert.match(g.call('coupon', { code: 'EID10', items: [{ id: item[0].id, qty: 1 }] }).error, /1,500/); assert.equal(g.call('coupon', { code: 'NOPE', items: item }).field, 'coupon');
  assert.equal(g.ok('order', { ...who, items: item, coupon: 'EID10' }).total, 1800); assert.ok(g.call('save', { token: g.token, kind: 'coupons', id: 'EID10', fresh: true, data: { value: 5 } }).error);
});
test('bad details are refused with the box they belong to', () => {
  const g = ready(), f = x => g.call('order', { ...who, items: item, ...x }).field; assert.equal(f({ phone: '123' }), 'phone'); assert.equal(f({ name: 'A' }), 'name'); assert.equal(f({ city: '' }), 'city'); assert.equal(f({ address: 'x' }), 'address'); assert.equal(f({ pay: 'jazzcash' }), 'pay');
  for (const items of [[], null, [{ id: 'none', qty: 1 }], [{ id: item[0].id, qty: -1 }], [{ id: item[0].id, qty: 'x' }], [{ id: '__proto__', qty: 1 }]]) assert.ok(g.call('order', { ...who, items }).error);
  const s = (kind, data, id = 'new-one') => g.call('save', { token: g.token, kind, id, data }).field; assert.equal(s('products', { name: 'X', cat: 'none' }), 'cat'); assert.equal(s('products', { name: 'X', cat: 'laptop', price: -1 }), 'price'); assert.equal(s('products', { name: 'X', cat: 'laptop', price: 100, disc: 100, discType: 'fixed' }), 'disc'); assert.equal(s('settings', { phone: 'abc' }), 'phone'); assert.equal(s('settings', { pays: [{ id: 'jazzcash', on: true }] }), 'no-jazzcash');
});
test('formulas typed by a customer stay text in the Sheet', () => { const g = ready(); g.ok('order', { ...who, name: '=HYPERLINK("x")', items: item }); assert.equal(g.sheets.orders.g[1][3][0], "'"); });
test('reviews need a delivered order and the owner to show them', () => {
  const g = ready(), o = g.ok('order', { ...who, items: item }), r = { no: o.id, phone: who.phone, product: item[0].id, stars: 5, text: 'Works well' }; assert.match(g.call('review', r).error, /delivered/);
  g.a('status', { id: o.id, status: 'delivered' }); g.ok('review', r); assert.ok(g.call('review', { ...r, product: 'torch-6v' }).error); assert.equal(g.ok('shop').reviews.length, 0); g.a('save', { kind: 'reviews', id: o.id + '-' + item[0].id, data: { status: 'shown' } }); assert.deepEqual(Object.keys(g.ok('shop').reviews[0]).sort(), ['at', 'name', 'product', 'stars', 'text']);
});
test('screenshots stay private, product photos are public', () => { const g = ready(), o = g.ok('order', { ...who, items: item }), img = 'data:image/png;base64,iVBORw0KGgo='; g.ok('receipt', { no: o.id, phone: who.phone, img }); assert.equal(g.files[0].open, false); assert.ok(g.call('receipt', { no: o.id, phone: who.phone, img: 'data:text/html;base64,AAAA' }).error); assert.match(g.a('upload', { img }).url, /^https:\/\/lh3/); assert.equal(g.files[1].open, true); });
test('the public shop never shows cost, hidden items or account numbers', () => {
  const g = ready(); price(g, item[0].id, { cost: 777 }); price(g, 'torch-6v', { hidden: true }); g.a('save', { kind: 'settings', data: { pays: SEED.settings.pays.map(p => p.id === 'bank' ? { ...p, on: true, no: 'PK00TEST' } : p) } });
  const t = JSON.stringify(g.ok('shop')); assert.ok(!t.includes('777') && !t.includes('torch-6v') && !t.includes('PK00TEST')); assert.equal(g.ok('order', { ...who, pay: 'bank', items: item }).payInfo.no, 'PK00TEST'); assert.ok(g.call('order', { ...who, items: [{ id: 'torch-6v', qty: 1 }] }).error);
});
test('charger match rule', () => { const { fits } = google().ctx, b = { v: 19.5, a: 3.33, art: 'brick' }; assert.ok(fits(b, 19, 3)); assert.ok(!fits(b, 19, 3.42)); assert.ok(!fits(b, 18.5, 3)); assert.ok(!fits(b, 20, 3)); assert.ok(!fits({ v: 12, a: 5, art: 'smps' }, 12.5, 1)); assert.ok(!fits({ v: 48, a: null }, 48, 2)); });
test('every product on the list is sound', () => { const ids = new Set(); for (const p of seed.products) { assert.ok(!ids.has(p.id)); ids.add(p.id); assert.ok(seed.categories.some(c => c.id === p.cat)); assert.equal(p.price, null); if (p.v && p.w && p.a) assert.ok(Math.abs(p.v * p.a - p.w) / p.w < .03, p.id); } });
test('front page slides: owner edits, customers see only the shown ones', () => {
  const g = ready(); assert.equal(g.ok('shop').slides.length, 3); g.a('save', { kind: 'slides', id: 'led', data: { title: 'Sale', link: 'c-lights', ground: 'ink', hidden: true } }); assert.equal(g.ok('shop').slides.length, 2);
  assert.equal(g.call('save', { token: g.token, kind: 'slides', id: 'x', data: { title: 'A', link: 'javascript:alert(1)' } }).field, 'link'); assert.equal(g.call('save', { token: g.token, kind: 'slides', id: 'x', data: {} }).field, 'title'); g.a('del', { kind: 'slides', id: 'router' }); assert.equal(g.ok('shop').slides.length, 1);
});
test('front page calculators pick a safe size', () => {
  const ctx = vm.createContext({ console }); vm.runInContext(['core', 'draw', 'views'].map(f => fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n').replace(/^if \(typeof module.*$/gm, ''), ctx);
  ctx.X = SEED; vm.runInContext('S={settings:X.settings,categories:X.categories,products:X.products,slides:[],ends:X.ends,faults:X.faults,faqs:[],reviews:[]}', ctx); const led = (...a) => ctx.ledPick(...a);
  assert.equal(led(5, 9.6, 12).p.id, 'supply-12v-5a'); assert.equal(led(6, 9.6, 12).p.id, 'supply-12v-10a'); assert.equal(led(5, 9.6, 24).p.id, 'supply-24v-5a'); assert.equal(led(40, 19.2, 12).p, undefined);
  for (let m = 1; m <= 40; m++) for (const w of [4.8, 9.6, 14.4, 19.2]) for (const v of [12, 24]) { const r = led(m, w, v); if (r.p) { assert.ok(r.p.w >= m * w * 1.19); assert.equal(r.p.v, v); } }
  assert.equal(ctx.battTime(100, 10).h, 12); assert.equal(ctx.battTime(100, 10).strong, false); assert.equal(ctx.battTime(20, 10).strong, true);
  for (const e of SEED.ends) assert.ok(ctx.withEnd(e.id).length, e.id);
});
test('front page parts: owner changes them, bad ones are refused', () => {
  const g = ready(), t = g.token, bad = (kind, data) => g.call('save', { token: t, kind, id: 'n1', data }).field; assert.equal(g.ok('shop').ends.length, 15); assert.equal(g.ok('shop').faults.length, 5);
  assert.equal(bad('ends', {}), 'name'); assert.equal(bad('faults', { title: 'x' }), 'heading'); assert.equal(bad('faqs', { q: 'x' }), 'a'); assert.match(g.call('del', { token: t, kind: 'ends', id: 'c13' }).error, /use this end/);
  g.a('save', { kind: 'ends', id: 'new1', data: { name: 'Oval pin', group: 'pin', img: 'javascript:x' } }); const e = g.ok('shop').ends.find(e => e.id === 'new1'); assert.equal(e.name, 'Oval pin'); assert.equal(e.img, ''); g.a('del', { kind: 'ends', id: 'new1' });
  g.a('save', { kind: 'faqs', id: 'q1', data: { q: 'Warranty?', a: 'Ask us.' } }); assert.equal(g.ok('shop').faqs[0].q, 'Warranty?');
  g.a('save', { kind: 'settings', data: { sections: [{ id: 'calc', on: true, title: 'My tools' }, { id: 'calc', on: false }, { id: 'evil', on: true }, { id: 'spot', on: false }], ledWatts: '5, 10', ledSpare: 30, checks: [['A', 'B'], ['', 'x']] } });
  const s = g.ok('shop').settings; assert.deepEqual(s.sections.map(x => x.id), ['calc', 'spot']); assert.deepEqual(s.ledWatts, [5, 10]); assert.equal(s.ledSpare, 30); assert.deepEqual(s.checks, [['A', 'B']]); assert.equal(s.phone, SEED.settings.phone); assert.equal(g.call('save', { token: t, kind: 'settings', data: { ledWatts: 'abc' } }).field, 'ledWatts');
  const p = g.a('all').products.find(p => p.id === 'cable-computer-c13'); const x = g.a('save', { kind: 'products', id: p.id, data: { ...p, rows: [['Length', '1.5 m'], ['', 'no'], 'bad'] } }); assert.deepEqual(x.rows, [['Length', '1.5 m']]); assert.equal(x.imgs[0], 'photos/cable-c13.webp');
});
test('sections made by the owner', () => {
  const g = ready(), t = g.token, bad = d => g.call('save', { token: t, kind: 'rails', id: 'x1', data: d }).field; assert.equal(g.ok('shop').rails[0].id, 'leads');
  assert.equal(bad({}), 'title'); assert.equal(bad({ title: 'A', show: 'c-nope' }), 'show'); assert.equal(bad({ title: 'A', show: 'fav', link: 'javascript:x' }), 'link');
  g.a('save', { kind: 'rails', id: 'x1', data: { title: 'New ones', show: 'new', img: 'javascript:x' } }); assert.equal(g.ok('shop').rails.find(r => r.id === 'x1').img, '');
  g.a('save', { kind: 'settings', data: { sections: [{ id: 'r-x1', on: false }, { id: 'r-gone', on: true }, { id: 'pick', on: true }] } }); assert.deepEqual(g.ok('shop').settings.sections.map(x => x.id), ['r-x1', 'pick']);
  assert.match(g.call('del', { token: t, kind: 'categories', id: 'cables' }).error, /products/);
  g.a('save', { kind: 'categories', id: 'empty', data: { name: 'Empty', calc: 'evil' } }); assert.equal(g.a('all').categories.find(c => c.id === 'empty').calc, ''); g.a('save', { kind: 'rails', id: 'x2', data: { title: 'E', show: 'c-empty' } });
  assert.match(g.call('del', { token: t, kind: 'categories', id: 'empty' }).error, /section on the front page/); g.a('del', { kind: 'rails', id: 'x2' }); g.a('del', { kind: 'categories', id: 'empty' });
});
test('delivery location', () => {
  const g = ready(), o = (loc, x = {}) => calm(g).ok('order', { ...who, ...x, items: item, key: Math.random() + 'k', loc });
  assert.deepEqual({ ...o({ lat: '31.46971234', lng: 74.2728, how: 'gps' }).loc }, { lat: 31.469712, lng: 74.2728, how: 'gps' });
  for (const l of [undefined, null, {}, { lat: 'x', lng: 1 }, { lat: 91, lng: 1 }, { lat: 0, lng: 0 }, 'x']) assert.equal(o(l).loc, null);
  assert.equal(o({ lat: 31, lng: 74, how: '<b>' }).loc.how, 'rough'); assert.equal(o({ lat: 31, lng: 74, how: 'pin' }, { way: 'pickup', pay: 'shop' }).loc, null);
});
test('retail and bulk prices', () => {
  const g = ready(), id = 'laptop-19v-3-42a', bad = x => { const p = g.a('all').products.find(p => p.id === id); return g.call('save', { token: g.token, kind: 'products', id, data: { ...p, ...x } }).field; };
  assert.equal(bad({ price: 600, bulk: [{ min: 100, price: 600 }] }), 'bp-0'); assert.equal(bad({ bulk: [{ min: 100 }] }), 'bp-0'); assert.equal(bad({ bulk: [{ price: 5 }] }), 'bm-0'); assert.equal(bad({ bulk: [{ min: 1, price: 5 }] }), 'bm-0'); assert.equal(bad({ bulk: [{ min: 100, price: 400 }, { min: 200, price: 450 }] }), 'bp-1'); assert.equal(bad({ bulk: [{ min: 100, price: 400 }, { min: 100, price: 300 }] }), 'bm-1');
  price(g, id, { price: 600, bulk: [{ min: '200', price: '450' }, { min: 100, price: 500 }, {}] }); assert.deepEqual(g.a('all').products.find(p => p.id === id).bulk, [{ min: 100, price: 500 }, { min: 200, price: 450 }]);
  const o = qty => calm(g).ok('order', { ...who, items: [{ id, qty, price: 1 }], key: 'q' + qty }); assert.equal(o(1).sub, 600); assert.equal(o(99).sub, 59400); assert.equal(o(100).sub, 50000); assert.equal(o(100).items[0].bulk, true); assert.equal(o(250).sub, 112500); assert.equal(o(1000).sub, 450000);
  assert.ok(g.call('order', { ...who, items: [{ id, qty: 20001 }], key: 'zz' }).error);
  price(g, id, { disc: 20 }); assert.equal(o(101).items[0].price, 480); price(g, id, { price: null, disc: 0 }); const x = o(5); assert.equal(x.open, true); assert.equal(o(102).total, 51000);
  assert.match(g.mail.at(-1)[2], /Rs 500 each \(bulk\)/);
});
test('users have only the access the owner gives', () => {
  const g = ready(), bil = { id: 'Bilal', name: 'Bilal', password: 'bilal pass 1', can: ['orders', 'evil'], fresh: true }; assert.equal(g.call('saveuser', { token: g.token, ...bil, can: [] }).ok, undefined); assert.equal(g.call('saveuser', { token: g.token, ...bil, id: 'admin' }).field, 'id'); assert.equal(g.call('saveuser', { token: g.token, ...bil, password: 'short' }).field, 'password');
  assert.deepEqual([...g.a('saveuser', bil).can], ['orders']); assert.equal(g.call('saveuser', { token: g.token, ...bil }).field, 'id'); assert.ok(!JSON.stringify(g.props).includes('bilal pass')); assert.ok(!JSON.stringify(g.a('users')).match(/hash|salt/));
  price(g, 'laptop-19v-3-42a', { price: 600, cost: 333 }); const no = g.ok('order', { ...who, items: item, key: 'k' }).id;
  assert.equal(g.call('login', { user: 'bilal', password: 'nope' }).field, 'password'); assert.ok(g.call('login', { user: 'nobody', password: 'long enough' }).error); let t = g.ok('login', { user: ' BILAL ', password: 'bilal pass 1' }).token; const as = (op, d) => g.call(op, { ...d, token: t });
  const all = as('all').ok; assert.deepEqual([all.me.owner, all.me.can], [false, ['orders']]); assert.equal(all.orders.length, 1); assert.ok(!JSON.stringify(all).includes('333')); assert.ok(!JSON.stringify(as('status', { id: no, status: 'confirmed' }).ok).includes('333'));
  for (const [op, d] of [['save', { kind: 'products', id: 'x', data: {} }], ['save', { kind: 'settings', data: { phone: '03000000000' } }], ['save', { kind: 'users', id: 'x' }], ['save', { kind: 'orders', id: no }], ['del', { kind: 'categories', id: 'cables' }], ['users', {}], ['saveuser', { ...bil, id: 'me2' }], ['deluser', { id: 'bilal' }], ['upload', { img: 'x' }]]) assert.match(as(op, d).error, /does not have access/, op);
  g.a('saveuser', { id: 'bilal', name: 'Bilal', can: ['front', 'products'] }); assert.equal(as('all').ok.orders.length, 0); assert.match(as('status', { id: no, status: 'packed' }).error, /access/); assert.ok(as('save', { kind: 'settings', data: { ledSpare: 33, phone: '03000000000' } }).ok); const s = g.ok('shop').settings; assert.equal(s.ledSpare, 33); assert.equal(s.phone, SEED.settings.phone);
  const t2 = as('password', { old: 'bilal pass 1', password: 'bilal pass 2' }).ok.token; assert.equal(as('all').code, 'signin'); t = t2; assert.ok(as('all').ok); assert.ok(g.a('all').me.owner, 'owner stays signed in');
  g.a('saveuser', { id: 'bilal', name: 'Bilal', can: ['orders'], on: false }); assert.equal(as('all').code, 'signin'); assert.match(g.call('login', { user: 'bilal', password: 'bilal pass 2' }).error, /switched off/); g.a('deluser', { id: 'bilal' }); assert.equal(g.a('users').length, 0); assert.ok(g.ok('login', { user: 'admin', password: 'long enough' }).token);
});
test('attacks: other people\'s orders stay closed', () => {
  const g = ready(), a = g.ok('order', { ...who, items: item, key: 'same-key-1234' }); assert.match(a.id, /^GC-[2-9A-HJKMNP-Z]{7}$/); assert.equal(g.ok('order', { ...who, items: item, key: 'same-key-1234' }).id, a.id);
  assert.notEqual(g.ok('order', { ...who, phone: '03009998887', items: item, key: 'same-key-1234' }).id, a.id); assert.ok(g.call('order', { key: 'same-key-1234' }).error);
  let n = 0; while (n < 100 && !/Too many/.test(g.call('track', { no: 'GC-' + (1000 + n), phone: who.phone }).error)) n++; assert.ok(n <= 15, 'numbers for one phone: ' + n);
  calm(g); n = 0; while (n < 100 && !/Too many/.test(g.call('track', { no: a.id, phone: '0300' + (1000000 + n) }).error)) n++; assert.ok(n <= 12, 'phones for one number: ' + n);
});
test('attacks: guessing codes, broken requests, odd names', () => {
  const g = ready(); let n = 0; while (n < 200 && !/Too many/.test(g.call('coupon', { code: 'EID' + n, items: item }).error)) n++; assert.ok(n <= 60);
  for (let i = 0; i < 80; i++) g.call('order', {}); assert.ok(g.ok('order', { ...who, items: item, key: 'real' }).id, 'broken requests do not block a customer');
  for (const b of ['null', '[]', '1', '"x"', '{bad', '{"op":"__proto__"}', '{"op":["all"]}', '{"op":"constructor"}', '"' + 'x'.repeat(5e6) + '"']) assert.ok(JSON.parse(g.ctx.doPost({ postData: { contents: b } })).error, b.slice(0, 20));
  for (const [kind, id] of [['products', '__proto__'], ['constructor', 'x'], ['__proto__', 'x'], ['products', '../x'], ['orders', 'x']]) assert.ok(g.call('save', { token: g.token, kind, id, data: { name: 'x', cat: 'laptop' } }).error, kind + ' ' + id);
  for (const url of ['javascript:alert(1)', 'http://x.y', 'https://a"onerror=1']) assert.equal(g.a('save', { kind: 'settings', data: { ig: url } }).ig, '');
});
