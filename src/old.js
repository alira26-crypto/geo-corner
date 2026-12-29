// Small additions for phones with an older browser.
if (!Object.hasOwn) Object.hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
if (!Array.prototype.at) Array.prototype.at = function (n) { return this[n < 0 ? this.length + n : n]; };
if (!Object.fromEntries) Object.fromEntries = function (l) { var o = {}; Array.from(l).forEach(function (e) { o[e[0]] = e[1]; }); return o; };
if (!window.CSS || !CSS.escape) (window.CSS = window.CSS || {}).escape = function (v) { return String(v).replace(/[^\w-]/g, '\\$&'); };
