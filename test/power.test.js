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

// A number source that gives the listed values again and again.
function cycle(list) {
  let i = 0;
  return () => list[i++ % list.length];
}

// Keeps Ghosty in the middle of the next gap, so no collision ends the round.
function autoplay(game, steps, onStep) {
  game.press(0);
  for (let i = 0; i < steps; i++) {
    const next = game.walls.find((w) => w.x + CONFIG.WALL_WIDTH >= game.ghost.x - game.ghost.w);
    game.ghost.y = next.gapY + next.gapSize / 2 - game.ghost.h / 2;
    game.ghost.vy = 0;
    game.update(DT, i * 16);
    if (onStep) onStep(i);
  }
}

test('PW1 without the options there are no power-ups and no moving walls', () => {
  const game = createGame({ random: seeded(3) });
  game.score = 40;
  autoplay(game, 600);
  assert.ok(game.walls.every((w) => !w.power && !w.amp));
  assert.strictEqual(game.slowLeft, 0);
  assert.strictEqual(game.doubleLeft, 0);
});

test('PW2 the powers option puts slow motion and double points in gaps, and leaves the gap heights alone', () => {
  const plain = createGame({ random: seeded(5) });
  // 0.05 is under the chance, then 0.1 picks slow and 0.9 picks double
  const game = createGame({ random: seeded(5), powers: true, powerRandom: cycle([0.05, 0.1, 0.05, 0.9]) });
  assert.ok(game.walls.every((w) => w.power && !w.power.taken));
  assert.deepStrictEqual(game.walls.map((w) => w.power.kind), ['slow', 'double', 'slow', 'double']);
  assert.deepStrictEqual(game.walls.map((w) => w.gapY), plain.walls.map((w) => w.gapY));
  const none = createGame({ random: seeded(5), powers: true, powerRandom: () => 0.99 });
  assert.ok(none.walls.every((w) => !w.power));
});

test('PW3 a wall holds one thing at most: a star first, then a shield, then a power-up', () => {
  const g = createGame({ random: seeded(5), stars: true, pickRandom: () => 0, shields: true, shieldRandom: () => 0, powers: true, powerRandom: () => 0 });
  assert.ok(g.walls.every((w) => w.star && !w.shield && !w.power));
  const g2 = createGame({ random: seeded(5), shields: true, shieldRandom: () => 0, powers: true, powerRandom: () => 0 });
  assert.ok(g2.walls.every((w) => w.shield && !w.power));
});

function takePower(kind) {
  const game = createGame({ random: seeded(9), powers: true, powerRandom: cycle(kind === 'slow' ? [0.05, 0.1] : [0.05, 0.9]) });
  game.press(0);
  const wall = game.walls[0];
  const p = game.starPos(wall);
  wall.x = game.ghost.x;
  game.ghost.y = p.y - game.ghost.h / 2;
  game.ghost.vy = 0;
  game.update(DT, 10);
  return { game, wall };
}

test('PW4 flying through a power-up takes it once and starts its timer', () => {
  const s = takePower('slow');
  assert.strictEqual(s.wall.power.taken, true);
  assert.strictEqual(s.game.powersTaken, 1);
  assert.strictEqual(s.game.lastPower, 'slow');
  assert.ok(s.game.slowLeft > CONFIG.SLOW_MS - 100);
  assert.strictEqual(s.game.powerPickups.length, 1);
  s.game.update(DT, 20);
  assert.strictEqual(s.game.powersTaken, 1, 'not taken twice');
  const d = takePower('double');
  assert.strictEqual(d.game.lastPower, 'double');
  assert.ok(d.game.doubleLeft > CONFIG.DOUBLE_MS - 100);
});

test('PW5 slow motion runs the world slower and ends after its time in real seconds', () => {
  const fast = createGame({ random: seeded(7) });
  const slow = createGame({ random: seeded(7) });
  slow.slowLeft = CONFIG.SLOW_MS;
  autoplay(fast, 60);
  autoplay(slow, 60);
  const ratio = slow.distance / fast.distance;
  assert.ok(Math.abs(ratio - CONFIG.SLOW_FACTOR) < 0.02, 'distance ratio ' + ratio);
  const g = createGame({ random: seeded(7) });
  g.slowLeft = 1000;
  autoplay(g, 61); // a little over one real second
  assert.strictEqual(g.slowLeft, 0);
});

test('PW6 double points double the walls and the stars, and then it ends', () => {
  const one = createGame({ random: seeded(11) });
  const two = createGame({ random: seeded(11) });
  two.doubleLeft = CONFIG.DOUBLE_MS;
  autoplay(one, 600);
  autoplay(two, 600);
  assert.ok(one.score > 0);
  assert.strictEqual(two.score, one.score * 2);
  const s = createGame({ random: seeded(11), stars: true, pickRandom: () => 0 });
  s.press(0);
  s.doubleLeft = 5000;
  const wall = s.walls[0];
  const p = s.starPos(wall);
  wall.x = s.ghost.x;
  s.ghost.y = p.y - s.ghost.h / 2;
  s.ghost.vy = 0;
  s.update(DT, 10);
  assert.strictEqual(s.score, CONFIG.STAR_POINTS * 2);
});

test('PW7 walls start swinging only from the move score, inside the allowed heights', () => {
  const game = createGame({ random: seeded(13), moving: true, moveRandom: () => 0 });
  assert.ok(game.walls.every((w) => !w.amp), 'none at the start');
  game.score = CONFIG.MOVE_FROM_SCORE;
  autoplay(game, 400);
  const movers = game.walls.filter((w) => w.amp);
  assert.ok(movers.length > 0, 'some walls swing');
  const lo = CONFIG.GAP_MARGIN, hi = CONFIG.HEIGHT - CONFIG.GROUND_HEIGHT - CONFIG.GAP_SIZE - CONFIG.GAP_MARGIN;
  movers.forEach((w) => {
    assert.ok(w.gapY >= lo - 1e-6 && w.gapY <= hi + 1e-6, 'inside the heights');
    assert.ok(Math.abs(w.gapY - w.baseGapY) <= w.amp + 1e-6);
  });
});

test('PW8 a swinging gap really moves, and a star in it moves along', () => {
  const game = createGame({ random: seeded(13), moving: true, moveRandom: () => 0, stars: true, pickRandom: () => 0 });
  game.score = CONFIG.MOVE_FROM_SCORE;
  autoplay(game, 300);
  const w = game.walls.find((x) => x.amp);
  assert.ok(w, 'a swinging wall');
  const seen = new Set();
  const y0 = game.starPos(w).y;
  for (let i = 0; i < 60; i++) {
    const wall = w;
    wall.x = 300; // keep it in view, away from Ghosty
    game.ghost.y = 200;
    game.ghost.vy = 0;
    game.distance += 12;
    game.update(DT, 2000 + i);
    seen.add(Math.round(wall.gapY));
  }
  assert.ok(seen.size > 5, 'the gap height changes');
  assert.notStrictEqual(game.starPos(w).y, y0);
});

test('PW9 the next gap is reachable from where a swinging wall rests, not where it swings to', () => {
  const game = createGame({ random: seeded(21), moving: true, moveRandom: () => 0 });
  game.score = CONFIG.MOVE_FROM_SCORE;
  autoplay(game, 900);
  const base = (w) => (w.baseGapY !== undefined ? w.baseGapY : w.gapY);
  for (let i = 1; i < game.walls.length; i++) {
    assert.ok(Math.abs(base(game.walls[i]) - base(game.walls[i - 1])) <= CONFIG.MAX_GAP_SHIFT + 1e-6);
  }
});

test('PW10 the menu passes the moving and powers options to the game', () => {
  const ctl = Menu.createController({ Game, random: seeded(1), moving: true, moveRandom: () => 0, powers: true, powerRandom: () => 0.05 });
  const it = ctl.items().find((i) => i.id === 'acciaieria');
  ctl.click(it.x + 5, it.y + 5);
  assert.ok(ctl.game.walls.every((w) => w.power || w.star), 'power-ups are in the gaps');
  const off = Menu.createController({ Game, random: seeded(1) });
  const k = off.items().find((i) => i.id === 'kiro');
  off.click(k.x + 5, k.y + 5);
  assert.ok(off.game.walls.every((w) => !w.power));
});
