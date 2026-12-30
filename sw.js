/* Makes the game installable and playable without a network. Bump CACHE when files change shape. */
'use strict';

var CACHE = 'flappy-kiro-v2';

// Everything the game needs, so a second visit works offline.
var FILES = [
    './',
    'index.html',
    'manifest.webmanifest',
    'vendor/three.min.js',
    'src/i18n.js',
    'src/game.js',
    'src/records.js',
    'src/bird-masks.js',
    'src/fx.js',
    'src/theme.js',
    'src/menu.js',
    'src/render3d.js',
    'src/main.js',
    'assets/ghosty.png',
    'assets/jump.wav',
    'assets/game_over.wav',
    'assets/icons/icon-192.png',
    'assets/icons/icon-512.png',
    'assets/acciaieria/background_factory.png',
    'assets/acciaieria/bird_flap_01.png',
    'assets/acciaieria/bird_flap_02.png',
    'assets/acciaieria/bird_flap_03.png',
    'assets/acciaieria/bird_flap_04.png',
    'assets/acciaieria/cloud_large.png',
    'assets/acciaieria/cloud_small.png',
    'assets/acciaieria/collectible_star_glow.png',
    'assets/acciaieria/collectible_star.png',
    'assets/acciaieria/ground_tile.png',
    'assets/acciaieria/heart_01.png',
    'assets/acciaieria/heart_02.png',
    'assets/acciaieria/heart_03.png',
    'assets/acciaieria/obstacle_crane_bottom.png',
    'assets/acciaieria/obstacle_crane_top.png',
    'assets/acciaieria/pipe_hot_bottom.png',
    'assets/acciaieria/pipe_hot_top.png',
    'assets/acciaieria/pipe_steel_bottom.png',
    'assets/acciaieria/pipe_steel_top.png',
    'assets/acciaieria/sign_tomorrow.png',
    'assets/acciaieria/ui_game_over.png',
    'assets/acciaieria/ui_score.png'
];

// Code and pages: the network first, so a new version shows at once; the cache when offline.
// Pictures and sounds: the cache first, they rarely change.
function isCode(url) {
  return /\.(js|html|webmanifest)$/.test(url.pathname) || url.pathname.slice(-1) === '/';
}

if (typeof self !== 'undefined' && self.addEventListener) {
  self.addEventListener('install', function (event) {
    event.waitUntil(caches.open(CACHE).then(function (cache) {
      // one by one: a file that cannot be fetched must not stop the others
      return Promise.all(FILES.map(function (f) { return cache.add(f).catch(function () {}); }));
    }).then(function () { return self.skipWaiting(); }));
  });

  self.addEventListener('activate', function (event) {
    event.waitUntil(caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }));
  });

  self.addEventListener('fetch', function (event) {
    var req = event.request;
    if (req.method !== 'GET') return;
    var url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (isCode(url)) {
      event.respondWith(fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () { return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); }); }));
    } else {
      event.respondWith(caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
          return res;
        });
      }));
    }
  });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { CACHE: CACHE, FILES: FILES, isCode: isCode };