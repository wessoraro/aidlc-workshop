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

test('3D1 both scenes build and show one set of meshes for every wall of the round', () => {
  for (const version of ['kiro', 'acciaieria']) {
    const world = R3D.createWorld(THREE, version, C);
    const game = newGame({ looks: C.LOOKS, pickRandom: () => 0.5 });
    play(game, 30);
    world.update(game, 1000, {});
    assert.strictEqual(world.walls.size, game.walls.length, version);
    assert.strictEqual(world.hero.group.parent, world.scene);
  }
});

test('3D2 the character sits where the game puts Ghosty, with y turned upwards', () => {
  const world = R3D.createWorld(THREE, 'kiro', C);
  const game = newGame();
  play(game, 20);
  world.update(game, 1000, {});
  const g = game.ghost;
  const p = world.hero.group.position;
  assert.ok(Math.abs(p.x - (g.x + g.w / 2)) < 1e-6);
  assert.ok(Math.abs(p.y - (C.HEIGHT - (g.y + g.h / 2))) < 1e-6);
});

test('3D3 walls follow the game and the ones that are gone are removed', () => {
  const world = R3D.createWorld(THREE, 'kiro', C);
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
  const world = R3D.createWorld(THREE, 'acciaieria', C);
  const game = newGame({ stars: true, pickRandom: () => 0, shields: true, shieldRandom: () => 0 });
  play(game, 5);
  world.update(game, 0, {});
  const wall = game.walls[0];
  const star = world.walls.get(wall).pickups.star;
  assert.strictEqual(star.visible, true);
  wall.star.taken = true;
  world.update(game, 16, {});
  assert.strictEqual(star.visible, false);

  const w2 = R3D.createWorld(THREE, 'kiro', C);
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
  const world = R3D.createWorld(THREE, 'kiro', C);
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
  const world = R3D.createWorld(THREE, 'kiro', C);
  assert.doesNotThrow(() => world.update(null, 500, {}));
  assert.strictEqual(world.walls.size, 0);
  world.update(null, 500, {});
  const x0 = world.camera.position.x;
  world.update(null, 500, { shake: { x: 10, y: 0 } });
  assert.ok(Math.abs(world.camera.position.x - x0 - 10) < 1e-6);
});

test('3D7 the play plane lands on the picture, so 2D effects line up with the scene', () => {
  const world = R3D.createWorld(THREE, 'kiro', C);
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

test('3D9 the start menu offers the picture switch only where 3D works, and the switch changes the view', () => {
  const without = Menu.createController({ Game });
  assert.deepStrictEqual(without.items().map((i) => i.id), ['kiro', 'acciaieria']);
  assert.strictEqual(without.view, null);
  const ctl = Menu.createController({ Game, has3d: true });
  assert.deepStrictEqual(ctl.items().map((i) => i.id), ['kiro', 'acciaieria', 'view']);
  assert.strictEqual(ctl.view, '3d');
  const it = ctl.items().find((i) => i.id === 'view');
  assert.strictEqual(ctl.click(it.x + 5, it.y + 5), 'view');
  assert.strictEqual(ctl.view, '2d');
  assert.strictEqual(ctl.screen, 'start', 'the switch does not start a round');
  assert.strictEqual(ctl.items().find((i) => i.id === 'view').label, 'View: 2D');
  const saved = Menu.createController({ Game, has3d: true, view: '2d' });
  assert.strictEqual(saved.view, '2d');
});

test('3D10 the flat layer over the scene draws the menu, the score and the game over texts', () => {
  const fx = Fx.createFx();
  const ctl = Menu.createController({ Game, has3d: true, random: () => 0.5 });
  let s = proxyCtx();
  main.renderOverlay3d(s.ctx, ctl, 0, { fx, hover: null });
  assert.ok(s.texts.includes('Kiro') && s.texts.includes('Acciaieria') && s.texts.includes('View: 3D'));
  const kiro = ctl.items().find((i) => i.id === 'kiro');
  ctl.click(kiro.x + 5, kiro.y + 5);
  s = proxyCtx();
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
