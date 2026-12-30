'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Game = require('../src/game.js');
const Menu = require('../src/menu.js');

const { createGame, CONFIG } = Game;
const DT = 1 / 60;

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function spacings(walls) {
  const out = [];
  for (let i = 1; i < walls.length; i++) out.push(walls[i].x0 - walls[i - 1].x0);
  return out;
}

// Wall positions move; the distance between two walls does not. Record it when a wall is made.
function createWithSpacing(opts, steps) {
  const game = createGame(opts);
  game.press(0);
  const origin = new Map();
  const note = () => game.walls.forEach((w) => { if (!origin.has(w)) origin.set(w, w.x + game.distance); });
  note();
  for (let i = 0; i < steps; i++) {
    const next = game.walls.find((w) => w.x + CONFIG.WALL_WIDTH >= game.ghost.x - game.ghost.w);
    game.ghost.y = next.gapY + next.gapSize / 2 - game.ghost.h / 2;
    game.ghost.vy = 0;
    game.update(DT, i * 16);
    note();
  }
  const walls = [...origin.keys()];
  walls.forEach((w) => { w.x0 = origin.get(w); });
  return walls;
}

test('SP1 without the option the walls are spaced evenly, as always', () => {
  const walls = createWithSpacing({ random: seeded(3) }, 900);
  assert.ok(walls.length > 8);
  spacings(walls).forEach((s) => assert.ok(Math.abs(s - CONFIG.WALL_SPACING) < 1e-6, 'spacing ' + s));
});

test('SP2 with the option the spacing changes from wall to wall, inside its limits', () => {
  const walls = createWithSpacing({ random: seeded(3), varied: true, spacingRandom: seeded(9) }, 1800);
  const s = spacings(walls);
  assert.ok(s.length > 12);
  const lo = CONFIG.WALL_SPACING * (1 - CONFIG.SPACING_VARIATION), hi = CONFIG.WALL_SPACING * (1 + CONFIG.SPACING_VARIATION);
  s.forEach((x) => assert.ok(x >= lo - 1e-6 && x <= hi + 1e-6, 'spacing ' + x));
  assert.ok(new Set(s.map((x) => Math.round(x))).size > 6, 'many different distances');
  assert.ok(Math.max(...s) - Math.min(...s) > 60, 'a clear difference between close and far');
});

test('SP3 the extremes are exactly the stated limits, and the middle is the old spacing', () => {
  const at = (v) => spacings(createWithSpacing({ random: seeded(3), varied: true, spacingRandom: () => v }, 600));
  at(0).forEach((x) => assert.ok(Math.abs(x - 180) < 1e-6));
  at(1).forEach((x) => assert.ok(Math.abs(x - 300) < 1e-6));
  at(0.5).forEach((x) => assert.ok(Math.abs(x - 240) < 1e-6));
});

test('SP4 an even spacing from the option gives the same gap heights as without it', () => {
  const a = createGame({ random: seeded(5) });
  const b = createGame({ random: seeded(5), varied: true, spacingRandom: () => 0.5 });
  assert.deepStrictEqual(b.walls.map((w) => w.gapY), a.walls.map((w) => w.gapY));
});

test('SP5 close walls differ less in height, far walls as much as before', () => {
  const heights = (v) => createWithSpacing({ random: seeded(17), varied: true, spacingRandom: () => v }, 1500);
  const maxDiff = (walls) => Math.max(...walls.slice(1).map((w, i) => Math.abs(w.gapY - walls[i].gapY)));
  assert.ok(maxDiff(heights(0)) <= CONFIG.MAX_GAP_SHIFT * 0.75 + 1e-6);
  assert.ok(maxDiff(heights(1)) <= CONFIG.MAX_GAP_SHIFT + 1e-6);
  assert.ok(maxDiff(heights(1)) > CONFIG.MAX_GAP_SHIFT * 0.75, 'far walls may still differ a lot');
});

test('SP6 every pair of walls can be passed: the climb or fall needed fits in the time between them, at top speed', () => {
  const g = CONFIG.GRAVITY, up = -CONFIG.FLAP_VELOCITY; // the best climb is flapping again and again: about `up` px per second
  for (let seed = 1; seed <= 25; seed++) {
    const walls = createWithSpacing({ random: seeded(seed), varied: true, spacingRandom: seeded(seed + 100) }, 1500);
    for (let i = 1; i < walls.length; i++) {
      const a = walls[i - 1], b = walls[i];
      const space = b.x0 - a.x0;
      const free = (space - CONFIG.WALL_WIDTH - 34) / CONFIG.MAX_SPEED; // seconds when Ghosty is clear of both walls
      assert.ok(free > 0.1, 'there is room between two walls');
      const slack = CONFIG.GAP_SIZE - 34; // how far he may be from the middle of a gap and still pass
      const need = Math.max(0, Math.abs(b.gapY - a.gapY) - slack);
      assert.ok(need <= Math.min(up * free * 0.6, 0.5 * g * free * free), 'seed ' + seed + ' wall ' + i + ' needs ' + need.toFixed(1));
    }
  }
});

test('SP7 the walls are never closer than a bird and a wall, so they never overlap', () => {
  const walls = createWithSpacing({ random: seeded(8), varied: true, spacingRandom: () => 0 }, 600);
  spacings(walls).forEach((s) => assert.ok(s > CONFIG.WALL_WIDTH + 50));
});

test('SP8 the next wall is always made before it can be seen, at every spacing', () => {
  [0, 1].forEach((v) => {
    const game = createGame({ random: seeded(4), varied: true, spacingRandom: () => v });
    game.press(0);
    for (let i = 0; i < 700; i++) {
      const next = game.walls.find((w) => w.x + CONFIG.WALL_WIDTH >= game.ghost.x - game.ghost.w);
      game.ghost.y = next.gapY + next.gapSize / 2 - game.ghost.h / 2;
      game.ghost.vy = 0;
      game.update(DT, i * 16);
      assert.ok(game.walls[game.walls.length - 1].x >= CONFIG.WIDTH, 'the last wall is beyond the right edge');
    }
  });
});

test('SP9 the average distance stays near the old one, so the game is as busy as before', () => {
  const s = spacings(createWithSpacing({ random: seeded(2), varied: true, spacingRandom: seeded(77) }, 6000));
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  assert.ok(s.length > 40);
  assert.ok(Math.abs(mean - CONFIG.WALL_SPACING) < CONFIG.WALL_SPACING * 0.06, 'mean ' + mean.toFixed(1));
});

test('SP10 the menu passes the option on, to every version', () => {
  ['kiro', 'acciaieria'].forEach((id) => {
    const ctl = Menu.createController({ Game, random: seeded(1), varied: true, spacingRandom: () => 0 });
    const it = ctl.items().find((i) => i.id === id);
    ctl.click(it.x + 5, it.y + 5);
    const w = ctl.game.walls;
    assert.ok(Math.abs(w[1].x - w[0].x - 180) < 1e-6, id);
  });
  const plain = Menu.createController({ Game, random: seeded(1) });
  const k = plain.items().find((i) => i.id === 'kiro');
  plain.click(k.x + 5, k.y + 5);
  assert.ok(Math.abs(plain.game.walls[1].x - plain.game.walls[0].x - 240) < 1e-6);
});
