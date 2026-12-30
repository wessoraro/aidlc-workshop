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

// Runs a round for a while, keeping Ghosty in the first gap, and updates the world each frame.
function fly(world, game, frames, start) {
  for (let i = 0; i < frames; i++) {
    game.ghost.y = game.walls.find((w) => w.x + C.WALL_WIDTH >= game.ghost.x - game.ghost.w).gapY + 70;
    game.ghost.vy = -100;
    game.update(DT, (start || 0) + i * 16);
    world.update(game, (start || 0) + i * 16, {});
  }
}

test('3D17 the bird leaves a trail that fades, drifts back with the world, and only while playing', () => {
  const world = R3D.createWorld(THREE, C);
  const idle = newGame();
  world.update(idle, 0, {});
  world.update(idle, 500, {});
  assert.strictEqual(world.parts.trail.filter((t) => t.sprite.visible).length, 0, 'none before the start');
  const game = newGame();
  game.press(0);
  fly(world, game, 40, 1000);
  const lit = world.parts.trail.filter((t) => t.sprite.visible);
  assert.ok(lit.length >= 8, 'a trail of lights');
  assert.ok(lit.every((t) => t.sprite.material.opacity > 0 && t.sprite.material.opacity <= 0.5));
  const behind = lit.filter((t) => t.sprite.position.x < world.hero.group.position.x);
  assert.ok(behind.length >= lit.length - 1, 'they stay behind the bird');
  game.state = 'over';
  for (let i = 0; i < 80; i++) world.update(game, 2000 + i * 16, {});
  assert.strictEqual(world.parts.trail.filter((t) => t.sprite.visible).length, 0, 'it fades when the round is over');
});

test('3D18 fireflies and the shooting star come out at dusk, the flock of birds by day', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 5);
  for (let i = 0; i < 20; i++) world.update(game, i * 16, {});
  assert.strictEqual(world.parts.fireflies.visible, false, 'no fireflies at noon');
  assert.strictEqual(world.parts.shooting.visible, false);
  assert.strictEqual(world.parts.flock.visible, true, 'birds by day');
  game.score = 60;
  let sawStar = false;
  for (let i = 0; i < 700; i++) {
    world.update(game, 400 + i * 16, {});
    if (world.parts.shooting.visible) sawStar = true;
  }
  assert.strictEqual(world.parts.fireflies.visible, true, 'fireflies at dusk');
  assert.ok(world.parts.fireflies.material.opacity > 0.4);
  assert.strictEqual(world.parts.flock.visible, false, 'the birds are gone at dusk');
  assert.ok(sawStar, 'a shooting star crossed the sky');
});

test('3D19 hot pipes steam from the collar, steel pipes and cranes do not', () => {
  const world = R3D.createWorld(THREE, C);
  const counts = {};
  for (const look of C.LOOKS) {
    const game = newGame({ looks: [look] });
    play(game, 3);
    world.update(game, 0, {});
    counts[look] = world.walls.get(game.walls[0]).steam.length;
    game.reset();
    world.update(game, 16, {});
  }
  assert.strictEqual(counts.hot, 3);
  assert.strictEqual(counts.steel, 0);
  assert.strictEqual(counts.crane, 0);
  const game = newGame({ looks: ['hot'] });
  play(game, 3);
  world.update(game, 1234, {});
  const entry = world.walls.get(game.walls[0]);
  assert.ok(entry.steam.every((s) => s.sprite.material.opacity >= 0 && s.sprite.material.opacity <= 0.4));
  assert.ok(entry.steam.some((s) => s.sprite.material.opacity > 0), 'some steam is showing');
  world.update(game, 1234 + 600, {});
  assert.ok(entry.steam[0].sprite.position.y !== entry.steamY + 6, 'the steam moves');
});

test('3D20 the camera starts wide, closes in when the round runs, widens with speed and kicks on a star', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame({ stars: true, pickRandom: () => 0 });
  world.update(game, 0, {});
  for (let i = 1; i < 200; i++) world.update(game, i * 16, {});
  const readyZ = world.camera.position.z;
  game.press(0);
  const startFov = world.camera.fov;
  for (let i = 200; i < 500; i++) { game.state = 'playing'; world.update(game, i * 16, {}); }
  assert.ok(world.camera.position.z < readyZ - 50, 'it closes in once the round runs');
  const slowFov = world.camera.fov;
  game.speed = C.MAX_SPEED;
  for (let i = 500; i < 560; i++) world.update(game, i * 16, {});
  assert.ok(world.camera.fov > slowFov + 2, 'a wider view at top speed');
  const before = world.camera.fov;
  game.starsTaken += 1;
  world.update(game, 560 * 16, {});
  assert.ok(world.camera.fov < before - 1, 'a little zoom for a star');
  assert.ok(startFov > 40);
});

test('3D21 the lens flare shows only when the sun is in view, and fades as the day goes', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 5);
  for (let i = 0; i < 10; i++) world.update(game, i * 16, {});
  const noon = world.parts.flares.map((f) => f.sprite.material.opacity);
  assert.ok(world.parts.flares.length >= 3);
  noon.forEach((o) => assert.ok(o >= 0 && o <= 0.6));
  game.score = 60;
  for (let i = 10; i < 500; i++) world.update(game, i * 16, {});
  const dusk = world.parts.flares.map((f) => f.sprite.material.opacity);
  assert.ok(dusk.reduce((a, b) => a + b, 0) <= noon.reduce((a, b) => a + b, 0) + 1e-9, 'weaker at dusk');
  assert.ok(world.parts.rays.material.opacity <= 0.2 + 1e-9);
});

test('3D22 the ground takes the colour of the evening', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  play(game, 5);
  world.update(game, 0, {});
  let grass = null;
  world.scene.traverse((o) => { if (o.isMesh && Array.isArray(o.material) && o.material.length === 6) grass = o.material[2]; });
  assert.ok(grass, 'the grass is the top of the ground');
  const noon = grass.color.getHex();
  assert.strictEqual(noon, 0xffffff);
  game.score = 60;
  for (let i = 1; i < 500; i++) world.update(game, i * 16, {});
  const dusk = grass.color;
  assert.ok(dusk.r < 0.8 && dusk.b > dusk.r, 'darker and bluer');
});

const alive = (world) => world.parts.sparks.list.filter((s) => s.life > 0);

test('3D23 hot pipes throw sparks that fall and fade; steel pipes and cranes throw none; the pool has a limit', () => {
  for (const look of ['steel', 'crane']) {
    const world = R3D.createWorld(THREE, C);
    const game = newGame({ looks: [look] });
    game.press(0);
    fly(world, game, 90);
    assert.strictEqual(alive(world).length, 0, look);
  }
  const world = R3D.createWorld(THREE, C);
  const game = newGame({ looks: ['hot'] });
  game.press(0);
  fly(world, game, 90);
  const sparks = alive(world);
  assert.ok(sparks.length > 10, 'sparks fly from the hot pipes');
  assert.ok(world.parts.sparks.list.length === 180, 'a fixed pool');
  const s = sparks[0];
  const y0 = s.y, vy0 = s.vy;
  world.update(game, 90 * 16 + 16, {});
  assert.ok(s.vy < vy0, 'gravity pulls them down');
  game.state = 'over'; // no new sparks once the round is over
  for (let i = 0; i < 200; i++) world.update(game, 2000 + i * 16, {});
  assert.strictEqual(alive(world).length, 0, 'they burn out');
  assert.ok(y0 !== undefined);
});

test('3D24 pickups and hits burst into sparks of their colour; a lost life and the end of the round throw feathers', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame({ lives: 3 });
  game.press(0);
  fly(world, game, 5);
  const before = alive(world).length;
  game.starsTaken += 1;
  game.pickups.push({ x: 200, y: 300, at: 0 });
  world.update(game, 200, {});
  const gold = alive(world).filter((s) => s.c[1] > 0.8 && s.c[2] < 0.5);
  assert.ok(gold.length >= 20 && alive(world).length > before, 'a golden burst for a star');
  game.shieldBreaks += 1;
  world.update(game, 216, {});
  assert.ok(alive(world).filter((s) => s.c[2] > 0.9 && s.c[0] < 0.6).length >= 30, 'a blue burst when the shield breaks');
  const visible = () => world.parts.feathers.filter((f) => f.mesh.visible).length;
  assert.strictEqual(visible(), 0);
  game.lives -= 1;
  world.update(game, 232, {});
  assert.strictEqual(visible(), 16, 'feathers for a lost life');
  game.state = 'over';
  world.update(game, 248, {});
  assert.strictEqual(visible(), 28, 'a big burst at the end');
});

test('3D25 feathers flutter down slowly and then vanish', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  game.press(0);
  fly(world, game, 5);
  game.state = 'over';
  world.update(game, 100, {});
  const f = world.parts.feathers[0];
  for (let i = 1; i <= 60; i++) world.update(game, 100 + i * 16, {});
  assert.ok(f.vy >= -60 - 1e-9, 'they never fall faster than a feather');
  assert.ok(f.mesh.visible);
  for (let i = 61; i <= 220; i++) world.update(game, 100 + i * 16, {});
  assert.ok(world.parts.feathers.every((x) => !x.mesh.visible), 'all gone after a few seconds');
});

test('3D26 the steel bars ride the conveyor and the gantry trolley travels along its beam', () => {
  const world = R3D.createWorld(THREE, C);
  world.update(null, 0, {});
  const bar = world.parts.belts[0].bars[0].mesh;
  const trolley = world.parts.gantries[0].trolley;
  const x0 = bar.position.x, t0 = trolley.position.x;
  world.update(null, 1500, {});
  assert.notStrictEqual(bar.position.x, x0, 'the bar moved');
  world.update(null, 6000, {});
  assert.notStrictEqual(trolley.position.x, t0, 'the trolley moved');
  for (let i = 0; i < 100; i++) {
    world.update(null, i * 97, {});
    world.parts.belts.forEach((b) => b.bars.forEach((br) => {
      assert.ok(Math.abs(br.mesh.position.x) <= 210 + 1e-9, 'bars stay on the belt');
      assert.ok(br.mesh.scale.x >= 0 && br.mesh.scale.x <= 1);
    }));
    assert.ok(Math.abs(trolley.position.x) <= 140 + 1e-9, 'the trolley stays on the beam');
  }
});

test('3D27 the glow is only made for a renderer that can draw off screen', () => {
  assert.strictEqual(R3D.createBloom(THREE, null), null);
  assert.strictEqual(R3D.createBloom(THREE, {}), null);
  assert.strictEqual(R3D.createBloom(THREE, { capabilities: {}, setRenderTarget() {} }), null, 'no drawing buffer size');
});

test('3D28 before the start the camera swings around the bird; in the round it stops swinging', () => {
  const world = R3D.createWorld(THREE, C);
  const game = newGame();
  const xs = [];
  for (let i = 0; i < 1300; i++) { world.update(game, i * 16, {}); if (i > 200) xs.push(world.camera.position.x); } // one full swing is about 16 seconds
  assert.ok(Math.max(...xs) - Math.min(...xs) > 40, 'a slow swing before the start');
  game.press(0);
  const ys = [];
  for (let i = 1300; i < 2400; i++) {
    game.ghost.y = 260; game.ghost.vy = 0;
    world.update(game, i * 16, {});
    if (i > 1600) ys.push(world.camera.position.x);
  }
  assert.ok(Math.max(...ys) - Math.min(...ys) < 15, 'only the gentle sway in the round');
});