# Geo Corner

## [Open the website](https://alira26-crypto.github.io/geo-corner/)

Online store for Geo Corner: power supplies and chargers, Al-Khalil Centre, 16 Hall Road, Lahore. The admin is at [/admin/](https://alira26-crypto.github.io/geo-corner/admin/).

## How it runs
- GitHub Pages serves `docs/`. There is no server to pay for.
- Until a Google Sheet is joined, an order opens in WhatsApp with all its details, and the admin holds changes on one device only.
- After a Sheet is joined, orders, tracking, prices, stock, payments, reviews and settings are shared by every device, and each order sends the owner an email. The steps are in admin, Connect. The code to paste is `backend/Code.gs`.
- The link of the joined Sheet goes in `docs/config.js`. It is not a secret: the admin password is checked inside the Sheet's script.

## Change something
Run `npm install` once. Edit `src/`, then run `node build.mjs` (it keeps `docs/config.js` and `docs/icons/`). For an own domain: `SITE=https://geocorner.pk node build.mjs`, and add the domain in GitHub, Settings, Pages.

| File | What it holds |
|---|---|
| `src/shop-data.mjs` | starting products, categories and settings |
| `src/core.js` | all rules for orders, prices, stock and tracking |
| `src/sheet.gs` | the Google Sheet side: storage, sign in, photos, email |
| `src/views.js`, `src/shop.js`, `src/style.css` | the shop |
| `src/admin.js`, `src/admin.css` | the admin |
| `src/draw.js` | product drawings, used until a photo is added |

## Front page
Every part comes from data and is edited in admin, Front page: order and names of the sections, own sections (`rails`: a product slider for any category, or words with a picture), slides, pins and cable ends with pictures, charger problems, questions. Products join a pin through the field "Its end". A category holds its own words for the match finder and the moving strip, and says which calculator uses it.

The pictures `pin-*`, `end-*` and `cable-*` in `src/photos` are computer made (Blender), not photos of stock. A photo added in admin takes their place.

## Delivery location
At checkout a customer can share the phone's location or pin the address on a map. The order then carries `loc` with `how`: `gps`, `pin` or `rough` (not checked by the customer). Without a pin, the order links a Google Maps search of the address. The map is Leaflet (BSD) with OpenStreetMap tiles. They are free for light use only (https://operations.osmfoundation.org/policies/tiles/), so a busy shop should move to a paid map. Addresses are not looked up by any service on the site.

## Prices and users
A product has a retail price and up to four bulk prices (`bulk: [{min, price}]`). `priceFor` in `src/core.js` picks the price for the number of pieces, in the browser and again in the Sheet's code.

The owner signs in as `admin`. In admin, Users, the owner adds people and ticks what each may use. Access is checked in the Sheet's code (`allowed` in `src/core.js`); users and password hashes are in the script's properties, not in the Sheet or in this repository.

## Security
- Every page carries a Content Security Policy (`csp` in `build.mjs`): only the site's own files run, and data can go only to the Sheet and the optional statistics. A new outside service must be added there.
- Order numbers are random, tracking needs the number and the phone, and tries are limited by both.
- `npm test` includes attack tests. Text from people always goes through `h()` before it becomes HTML.

## Tests
`node --test tests/*.mjs`

Never put customer records, backups or passwords in this repository. It is public.
