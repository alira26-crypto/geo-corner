// The starting list of the shop. No prices here: the owner adds them in admin, and until then
// the site says "Ask for price". Sizes are the common standard ones for each kind of device.
const off = id => ({ id, on: false, title: '', no: '', note: '', qr: '' });
export const settings = {
  name: 'Geo Corner', tagline: 'Power supplies and chargers', findText: 'Search 19V 3.42A, router, scooty', endPin: 'Charger pin', endCable: 'Power cable', phone: '+92 300 8881562', wa: '+92 300 8881562', email: '',
  address: 'Al-Khalil Centre, 16 Hall Road, Lahore', place: 'ChIJqeOAGTIbGTkRoDWjTdsYYtM', lat: 31.5636516, lng: 74.3183304,
  hours: [null, [10, 21], [10, 21], [10, 21], [10, 21], [10, 21], [10, 21]], // Sunday first
  announce: '', heroTitle: 'Match your old charger by its label', heroText: 'Turn it over and find the word OUTPUT. Put those two numbers here.',
  deliveryFee: null, freeOver: null, about: '', policy: '', ig: '', fb: '', tt: '', yt: '', wach: '', gaId: '', pixelId: '',
  sections: null, checks: null, ledWatts: [4.8, 9.6, 14.4, 19.2], ledSpare: 20, // null = the words that come with the site
  pays: [{ ...off('cod'), on: true }, { ...off('shop'), on: true }, off('jazzcash'), off('easypaisa'), off('raast'), off('bank')]
};
// Short buying help on each category page
const guides = Object.fromEntries(Object.entries({
  laptop: ['How to choose a laptop charger', 'Read the OUTPUT line on your old charger. Volts must be the same, amps the same or more, and the pin must match. Dell and HP chargers with a needle inside the tip are not the same as plain round ones, so compare the tip closely.'],
  internet: ['How to choose a router or ONT adapter', 'Most routers and fibre boxes need 12V, and some need 9V or 5V. The number is printed under the device. A higher voltage can damage it, while an adapter with more amps is safe.'],
  lights: ['How to choose an LED power supply', 'Multiply the length of the strip by its watts per metre and add a fifth. Choose a 12V supply for a 12V strip and a 24V supply for a 24V strip. Join strips longer than 5 metres in separate runs.'],
  battery: ['How to choose a battery charger', 'Match the charger to the battery voltage. For lead-acid batteries, a charging current of about a tenth to a quarter of the Ah is usual: 10A suits a 100 Ah battery.'],
  scooty: ['How to choose an electric scooty charger', 'Check the battery pack for 48V, 60V or 72V, and whether it is lead-acid or lithium. The two need different chargers. Then compare the shape of the plug, or send us a photo.'],
  torch: ['How to choose a torch charger', 'Look for the charging voltage on the torch or its old charger. A torch with one lithium cell charges at 4.2V, and many search lights use a 6V battery.'],
  cables: ['How to choose a power cable', 'Look at the socket on your device and match its shape: three flat slots for a computer, three round holes for most laptop chargers, two round holes for small devices. The amps printed on the cable must be the same as the device needs, or more. Never use a thin cable for a heater, iron or other large load.']
}).map(([k, [guideTitle, guide]]) => [k, { guideTitle, guide }]));
// Words for the match finder and the moving strip, and the calculator that uses the category
const says = { laptop: ['a laptop', 'laptop'], internet: ['a router or internet device', 'router'], lights: ['LED lights', 'LED', 'led'], battery: ['a battery', 'battery', 'batt'], scooty: ['an electric scooty', 'scooty'], torch: ['a torch', 'torch'], cables: ['a cable', 'cable'] };
export const categories = [
  ['laptop', 'Laptop chargers', 'brick', 'Matched by volts, amps and pin.'],
  ['internet', 'Internet device chargers', 'wall', 'For routers, fibre boxes, ONTs and access points.'],
  ['lights', 'Light power supplies', 'smps', 'For LED strips, signs and panels.'],
  ['battery', 'Battery chargers', 'clips', 'For car, UPS and solar batteries.'],
  ['scooty', 'Scooty chargers', 'scooty', 'For electric scooties and bikes.'],
  ['torch', 'Torch light chargers', 'torch', 'For rechargeable torches and search lights.'],
  ['cables', 'Power cables', 'cable', 'For computers, laptop chargers, monitors and UPS.']
].map(([id, name, art, text], sort) => ({ id, name, art, text, img: '', ...guides[id], ask: says[id][0], short: says[id][1], calc: says[id][2] || '', sort, hidden: false }));

// Photos live in src/photos and are copied to docs/photos by the build. Text for single products goes here too.
const shots = n => [1, 2, 3, 4].map(i => `photos/${n}-${i}.jpg`);
const more = {
  'adapter-12v-3-5a-110v-input': { imgs: shots('adapter-12v-3-5a'), desc: 'Output 12V 3.5A, 42W. The label says input 100 to 127V, so do not plug it straight into 220V mains. Use it with a 220V to 110V step-down converter. Ask us if you need help choosing one.' }
};
// Which picture in "Which end does your charger have?" a product belongs to
const endOf = {'5.5 x 2.5 mm round': 'e5525', '4.5 x 3.0 mm, blue tip': 'e4530', '7.4 x 5.0 mm with centre pin': 'e7450', 'Square slim tip': 'esquare', 'USB-C': 'eusbc', '4.0 x 1.35 mm round': 'e4013', '5.5 x 2.1 mm round': 'e5521', 'Screw terminals': 'escrew', 'Red and black clips': 'eclips', '3.5 x 1.35 mm round': 'e3513'};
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
// Power cables. Names and ratings follow IEC 60320.
const cable = (id, name, a, w, pin, fits, end, img, rows, featured) => ({ id, name, cat: 'cables', art: 'cable', v: null, a, w, pin, fits, desc: '', sku: '', price: null, disc: 0, discType: 'percent', cost: null, stock: null, featured: !!featured, hidden: false, imgs: [`photos/${img}.webp`], end, spot: false, rows, at: 1798540000000 });
const cables = [
  cable('cable-computer-c13', 'Computer power cable, 3 pin', 10, null, 'Three flat slots (C13) to 3 pin wall plug', 'Desktop computers, monitors, printers and UPS', 'c13', 'cable-c13', [['Voltage', 'Up to 250V'], ['Also called', 'C13 or CPU cable']], 1),
  cable('cable-laptop-c5', 'Laptop charger cable, 3 hole', 2.5, null, 'Three round holes (C5) to 3 pin wall plug', 'The wall side of most laptop chargers', 'c5', 'cable-c5', [['Voltage', 'Up to 250V'], ['Also called', 'C5, clover or Mickey Mouse cable']], 1),
  cable('cable-figure-8-c7', 'Tape lead, 2 hole', 2.5, null, 'Two round holes (C7) to 2 pin wall plug', 'Small adapters, printers, radios and some TVs', 'c7', 'cable-c7', [['Voltage', 'Up to 250V'], ['Also called', 'Figure 8, radio or C7 cable']], 1),
  cable('cable-ups-c14-c13', 'UPS and monitor cable, C14 to C13', 10, null, 'Three flat slots (C13) to three metal pins (C14)', 'Joining a computer or monitor to a UPS', 'c14', 'cable-c14', [['Voltage', 'Up to 250V'], ['Also called', 'Back to back cable']], 1),
  cable('cable-heavy-c19', 'Heavy power cable, 16A', 16, null, 'Large three slot end (C19) to 3 pin wall plug', 'Servers and large UPS', 'c19', 'cable-c19', [['Voltage', 'Up to 250V'], ['Also called', 'C19 cable']], 0),
  cable('cable-laptop-pin', 'Laptop charger pin cable, for repair', null, null, 'Tell us your pin', 'Replacing the broken wire and pin of a laptop charger', '', 'cable-pin', [['Other end', 'Open wires, to be soldered inside the charger']], 1),
  cable('cable-usb-c', 'USB-C to USB-C charging cable', 5, 100, 'USB-C on both ends', 'Laptops, tablets and phones that charge from USB-C', '', 'cable-usbc', [['Needs', 'A USB-C charger that gives enough watts']], 1)
].map((p, i) => ({ ...p, at: p.at - i * 1000 }));
export const products = list.map(([id, name, cat, art, v, a, w, pin, fits, featured], i) => ({ id, name, cat, art, v, a, w, pin, fits, desc: '', sku: '', price: null, disc: 0, discType: 'percent', cost: null, stock: null, featured: !!featured, hidden: false, imgs: [], end: endOf[pin] || '', spot: false, rows: [], at: 1798550000000 - i * 1000, ...more[id] })).concat(cables);

// Big slides on the front page. The match finder is always the first one.
export const slides = [
  ['led', 'Lights need the right power supply', '12V and 24V supplies for LED strips, signs and panels.', 'c-lights', 'See light power supplies', 'ink'],
  ['router', 'Router will not switch on?', 'Compare its adapter first. We list 5V, 9V and 12V.', 'c-internet', 'See internet device chargers', 'volt'],
  ['scooty', 'Charge your electric scooty', 'Chargers for 48V, 60V and 72V batteries.', 'c-scooty', 'See scooty chargers', 'alu']
].map(([id, title, text, link, label, ground], sort) => ({ id, title, text, link, label, ground, img: '', sort, hidden: false }));

// "Which end does your charger have?" The pencil in each picture shows the real size.
export const ends = [
  ['e7450', 'pin', 'Big round pin with a needle', '7.4 x 5.0 mm', 'Dell and older HP laptops. As thick as a pencil.', 'pin-74-50'],
  ['e5525', 'pin', 'Round pin, wide hole', '5.5 x 2.5 mm', 'Asus, Acer, Toshiba and Lenovo laptops', 'pin-55-25'],
  ['e5521', 'pin', 'Round pin, small hole', '5.5 x 2.1 mm', 'Routers, fibre boxes and cameras', 'pin-55-21'],
  ['e4530', 'pin', 'Blue tip with a needle', '4.5 x 3.0 mm', 'HP laptops from 2013 onwards', 'pin-45-30'],
  ['e4013', 'pin', 'Small round pin', '4.0 x 1.35 mm', 'Slim Asus laptops', 'pin-40-135'],
  ['e3513', 'pin', 'Smallest round pin', '3.5 x 1.35 mm', 'Torches and small devices. Half as thick as a pencil.', 'pin-35-135'],
  ['esquare', 'pin', 'Yellow square', 'Slim tip', 'Lenovo laptops', 'pin-square'],
  ['eusbc', 'pin', 'USB-C', 'Same both ways up', 'Newer laptops and phones', 'pin-usbc'],
  ['escrew', 'pin', 'Screws, no pin', 'Screw terminals', 'Power supplies for LED lights', 'pin-screw'],
  ['eclips', 'pin', 'Red and black clips', 'Battery clips', 'Car, UPS and solar batteries', 'pin-clips'],
  ['c13', 'cable', 'Three flat slots', 'C13', 'Computers, monitors and printers', 'end-c13'],
  ['c5', 'cable', 'Three round holes', 'C5', 'Laptop chargers', 'end-c5'],
  ['c7', 'cable', 'Tape lead, two round holes', 'C7', 'Small adapters, printers and radios', 'end-c7'],
  ['c14', 'cable', 'Three metal pins inside', 'C14', 'From a UPS to a computer or monitor', 'end-c14'],
  ['c19', 'cable', 'Large, with three slots', 'C19', 'Servers and large UPS', 'end-c19']
].map(([id, group, name, size, devices, img], sort) => ({ id, group, name, size, devices, img: `photos/${img}.webp`, sort, hidden: false }));

// Front page sections the owner makes: a slider of products, or a picture with words. More are added in admin.
export const rails = [{ id: 'leads', title: 'Power leads and cables', text: 'Tape leads, computer leads and laptop charger leads.', show: 'c-cables', link: 'c-cables', label: 'See all cables', img: '' }];

export const faults = [
  ['Nothing happens', 'r', 'Try another wall socket first', 'Still nothing, and no light on the charger? Then it has most likely failed and needs replacing. If its light is on, the pin or the cable is the likely fault.'],
  ['It charges only when I hold the cable', 'r', 'The wire is broken inside', 'This is usually close to the pin. Stop using it, because a loose wire can spark. Replace the charger.'],
  ['It gets very hot', 'r', 'Unplug it and let it cool', 'Warm is normal. Too hot to hold is not. A charger with too few amps runs hot, so compare its amps with the label on your device.'],
  ['The device says slow or not charging', 'a', 'Compare the watts', 'The charger may give fewer watts than the device needs. Look for the watts, or volts and amps, on the label of the device.'],
  ['It buzzes or smells burnt', 'r', 'Switch the socket off now', 'Unplug it and do not use it again, even if it still works. Bring it to the shop, or send us a photo of its label, and we will match a new one.']
].map(([title, led, heading, text], sort) => ({ id: 'f' + (sort + 1), title, led, heading, text, sort, hidden: false }));

// Extra questions for the help page. The usual ones about delivery and payment write themselves from Settings.
export const faqs = [];
