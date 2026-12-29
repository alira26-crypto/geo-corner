// The starting list of the shop. No prices here: the owner adds them in admin, and until then
// the site says "Ask for price". Sizes are the common standard ones for each kind of device.
const off = id => ({ id, on: false, title: '', no: '', note: '', qr: '' });
export const settings = {
  name: 'Geo Corner', tagline: 'Power supplies and chargers', phone: '+92 300 8881562', wa: '+92 300 8881562', email: '',
  address: 'Al-Khalil Centre, 16 Hall Road, Lahore', place: 'ChIJqeOAGTIbGTkRoDWjTdsYYtM', lat: 31.5636516, lng: 74.3183304,
  hours: [null, [10, 21], [10, 21], [10, 21], [10, 21], [10, 21], [10, 21]], // Sunday first
  announce: '', heroTitle: 'Match your old charger by its label', heroText: 'Turn it over and find the word OUTPUT. Put those two numbers here.',
  deliveryFee: null, freeOver: null, about: '', policy: '', ig: '', fb: '', tt: '', yt: '', wach: '', gaId: '', pixelId: '',
  pays: [{ ...off('cod'), on: true }, { ...off('shop'), on: true }, off('jazzcash'), off('easypaisa'), off('raast'), off('bank')]
};
export const categories = [
  ['laptop', 'Laptop chargers', 'brick', 'Matched by volts, amps and pin.'],
  ['internet', 'Internet device chargers', 'wall', 'For routers, fibre boxes, ONTs and access points.'],
  ['lights', 'Light power supplies', 'smps', 'For LED strips, signs and panels.'],
  ['battery', 'Battery chargers', 'clips', 'For car, UPS and solar batteries.'],
  ['scooty', 'Scooty chargers', 'scooty', 'For electric scooties and bikes.'],
  ['torch', 'Torch light chargers', 'torch', 'For rechargeable torches and search lights.']
].map(([id, name, art, text], sort) => ({ id, name, art, text, img: '', sort, hidden: false }));

// Photos live in src/photos and are copied to docs/photos by the build. Text for single products goes here too.
const shots = n => [1, 2, 3, 4].map(i => `https://alira26-crypto.github.io/geo-corner/photos/${n}-${i}.jpg`);
const more = {
  'adapter-12v-3-5a-110v-input': { imgs: shots('adapter-12v-3-5a'), desc: 'Output 12V 3.5A, 42W. The label says input 100 to 127V, so do not plug it straight into 220V mains. Use it with a 220V to 110V step-down converter. Ask us if you need help choosing one.' }
};
const list = [
  // id, name, cat, art, volts, amps, watts, pin, fits, featured
  ['laptop-19v-3-42a', 'Laptop charger 19V 3.42A', 'laptop', 'brick', 19, 3.42, 65, '5.5 x 2.5 mm round', 'Many Acer, Asus and Toshiba laptops', 1],
  ['laptop-19-5v-3-33a-blue-pin', 'Laptop charger 19.5V 3.33A, blue pin', 'laptop', 'brick', 19.5, 3.33, 65, '4.5 x 3.0 mm, blue tip', 'Many HP laptops from 2013 onwards', 1],
  ['laptop-18-5v-3-5a', 'Laptop charger 18.5V 3.5A', 'laptop', 'brick', 18.5, 3.5, 65, '7.4 x 5.0 mm with centre pin', 'Many older HP laptops', 0],
  ['laptop-19-5v-3-34a', 'Laptop charger 19.5V 3.34A', 'laptop', 'brick', 19.5, 3.34, 65, '7.4 x 5.0 mm with centre pin', 'Many Dell laptops', 0],
  ['laptop-19-5v-4-62a', 'Laptop charger 19.5V 4.62A', 'laptop', 'brick', 19.5, 4.62, 90, '7.4 x 5.0 mm with centre pin', 'Many Dell laptops that need 90W', 1],
  ['laptop-20v-3-25a-square', 'Laptop charger 20V 3.25A, square pin', 'laptop', 'brick', 20, 3.25, 65, 'Square slim tip', 'Many Lenovo ThinkPad laptops', 0],
  ['laptop-20v-3-25a-usb-c', 'Laptop charger 20V 3.25A, USB-C', 'laptop', 'brick', 20, 3.25, 65, 'USB-C', 'Laptops that charge from USB-C', 1],
  ['laptop-19v-2-37a', 'Laptop charger 19V 2.37A', 'laptop', 'brick', 19, 2.37, 45, '4.0 x 1.35 mm round', 'Many slim Asus laptops', 0],
  ['adapter-12v-1a', 'Router adapter 12V 1A', 'internet', 'wall', 12, 1, 12, '5.5 x 2.1 mm round', 'Routers, fibre boxes and ONTs marked 12V', 1],
  ['adapter-12v-2a', 'Router adapter 12V 2A', 'internet', 'wall', 12, 2, 24, '5.5 x 2.1 mm round', 'Larger routers and cameras marked 12V', 1],
  ['adapter-12v-3-5a-110v-input', 'Router adapter 12V 3.5A, 110V input', 'internet', 'wall', 12, 3.5, 42, 'Round pin, US 2-pin wall plug', 'Routers and fibre boxes marked 12V, up to 3.5A. Input 100 to 127V only', 1],
  ['adapter-9v-1a', 'Router adapter 9V 1A', 'internet', 'wall', 9, 1, 9, '5.5 x 2.1 mm round', 'Routers and modems marked 9V', 0],
  ['adapter-5v-2a', 'Adapter 5V 2A', 'internet', 'wall', 5, 2, 10, '5.5 x 2.1 mm round', 'TV boxes, switches and devices marked 5V', 0],
  ['supply-12v-5a', 'LED power supply 12V 5A', 'lights', 'smps', 12, 5, 60, 'Screw terminals', '12V LED strips up to 60W', 1],
  ['supply-12v-10a', 'LED power supply 12V 10A', 'lights', 'smps', 12, 10, 120, 'Screw terminals', '12V LED strips and signs up to 120W', 1],
  ['supply-12v-16-7a', 'LED power supply 12V 16.7A', 'lights', 'smps', 12, 16.7, 200, 'Screw terminals', '12V LED strips and signs up to 200W', 0],
  ['supply-12v-33a', 'LED power supply 12V 33A', 'lights', 'smps', 12, 33, 400, 'Screw terminals', 'Large 12V signs up to 400W', 0],
  ['supply-24v-5a', 'LED power supply 24V 5A', 'lights', 'smps', 24, 5, 120, 'Screw terminals', '24V LED strips up to 120W', 0],
  ['battery-12v-6a', 'Battery charger 12V 6A', 'battery', 'clips', 12, 6, null, 'Red and black clips', '12V car, UPS and solar batteries', 1],
  ['battery-12v-10a', 'Battery charger 12V 10A', 'battery', 'clips', 12, 10, null, 'Red and black clips', 'Larger 12V UPS and solar batteries', 0],
  ['scooty-48v', 'Scooty charger for 48V battery', 'scooty', 'scooty', 48, null, null, 'Tell us the shape of your plug', 'Electric scooties with a 48V battery pack', 1],
  ['scooty-60v', 'Scooty charger for 60V battery', 'scooty', 'scooty', 60, null, null, 'Tell us the shape of your plug', 'Electric scooties with a 60V battery pack', 1],
  ['scooty-72v', 'Scooty charger for 72V battery', 'scooty', 'scooty', 72, null, null, 'Tell us the shape of your plug', 'Electric scooties and bikes with a 72V battery pack', 0],
  ['torch-4-2v', 'Torch charger 4.2V 1A', 'torch', 'torch', 4.2, 1, null, '3.5 x 1.35 mm round', 'Torches with one lithium cell', 1],
  ['torch-6v', 'Torch charger 6V 0.5A', 'torch', 'torch', 6, 0.5, null, '3.5 x 1.35 mm round', 'Search lights with a 6V battery', 0]
];
export const products = list.map(([id, name, cat, art, v, a, w, pin, fits, featured], i) => ({ id, name, cat, art, v, a, w, pin, fits, desc: '', sku: '', price: null, disc: 0, discType: 'percent', cost: null, stock: null, featured: !!featured, hidden: false, imgs: [], at: 1798550000000 - i * 1000, ...more[id] }));

// Big slides on the front page. The match finder is always the first one.
export const slides = [
  ['led', 'Lights need the right power supply', '12V and 24V supplies for LED strips, signs and panels.', 'c-lights', 'See light power supplies', 'ink'],
  ['router', 'Router will not switch on?', 'Compare its adapter first. We list 5V, 9V and 12V.', 'c-internet', 'See internet device chargers', 'volt'],
  ['scooty', 'Charge your electric scooty', 'Chargers for 48V, 60V and 72V batteries.', 'c-scooty', 'See scooty chargers', 'alu']
].map(([id, title, text, link, label, ground], sort) => ({ id, title, text, link, label, ground, img: '', sort, hidden: false }));
