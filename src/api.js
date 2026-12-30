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
  now: () => Date.now(), auth: () => ({ owner: true }), users: () => [], saveUser() { throw Bad('Users can be added once a Google Sheet is joined.'); }, delUser: () => ({}), save: d => d, notify() {}, limit() {},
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
