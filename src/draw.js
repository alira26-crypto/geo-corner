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
    cable: function () {
      return '<ellipse cx="200" cy="138" rx="118" ry="62" fill="none" stroke="' + C.cord + '" stroke-width="13"/><ellipse cx="202" cy="150" rx="112" ry="58" fill="none" stroke="' + C.edge + '" stroke-width="11"/>' + cord('M112 190C96 230 122 240 116 262', 13) + cord('M292 186C310 226 286 236 288 258', 13) + '<path d="M88 262h56l10 14v62H78v-62z" fill="' + C.case + '"/><path d="M92 304h9v20h-9zM131 304h9v20h-9zM111 294h10v20h-10z" fill="#050506"/><rect x="248" y="256" width="80" height="52" rx="14" fill="' + C.case + '"/><path d="M262 308v32M314 308v32M288 308v44" stroke="#d6aa5a" stroke-width="11" stroke-linecap="round"/>';
    },
    torch: function (p) {
      return cord('M150 236C146 330 236 362 268 300', 7) + '<g transform="rotate(-24 270 210)"><path d="M232 78h84l-14 52h-56z" fill="' + C.top + '"/><rect x="228" y="62" width="92" height="20" rx="6" fill="' + C.edge + '"/><rect x="235" y="54" width="78" height="10" rx="5" fill="#ffe58a"/><rect x="248" y="128" width="52" height="196" rx="9" fill="' + C.case + '"/><path d="M256 206h36M256 218h36M256 230h36M256 242h36M256 254h36" stroke="' + C.edge + '" stroke-width="4"/><rect x="263" y="150" width="22" height="30" rx="8" fill="#e3262e"/><rect x="250" y="322" width="48" height="12" rx="5" fill="' + C.edge + '"/></g>'
        + '<rect x="104" y="62" width="13" height="46" rx="6" fill="' + C.metal + '"/><rect x="168" y="62" width="13" height="46" rx="6" fill="' + C.metal + '"/><rect x="72" y="104" width="142" height="134" rx="14" fill="' + C.edge + '"/><rect x="72" y="100" width="142" height="132" rx="14" fill="' + C.case + '"/>' + label(82, 124, 122, p) + led(143, 210);
    }
  };
  return { kinds: { brick: 'Laptop charger', wall: 'Plug adapter', smps: 'Metal power supply', clips: 'Battery charger with clips', scooty: 'Scooty charger', torch: 'Torch charger', cable: 'Power cable' }, svg: function (p, title) { return '<svg class="art" viewBox="0 0 400 400" role="img" aria-label="' + esc(title || p.name) + '">' + (T[p.art] || T.wall)(p) + '</svg>'; } };
})();
if (typeof module !== 'undefined') module.exports = { Art: Art, esc: esc };
