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

// Puts Ghosty on the ground, where he is hit at once.
function onGround(game) {
  game.ghost.y = CONFIG.HEIGHT - CONFIG.GROUND_HEIGHT - game.ghost.h + 4;
  game.ghost.vy = 0;
}

test('SH1 without the shields option nothing changes: no shields, same counters at zero', () => {
  const game = createGame({ random: seeded(3) });
  assert.ok(game.walls.every((w) => !w.shield));
  assert.strictEqual(game.shield, false);
  assert.strictEqual(game.shieldsTaken, 0);
  assert.strictEqual(game.shieldBreaks, 0);
});

test('SH2 the shields option puts shields in gaps and leaves the gap heights as they were', () => {
  const plain = createGame({ random: seeded(5) });
  const withShields = createGame({ random: seeded(5), shields: true, shieldRandom: () => 0 });
  assert.ok(withShields.walls.every((w) => w.shield && w.shield.taken === false));
  assert.deepStrictEqual(withShields.walls.map((w) => w.gapY), plain.walls.map((w) => w.gapY));
  const none = createGame({ random: seeded(5), shields: true, shieldRandom: () => 0.99 });
  assert.ok(none.walls.every((w) => !w.shield));
});

test('SH3 a star in a gap keeps its place: that gap carries no shield', () => {
  const game = createGame({ random: seeded(5), stars: true, pickRandom: () => 0, shields: true, shieldRandom: () => 0 });
  assert.ok(game.walls.every((w) => w.star && !w.shield));
});

test('SH4 flying through a shield picks it up once', () => {
  const game = createGame({ random: seeded(9), shields: true, shieldRandom: () => 0 });
  game.press(0);
  const wall = game.walls[0];
  const p = game.starPos(wall);
  wall.x = game.ghost.x; // the wall with the shield is where Ghosty is
  game.ghost.y = p.y - game.ghost.h / 2;
  game.ghost.vy = 0;
  game.update(DT, 10);
  assert.strictEqual(game.shield, true);
  assert.strictEqual(game.shieldsTaken, 1);
  assert.strictEqual(wall.shield.taken, true);
  assert.strictEqual(game.shieldPickups.length, 1);
  game.update(DT, 20);
  assert.strictEqual(game.shieldsTaken, 1, 'the same shield is not taken twice');
});

test('SH5 a shield takes one hit: the round goes on, then the next hit ends it', () => {
  const game = createGame({ random: seeded(11) });
  game.press(0);
  game.shield = true;
  onGround(game);
  assert.strictEqual(game.update(DT, 10), 'shieldBreak');
  assert.strictEqual(game.state, 'playing');
  assert.strictEqual(game.shield, false);
  assert.strictEqual(game.shieldBreaks, 1);
  assert.ok(game.blinkLeft > 0, 'Ghosty blinks and cannot be hit meanwhile');
  assert.strictEqual(game.lives, 1, 'no life is lost');
  // While he blinks the ground holds him up and nothing ends the round.
  for (let i = 0; i < 30; i++) { onGround(game); assert.strictEqual(game.update(DT, 20 + i), null); }
  // Once the blinking is over, the next hit ends the round.
  let result = null;
  for (let i = 0; i < 200 && result !== 'over'; i++) { onGround(game); result = game.update(DT, 100 + i); }
  assert.strictEqual(result, 'over');
  assert.strictEqual(game.state, 'over');
});

test('SH6 without a shield the same hit ends the round', () => {
  const game = createGame({ random: seeded(11) });
  game.press(0);
  onGround(game);
  assert.strictEqual(game.update(DT, 10), 'over');
});

test('SH7 a shield does not score the wall it took the hit from', () => {
  const game = createGame({ random: seeded(13) });
  game.press(0);
  game.shield = true;
  const wall = game.walls[0];
  wall.x = game.ghost.x;
  game.ghost.y = wall.gapY - 20; // above the gap, inside the wall
  game.ghost.vy = 0;
  assert.strictEqual(game.update(DT, 10), 'shieldBreak');
  assert.strictEqual(wall.passed, true);
  assert.strictEqual(game.score, 0);
});

test('SH8 a new round starts without a shield and with the counters at zero', () => {
  const game = createGame({ random: seeded(2) });
  game.press(0);
  game.shield = true;
  game.shieldsTaken = 3;
  game.shieldBreaks = 2;
  game.starsTaken = 4;
  game.reset();
  assert.strictEqual(game.shield, false);
  assert.strictEqual(game.shieldsTaken, 0);
  assert.strictEqual(game.shieldBreaks, 0);
  assert.strictEqual(game.starsTaken, 0);
  assert.strictEqual(game.shieldPickups.length, 0);
});

test('SH9 picking up a star counts it', () => {
  const game = createGame({ random: seeded(4), stars: true, pickRandom: () => 0 });
  game.press(0);
  const wall = game.walls[0];
  const p = game.starPos(wall);
  wall.x = game.ghost.x;
  game.ghost.y = p.y - game.ghost.h / 2;
  game.ghost.vy = 0;
  game.update(DT, 10);
  assert.strictEqual(game.starsTaken, 1);
});

test('SH10 the menu passes the shields option to both versions', () => {
  for (const id of ['kiro', 'danieli'.replace('danieli', 'acciaieria')]) {
    const ctl = Menu.createController({ Game, random: seeded(1), shields: true, shieldRandom: () => 0 });
    const it = ctl.items().find((i) => i.id === id);
    ctl.click(it.x + 5, it.y + 5);
    assert.ok(ctl.game.walls.every((w) => w.shield || w.star), id + ' has shields');
  }
  const off = Menu.createController({ Game, random: seeded(1) });
  const k = off.items().find((i) => i.id === 'kiro');
  off.click(k.x + 5, k.y + 5);
  assert.ok(off.game.walls.every((w) => !w.shield), 'no shields unless asked');
});
