// Builds the website into docs/ (what GitHub Pages serves) and the Google Sheet code into backend/Code.gs.
//   node build.mjs            for https://alira26-crypto.github.io/geo-corner/
//   SITE=https://geocorner.pk node build.mjs   for an own domain
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto';
import { transformSync } from 'esbuild';
import * as data from './src/shop-data.mjs';
const SITE = (process.env.SITE || 'https://alira26-crypto.github.io/geo-corner').replace(/\/$/, ''), base = new URL(SITE + '/').pathname, out = new URL('./docs/', import.meta.url), rd = f => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8');
const DATA = { settings: data.settings, categories: data.categories, products: data.products, slides: data.slides, ends: data.ends, faults: data.faults, faqs: data.faqs, rails: data.rails };
for (const f of fs.existsSync(out) ? fs.readdirSync(out) : []) if (!['config.js', 'CNAME', 'icons'].includes(f)) fs.rmSync(new URL(f, out), { recursive: true });
const w = (f, t) => { const u = new URL(f, out); fs.mkdirSync(new URL('./', u), { recursive: true }); fs.writeFileSync(u, t); };
if (!fs.existsSync(new URL('config.js', out))) w('config.js', "// Paste the web app link of your Google Sheet between the quotes. Admin, Connect explains how.\nwindow.CONF = { api: '' };\n");
const js = ['old.js', 'core.js', 'draw.js', 'views.js', 'api.js', 'shop.js'].map(rd).join('\n').replace(/^if \(typeof module.*$/gm, '');
const v = crypto.createHash('sha1').update(js + rd('style.css') + rd('admin.js') + rd('admin.css') + JSON.stringify(DATA)).digest('hex').slice(0, 8);
// Written for browsers from 2018 on, so older phones run it too.
const min = (t, loader) => transformSync(t, { loader, minify: true, charset: 'utf8', target: ['chrome70', 'safari13', 'firefox72'], supported: { destructuring: true }, logLevel: 'error' }).code;
w('static/shop.js', min(js, 'js')); w('static/style.css', min(rd('style.css'), 'css')); w('static/admin.js', min(rd('admin.js'), 'js')); w('static/admin.css', min(rd('admin.css'), 'css')); w('static/data.js', 'window.DATA=' + JSON.stringify(DATA) + ';');
fs.cpSync(new URL('./src/photos', import.meta.url), new URL('photos', out), { recursive: true });
for (const x of ['leaflet.js', 'leaflet.css']) w('static/' + x, fs.readFileSync(new URL('./node_modules/leaflet/dist/' + x, import.meta.url), 'utf8').replace(/\n\/\/# sourceMappingURL.*$/m, '')); // the map at checkout, loaded only when asked for
fs.copyFileSync(new URL('./src/archivo.woff2', import.meta.url), new URL('static/archivo.woff2', out));
const gs = '// Geo Corner, code for Google Apps Script. Built from src/core.js and src/sheet.gs: change those, then run node build.mjs.\n' + rd('core.js').replace(/^if \(typeof module.*$/gm, '') + '\n' + rd('sheet.gs');
fs.writeFileSync(new URL('./backend/Code.gs', import.meta.url), gs); w('static/sheet-code.txt', gs);

// The same page code writes the first view of every page, so Google and slow phones get real text.
const ctx = vm.createContext({ console }); vm.runInContext(['core.js', 'draw.js', 'views.js'].map(rd).join('\n').replace(/^if \(typeof module.*$/gm, ''), ctx);
ctx.DATA = JSON.parse(JSON.stringify(DATA)); ctx.base = base; ctx.origin = new URL(SITE).origin;
vm.runInContext("BASE=base;ORIGIN=origin;S={settings:DATA.settings,categories:DATA.categories,products:DATA.products,slides:DATA.slides,ends:DATA.ends,faults:DATA.faults,faqs:DATA.faqs,rails:DATA.rails,reviews:[]};S.settings.pays=S.settings.pays.filter(p=>p.on);DATA.categories.forEach(c=>KNOWN['c-'+c.id]=1);DATA.products.forEach(p=>KNOWN['p-'+p.id]=1);", ctx);
const e = ctx.esc, s = data.settings, days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], abs = r => ctx.ORIGIN + ctx.u(r);
const store = { '@context': 'https://schema.org', '@type': 'ElectronicsStore', '@id': SITE + '/#shop', name: s.name, description: 'Chargers and power supplies for laptops, routers, LED lights, batteries, electric scooties and torches.', url: SITE + '/', image: SITE + '/icons/share.png', logo: SITE + '/icons/512.png', telephone: s.phone, address: { '@type': 'PostalAddress', streetAddress: 'Al-Khalil Centre, 16 Hall Road', addressLocality: 'Lahore', addressRegion: 'Punjab', postalCode: '54000', addressCountry: 'PK' }, geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng }, hasMap: 'https://www.google.com/maps/place/?q=place_id:' + s.place, openingHoursSpecification: s.hours.map((h, i) => h && { '@type': 'OpeningHoursSpecification', dayOfWeek: days[i], opens: String(h[0]).padStart(2, '0') + ':00', closes: String(h[1]).padStart(2, '0') + ':00' }).filter(Boolean) };
// The browser may run only our own files. The admin is stricter still: no statistics scripts. Another site cannot show our pages inside its own.
const boot = `window.ROOT=${JSON.stringify(base)};window.V_="${v}";if(self!==top){document.documentElement.hidden=true;try{top.location=self.location.href}catch(e){}}`, bootHash = crypto.createHash('sha256').update(boot).digest('base64');
const csp = r => { const st = r !== 'admin'; return [`default-src 'none'`, `script-src 'self' 'sha256-${bootHash}'${st ? ' https://www.googletagmanager.com https://connect.facebook.net' : ''}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob: https:`, `font-src 'self'`, `connect-src 'self' https://script.google.com https://script.googleusercontent.com${st ? ' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.facebook.com' : ''}`, st ? `frame-src https://maps.google.com https://www.google.com` : `frame-src 'none'`, `manifest-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`].join('; '); };
const page = (r, { desc, ld = [], noindex }) => {
  const title = ctx.titleOf(r), url = r === 'lost' ? '' : abs(r), body = r === 'admin' ? '' : ctx.header(r) + `<main id="main" tabindex="-1">${ctx.viewOf(r)}</main>` + ctx.footer();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp(r)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${e(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${e(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="Geo Corner"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${SITE}/icons/share.png">${url ? `<meta property="og:url" content="${url}">` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffc800">
<link rel="icon" href="${base}icons/64.png"><link rel="apple-touch-icon" href="${base}icons/180.png"><link rel="manifest" href="${base}manifest.webmanifest">
<link rel="preload" href="${base}static/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}static/style.css?${v}">
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<div id="app">${body}</div><div id="layer"></div><div id="toast" role="status" aria-live="polite"></div>
<script>${boot}</script>
<script src="${base}config.js" defer></script><script src="${base}static/data.js?${v}" defer></script><script src="${base}static/shop.js?${v}" defer></script>
</body>
</html>
`; };
const crumbs = (...l) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: l.map(([name, r], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(r) })) });
const pages = { home: { desc: 'Laptop, router, LED, battery, scooty and torch chargers at Geo Corner, Al-Khalil Centre, 16 Hall Road, Lahore. Match your old charger by volts and amps, order online and track it.', ld: [store] }, shop: { desc: 'All chargers and power supplies at Geo Corner, Hall Road, Lahore. Filter by volts and amps.', ld: [crumbs(['Home', 'home'], ['All chargers', 'shop'])] }, help: { desc: 'How to order from Geo Corner, delivery, payment, opening hours, map and phone number.', ld: [store] }, track: { desc: 'Track your Geo Corner order with your order number and mobile number.' }, saved: { desc: 'Chargers you saved.', noindex: 1 }, checkout: { desc: 'Checkout.', noindex: 1 }, done: { desc: 'Your order.', noindex: 1 }, admin: { desc: 'Shop admin.', noindex: 1 }, lost: { desc: 'Page not found.', noindex: 1 } };
for (const c of DATA.categories) pages['c-' + c.id] = { desc: `${c.name} at Geo Corner, Hall Road, Lahore. ${c.text} Order online or visit the shop.`, ld: [crumbs(['Home', 'home'], [c.name, 'c-' + c.id]), { '@context': 'https://schema.org', '@type': 'ItemList', name: c.name, itemListElement: DATA.products.filter(p => p.cat === c.id).map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: abs('p-' + p.id) })) }] };
for (const p of DATA.products) { const c = DATA.categories.find(c => c.id === p.cat), pr = ctx.priceOf(p)[0]; pages['p-' + p.id] = { desc: `${p.name}. ${p.fits}. Pin: ${p.pin}. Order online from Geo Corner, Hall Road, Lahore.`, ld: [crumbs(['Home', 'home'], [c.name, 'c-' + c.id], [p.name, 'p-' + p.id]), ...(pr == null ? [] : [{ '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.fits, category: c.name, image: p.imgs[0] ? (/^https/.test(p.imgs[0]) ? '' : SITE + '/') + p.imgs[0] : SITE + '/icons/share.png', offers: { '@type': 'Offer', price: pr, priceCurrency: 'PKR', url: abs('p-' + p.id), availability: 'https://schema.org/InStock', seller: { '@id': SITE + '/#shop' } } }])] }; }
for (const r in pages) { const m = /^([cp])-(.+)$/.exec(r); w(r === 'home' ? 'index.html' : r === 'lost' ? '404.html' : (m ? m[1] + '/' + m[2] : r) + '/index.html', page(r, pages[r])); }
for (const k of ['p', 'c']) w(k + '/index.html', page('shop', { desc: 'Chargers at Geo Corner.', noindex: 1 })); // products added later in admin open at /p/?id=
w('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + Object.keys(pages).filter(r => !pages[r].noindex).map(r => `<url><loc>${abs(r)}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>`).join('\n') + '\n</urlset>\n');
w('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`); w('.nojekyll', '');
w('manifest.webmanifest', JSON.stringify({ name: 'Geo Corner', short_name: 'Geo Corner', start_url: base, scope: base, display: 'standalone', background_color: '#ffc800', theme_color: '#ffc800', icons: [192, 512].map(n => ({ src: `${base}icons/${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) }));
console.log(Object.keys(pages).length, 'pages, version', v);
