const test = require('node:test');
const assert = require('node:assert');
const Fx = require('../src/fx.js');
const main = require('../src/main.js');

test('fx draw functions do nothing on a context without gradients', () => {
  const ctx = { fillRect() { throw new Error('should not draw'); } };
  assert.strictEqual(Fx.fancy(ctx), false);
  Fx.nightBackdrop(ctx, { WIDTH: 480, HEIGHT: 640, GROUND_HEIGHT: 80 }, 0, 0);
  Fx.vignette(ctx, { WIDTH: 480, HEIGHT: 640 });
  assert.strictEqual(Fx.button(ctx, { x: 0, y: 0, w: 1, h: 1, label: 'a' }, false), false);
});

test('particles fade out, pop-ups rise and expire, shake and flash end', () => {
  const fx = Fx.createFx(() => 0.5);
  const ghost = { x: 100, y: 200, w: 34, h: 34 };
  fx.flap(ghost);
  fx.point(100, 100, '+10', true);
  fx.crash(ghost, true);
  assert.ok(fx.particles.length > 0 && fx.popups.length === 1);
  assert.ok(fx.shakeLeft > 0 && fx.flashLeft > 0);
  for (let i = 0; i < 200; i++) fx.update(0.016, null);
  assert.strictEqual(fx.particles.length, 0);
  assert.strictEqual(fx.popups.length, 0);
  assert.strictEqual(fx.shakeLeft, 0);
  assert.strictEqual(fx.flashLeft, 0);
});

test('particle count stays bounded', () => {
  const fx = Fx.createFx();
  for (let i = 0; i < 50; i++) fx.crash({ x: 0, y: 0, w: 10, h: 10 }, true);
  assert.ok(fx.particles.length <= 400);
});

test('the background tune only plays during a running round with sound on', () => {
  const game = { state: 'playing' };
  assert.strictEqual(main.musicWanted({ screen: 'game', sound: true, menuOpen: false, game }), true);
  assert.strictEqual(main.musicWanted({ screen: 'game', sound: false, menuOpen: false, game }), false);
  assert.strictEqual(main.musicWanted({ screen: 'game', sound: true, menuOpen: true, game }), false);
  assert.strictEqual(main.musicWanted({ screen: 'game', sound: true, menuOpen: false, game: { state: 'over' } }), false);
  assert.strictEqual(main.musicWanted({ screen: 'start', sound: true, menuOpen: false, game: null }), false);
});
