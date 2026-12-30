'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const sw = require('../sw.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function pngSize(file) {
  const b = fs.readFileSync(file);
  assert.strictEqual(b.toString('latin1', 1, 4), 'PNG', file + ' is a PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

test('PWA1 every file the service worker keeps exists', () => {
  sw.FILES.filter((f) => f !== './').forEach((f) => assert.ok(fs.existsSync(path.join(root, f)), f));
  assert.strictEqual(new Set(sw.FILES).size, sw.FILES.length, 'no file twice');
});

test('PWA2 the service worker keeps every script of the page and every picture of Acciaieria', () => {
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 9);
  scripts.forEach((s) => assert.ok(sw.FILES.includes(s), s + ' is kept for offline use'));
  fs.readdirSync(path.join(root, 'assets', 'acciaieria')).forEach((f) => {
    assert.ok(sw.FILES.includes('assets/acciaieria/' + f), f + ' is kept for offline use');
  });
  ['assets/ghosty.png', 'assets/jump.wav', 'assets/game_over.wav', 'index.html', 'manifest.webmanifest'].forEach((f) => assert.ok(sw.FILES.includes(f), f));
});

test('PWA3 code is fetched from the network first, pictures and sounds from the cache first', () => {
  const u = (p) => new URL('https://example.org' + p);
  assert.strictEqual(sw.isCode(u('/aidlc-workshop/')), true);
  assert.strictEqual(sw.isCode(u('/aidlc-workshop/index.html')), true);
  assert.strictEqual(sw.isCode(u('/aidlc-workshop/src/main.js')), true);
  assert.strictEqual(sw.isCode(u('/aidlc-workshop/assets/ghosty.png')), false);
  assert.strictEqual(sw.isCode(u('/aidlc-workshop/assets/jump.wav')), false);
});

test('PWA4 the manifest names the app, opens full screen, and its icons exist with the stated sizes', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(m.name, 'Flappy Kiro');
  assert.strictEqual(m.display, 'standalone');
  assert.ok(m.start_url && m.icons.length >= 2);
  m.icons.forEach((i) => {
    const size = pngSize(path.join(root, i.src));
    assert.strictEqual(i.sizes, size.w + 'x' + size.h, i.src);
    assert.strictEqual(size.w, size.h);
  });
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'));
});

test('PWA5 the page links the manifest and icons and has a preview for chats and social networks', () => {
  assert.ok(html.includes('rel="manifest" href="manifest.webmanifest"'));
  assert.ok(/name="theme-color"/.test(html));
  assert.ok(/rel="apple-touch-icon"/.test(html));
  const og = (k) => (html.match(new RegExp('property="og:' + k + '" content="([^"]+)"')) || [])[1];
  assert.strictEqual(og('title'), 'Flappy Kiro');
  assert.ok(og('description'));
  assert.ok(/^https:\/\//.test(og('image')), 'the preview picture has a full address');
  assert.ok(og('image').endsWith('/assets/preview.png'));
  const size = pngSize(path.join(root, 'assets', 'preview.png'));
  assert.deepStrictEqual(size, { w: 1200, h: 630 });
});

test('PWA6 the worker is registered only where the browser allows it', () => {
  const src = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(/serviceWorker\.register\('sw\.js'\)/.test(src));
  assert.ok(/\^https\?:\$/.test(src), 'only on http and https');
});

test('REPO1 the repository has a README with the play link, and tests run on every push', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(readme.includes('https://wessoraro.github.io/aidlc-workshop/'));
  assert.ok(/Acciaieria 3D/.test(readme) && /npm test/.test(readme));
  const ci = fs.readFileSync(path.join(root, '.github', 'workflows', 'test.yml'), 'utf8');
  assert.ok(/npm test/.test(ci) && /push:/.test(ci));
  assert.ok(fs.existsSync(path.join(root, 'vendor', 'three.LICENSE')));
});