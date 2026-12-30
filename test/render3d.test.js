'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const THREE = require('../vendor/three.min.js');
const R3D = require('../src/render3d.js');
const Game = require('../src/game.js');
const Menu = require('../src/menu.js');
const Fx = require('../src/fx.js');
const main = require('../src/main.js');

const C = Game.CONFIG;
const DT = 1 / 60;

function newGame(opts) {
  return Game.createGame(Object.assign({ random: () => 0.5 }, opts));
}

// Moves a round on a little, keeping Ghosty inside the first gap.
function play(game, steps) {
  game.press(0);
  for (let i = 0; i < steps; i++) {
    game.ghost.y = game.walls[0].gapY + 60;
    game.ghost.vy = -100;
    game.update(DT, i * 16);
  }
}

// A canvas context that accepts every call and records the texts.
function proxyCtx() {
  const texts = [];
  const store = {};
  const ctx = new Proxy(store, {
    get(t, k) {
      if (k === 'fillText') return (s) => texts.push(String(s));
      if (typeof k === 'string' && /^create.*Gradient$/.test(k)) return () => ({ addColorStop() {} });
      if (k in t) return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  return { ctx, texts };
}

test('3D1 the scene shows one set of meshes for every wall of the round, in each wall look', () => {
  for (const look of C.LOOKS) {
    const world = R3D.createWorld(THREE, C);
    const game = newGame({ looks: [look], pickRandom: () => 0.5 });
    play(game, 30);
    world.update(game, 1000, {});
    assert.strictEqual(world.walls.size, game.walls.length, look);
    assert.ok(game.walls.every((w) => w.look === look));
    assert.strictEqual(world.hero.group.parent, world.scene);
  }
});

test('3D2 the character sits where the game puts Ghosty, with y turned upwards', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 20);
  world.update(game, 1000, {});
  const g = game.ghost;
  const p = world.hero.group.position;
  assert.ok(Math.abs(p.x - (g.x + g.w / 2)) < 1e-6);
  assert.ok(Math.abs(p.y - (C.HEIGHT - (g.y + g.h / 2))) < 1e-6);
});

test('3D3 walls follow the game and the ones that are gone are removed', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 10);
  world.update(game, 0, {});
  const first = game.walls[0];
  const entry = world.walls.get(first);
  assert.ok(Math.abs(entry.group.position.x - (first.x + C.WALL_WIDTH / 2)) < 1e-6);
  const before = world.scene.children.length;
  game.reset(); // a new round makes new walls
  world.update(game, 16, {});
  assert.strictEqual(world.walls.size, game.walls.length);
  assert.ok(!world.walls.has(first));
  assert.ok(Math.abs(world.scene.children.length - before) <= 2, 'old walls left the scene');
});

test('3D4 a taken star disappears and a shield item shows until it is picked', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame({ stars: true, pickRandom: () => 0, shields: true, shieldRandom: () => 0 });
  play(game, 5);
  world.update(game, 0, {});
  const wall = game.walls[0];
  const star = world.walls.get(wall).pickups.star;
  assert.strictEqual(star.visible, true);
  wall.star.taken = true;
  world.update(game, 16, {});
  assert.strictEqual(star.visible, false);

  const w2 = R3D.createWorld(THREE, C);
  const g2 = newGame({ shields: true, shieldRandom: () => 0 });
  play(g2, 5);
  w2.update(g2, 0, {});
  const item = w2.walls.get(g2.walls[0]).pickups.shield;
  assert.strictEqual(item.visible, true);
  g2.walls[0].shield.taken = true;
  w2.update(g2, 16, {});
  assert.strictEqual(item.visible, false);
});

test('3D5 the bubble shows while Ghosty holds a shield, and he blinks after a hit', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 5);
  world.update(game, 0, {});
  const aura = world.scene.children.find((o) => o.geometry && o.geometry.type === 'SphereGeometry' && o.material.blending === THREE.AdditiveBlending);
  assert.ok(aura, 'the bubble is in the scene');
  assert.strictEqual(aura.visible, false);
  game.shield = true;
  world.update(game, 16, {});
  assert.strictEqual(aura.visible, true);
  // a hit on the ground: the shield breaks and the character flickers
  game.ghost.y = C.HEIGHT - C.GROUND_HEIGHT - game.ghost.h + 4;
  assert.strictEqual(game.update(DT, 100), 'shieldBreak');
  world.update(game, 116, {});
  assert.strictEqual(aura.visible, false);
  assert.strictEqual(world.hero.group.visible, false, 'hidden in the first half of the blink');
});

test('3D6 the start screen shows the scene with no round, and the camera shake moves the camera', () => {
  const world = R3D.createWorld(THREE, C);
  assert.doesNotThrow(() => world.update(null, 500, {}));
  assert.strictEqual(world.walls.size, 0);
  world.update(null, 500, {});
  const x0 = world.camera.position.x;
  world.update(null, 500, { shake: { x: 10, y: 0 } });
  assert.ok(Math.abs(world.camera.position.x - x0 - 10) < 1e-6);
});

test('3D7 the play plane lands on the picture, so 2D effects line up with the scene', () => {
  const world = R3D.createWorld(THREE, C);
  world.update(null, 0, {});
  const [a, b, c, d, e, f] = world.transform;
  const at = (x, y) => ({ x: a * x + c * y + e, y: b * x + d * y + f });
  const mid = at(240, 320);
  assert.ok(Math.abs(mid.x - 240) < 40 && Math.abs(mid.y - 320) < 40, 'the middle stays near the middle');
  assert.ok(a > 0.8 && a < 1.2 && d > 0.8 && d < 1.2, 'about the same size');
  const left = at(0, 320), right = at(480, 320);
  assert.ok(right.x > left.x);
});

test('3D8 a renderer is only made when WebGL works; without it null comes back', () => {
  const Fail = Object.assign({}, THREE, { WebGLRenderer: function () { throw new Error('no webgl'); } });
  assert.strictEqual(R3D.createRenderer(Fail, {}, C), null);
  const NoCtx = Object.assign({}, THREE, { WebGLRenderer: function () { this.getContext = () => null; } });
  assert.strictEqual(R3D.createRenderer(NoCtx, {}, C), null);
});

test('3D9 the start menu has the two flat versions, and a third in 3D only where 3D works', () => {
  const without = Menu.createController({ Game });
  assert.deepStrictEqual(without.items().map((i) => i.id), ['kiro', 'acciaieria']);
  const ctl = Menu.createController({ Game, has3d: true, random: () => 0.5 });
  assert.deepStrictEqual(ctl.items().map((i) => i.id), ['kiro', 'acciaieria', 'acciaieria3d']);
  assert.strictEqual(ctl.items()[2].label, 'Acciaieria 3D');
  const it = ctl.items().find((i) => i.id === 'acciaieria3d');
  assert.strictEqual(ctl.click(it.x + 5, it.y + 5), 'acciaieria3d');
  assert.strictEqual(ctl.screen, 'game');
  assert.strictEqual(ctl.version, 'acciaieria3d');
  assert.strictEqual(ctl.game.maxLives, 3, 'the 3D version plays by the rules of Acciaieria');
  assert.ok(ctl.game.walls.every((w) => w.look), 'with wall looks');
  const flat = Menu.createController({ Game, has3d: true, random: () => 0.5 });
  const k = flat.items().find((i) => i.id === 'kiro');
  flat.click(k.x + 5, k.y + 5);
  assert.strictEqual(flat.game.maxLives, 1, 'Kiro is unchanged');
});

test('3D10 the flat layer over the scene draws the menu, the score and the game over texts', () => {
  const fx = Fx.createFx();
  const ctl = Menu.createController({ Game, has3d: true, random: () => 0.5 });
  const three = ctl.items().find((i) => i.id === 'acciaieria3d');
  ctl.click(three.x + 5, three.y + 5);
  let s = proxyCtx();
  main.renderOverlay3d(s.ctx, ctl, 0, { fx, hover: null });
  assert.ok(s.texts.some((t) => t.includes('start')), 'the start prompt');
  ctl.key('Space', 0);
  ctl.game.score = 7;
  s = proxyCtx();
  main.renderOverlay3d(s.ctx, ctl, 0, { fx, hover: null });
  assert.ok(s.texts.includes('7'));
  ctl.game.state = 'over';
  s = proxyCtx();
  main.renderOverlay3d(s.ctx, ctl, 0, { fx, hover: null, result: { best: 9, isNew: false, medal: null } });
  assert.ok(s.texts.includes('game over') && s.texts.includes('Score: 7') && s.texts.includes('Best: 9'));
  assert.ok(s.texts.includes('Restart'));
});

test('3D11 the page loads the 3D library from the repo and has both layers', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('vendor/three.min.js') && html.includes('src/render3d.js'));
  assert.ok(/id="view3d"/.test(html) && /id="game"/.test(html));
  assert.ok(html.indexOf('vendor/three.min.js') < html.indexOf('src/render3d.js'));
  assert.ok(html.indexOf('src/render3d.js') < html.indexOf('src/main.js'));
  assert.ok(fs.existsSync(path.join(root, 'vendor', 'three.min.js')));
  assert.ok(fs.existsSync(path.join(root, 'vendor', 'three.LICENSE')));
});

test('3D12 the day goes by with the score: noon, sunset, dusk', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 5);
  world.update(game, 0, {});
  const noon = world.scene.fog.color.getHex();
  assert.strictEqual(world.phase, 0);
  game.score = 60;
  for (let i = 1; i <= 400; i++) world.update(game, i * 16, {});
  assert.ok(world.phase > 0.95, 'the hour followed the score');
  assert.notStrictEqual(world.scene.fog.color.getHex(), noon);
  game.score = 0;
  for (let i = 401; i <= 900; i++) world.update(game, i * 16, {});
  assert.ok(world.phase < 0.05, 'a new round starts at noon again');
});

test('3D13 shadows: the sun casts them and walls, bushes and the bird take part', () => {
  const world = R3D.createWorld(THREE, C, { shadowSize: 512 });
  const game = newGame({ looks: C.LOOKS, pickRandom: () => 0.5 });
  play(game, 20);
  world.update(game, 0, {});
  let sun = null;
  world.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; });
  assert.ok(sun, 'a sun with shadows');
  assert.strictEqual(sun.shadow.mapSize.x, 512);
  const entry = world.walls.get(game.walls[0]);
  let casters = 0;
  entry.group.traverse((o) => { if (o.isMesh && o.castShadow && o.receiveShadow) casters++; });
  assert.ok(casters > 3, 'wall parts throw and catch shadows');
  let heroCasts = 0;
  world.hero.group.traverse((o) => { if (o.isMesh && o.castShadow) heroCasts++; });
  assert.ok(heroCasts > 5);
  const noShadows = R3D.createWorld(THREE, C, { shadowSize: 0 });
  let any = false;
  noShadows.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) any = true; });
  assert.strictEqual(any, false, 'shadows can be turned off for weak devices');
});

test('3D14 the bird falls into a limp pose when the round is over and blinks its eyes', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 10);
  world.update(game, 0, {});
  const up = world.hero.group.rotation.z;
  game.state = 'over';
  for (let i = 1; i < 60; i++) world.update(game, i * 16, {});
  assert.ok(world.hero.group.rotation.z < up - 0.5, 'nose down');
  assert.ok(world.hero.eyes.every((e) => e.scale.y < 0.5), 'squinting');
});

test('3D15 power-up orbs show until taken, and a swinging wall slides as a whole', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame({ powers: true, powerRandom: (() => { const v = [0.05, 0.1, 0.05, 0.9]; let i = 0; return () => v[i++ % 4]; })() });
  play(game, 5);
  world.update(game, 0, {});
  const orb = world.walls.get(game.walls[0]).pickups.power;
  assert.ok(orb && orb.visible);
  assert.strictEqual(orb.userData.slow, true);
  assert.strictEqual(world.walls.get(game.walls[1]).pickups.power.userData.slow, false);
  game.walls[0].power.taken = true;
  world.update(game, 16, {});
  assert.strictEqual(orb.visible, false);

  const mover = newGame({ moving: true, moveRandom: () => 0 });
  mover.score = C.MOVE_FROM_SCORE;
  play(mover, 300);
  const w = mover.walls.find((x) => x.amp);
  assert.ok(w, 'a swinging wall');
  world.update(mover, 0, {});
  const entry = world.walls.get(w);
  assert.ok(Math.abs(entry.group.position.y - (entry.builtGap - w.gapY)) < 1e-9);
  mover.distance += 60;
  w.gapY = w.baseGapY + w.amp * Math.sin(mover.distance * C.MOVE_SPEED + w.phase);
  world.update(mover, 16, {});
  assert.ok(Math.abs(entry.group.position.y - (entry.builtGap - w.gapY)) < 1e-9, 'it follows the gap');
});

test('3D16 the quality governor lowers the level only when frames stay slow', () => {
  const fast = R3D.createGovernor();
  for (let i = 0; i < 300; i++) assert.strictEqual(fast.feed(16), null);
  assert.strictEqual(fast.level(), 0);
  const slow = R3D.createGovernor();
  let changes = [];
  for (let i = 0; i < 400; i++) { const r = slow.feed(45); if (r !== null) changes.push(r); }
  assert.deepStrictEqual(changes, [1, 2], 'two steps down, then it stops');
  assert.strictEqual(slow.level(), 2);
  const stalls = R3D.createGovernor();
  for (let i = 0; i < 300; i++) stalls.feed(900); // a hidden tab
  assert.strictEqual(stalls.level(), 0);
  const brief = R3D.createGovernor();
  for (let i = 0; i < 89; i++) brief.feed(60);
  assert.strictEqual(brief.level(), 0, 'it waits for a whole window of frames');
});