'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createGame, CONFIG } = require('../src/game.js');
const main = require('../src/main.js');

const DT = 1 / 60;

// Deterministic random numbers.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// Plays by placing Ghosty at the middle of the next gap each step, so no collision happens.
function autoplay(game, steps, onStep) {
  game.press(0);
  for (let i = 0; i < steps; i++) {
    const next = game.walls.find((w) => w.x + CONFIG.WALL_WIDTH >= game.ghost.x - game.ghost.size);
    game.ghost.y = next.gapY + next.gapSize / 2 - game.ghost.size / 2;
    game.ghost.vy = 0;
    game.update(DT, i * 16);
    if (onStep) onStep(i);
  }
}

test('FR1.1 walls scroll past Ghosty so he progresses to the right', () => {
  const game = createGame({ random: seeded(1) });
  game.press(0);
  const x0 = game.walls[0].x;
  const d0 = game.distance;
  game.update(DT, 0);
  assert.ok(game.distance > d0);
  assert.ok(game.walls[0].x < x0);
});

test('FR1.2 Ghosty descends with no key pressed', () => {
  const game = createGame({ random: seeded(1) });
  game.press(0);
  game.ghost.vy = 0;
  const y0 = game.ghost.y;
  for (let i = 0; i < 10; i++) game.update(DT, 0);
  assert.ok(game.ghost.y > y0);
});

test('FR1.3 Ghosty rises on a flap and never rises without one', () => {
  const game = createGame({ random: seeded(1) });
  game.press(0);
  game.update(DT, 0);
  let y = game.ghost.y;
  game.press(0); // flap
  game.update(DT, 0);
  assert.ok(game.ghost.y < y);
  game.ghost.vy = 0;
  y = game.ghost.y;
  for (let i = 0; i < 10; i++) {
    game.update(DT, 0);
    assert.ok(game.ghost.y >= y);
    y = game.ghost.y;
  }
});

test('FR2.1 walls come in pairs with a gap between top and bottom parts', () => {
  const game = createGame({ random: seeded(2) });
  assert.ok(game.walls.length >= 2);
  for (const w of game.walls) {
    assert.ok(w.gapY > 0, 'top part has height');
    assert.ok(w.gapSize > 0);
    assert.ok(w.gapY + w.gapSize < CONFIG.HEIGHT - CONFIG.GROUND_HEIGHT, 'bottom part has height');
  }
});

test('FR2.2 every gap has the same size', () => {
  const game = createGame({ random: seeded(3) });
  const sizes = new Set();
  autoplay(game, 1200, () => game.walls.forEach((w) => sizes.add(w.gapSize)));
  assert.strictEqual(sizes.size, 1);
});

test('FR2.3 gap heights vary and consecutive gaps stay reachable', () => {
  const game = createGame({ random: seeded(4) });
  const heights = [];
  const seen = new Set();
  autoplay(game, 3000, () => {
    game.walls.forEach((w) => {
      if (!seen.has(w)) { seen.add(w); heights.push(w.gapY); }
    });
  });
  assert.ok(heights.length >= 20);
  assert.ok(new Set(heights.slice(0, 20)).size > 1);
  for (let i = 1; i < heights.length; i++) {
    assert.ok(Math.abs(heights[i] - heights[i - 1]) <= CONFIG.MAX_GAP_SHIFT + 1e-9);
  }
});

test('FR3.1 passing a pair of walls adds one point', () => {
  const game = createGame({ random: seeded(5) });
  const scores = [];
  autoplay(game, 600, () => scores.push(game.score));
  assert.strictEqual(scores[0], 0);
  assert.ok(scores.includes(1));
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] - scores[i - 1] <= 1);
});

test('FR4.1 touching a wall ends the round', () => {
  const game = createGame({ random: seeded(6) });
  game.press(0);
  game.ghost.y = 100;
  game.ghost.vy = 0;
  game.walls[0].x = game.ghost.x;
  game.walls[0].gapY = 400; // Ghosty is above the gap, inside the top wall
  assert.strictEqual(game.update(DT, 0), 'over');
  assert.strictEqual(game.state, 'over');
});

test('FR4.2 touching the ground ends the round', () => {
  const game = createGame({ random: seeded(7) });
  game.press(0);
  game.walls.forEach((w) => { w.x += 5000; }); // keep walls away
  let result = null;
  for (let i = 0; i < 600 && !result; i++) result = game.update(DT, 0);
  assert.strictEqual(result, 'over');
  assert.ok(game.ghost.y + game.ghost.size >= CONFIG.HEIGHT - CONFIG.GROUND_HEIGHT);
});

test('FR5.1 nothing moves before the first spacebar press', () => {
  const game = createGame({ random: seeded(8) });
  const y0 = game.ghost.y;
  const x0 = game.walls[0].x;
  for (let i = 0; i < 60; i++) game.update(DT, 0);
  assert.strictEqual(game.state, 'ready');
  assert.strictEqual(game.ghost.y, y0);
  assert.strictEqual(game.walls[0].x, x0);
  game.press(0);
  assert.strictEqual(game.state, 'playing');
});

test('FR5.2 a spacebar press after game over starts a new round with score 0', () => {
  const game = createGame({ random: seeded(9) });
  game.press(0);
  game.score = 5;
  game.state = 'over';
  game.overAt = 1000;
  assert.strictEqual(game.press(1100), null, 'too soon after game over');
  assert.strictEqual(game.state, 'over');
  assert.strictEqual(game.press(1000 + CONFIG.RESTART_DELAY_MS), 'restart');
  assert.strictEqual(game.state, 'playing');
  assert.strictEqual(game.score, 0);
});

test('FR6.1 wall speed at score 10 is higher than at score 0 and stays within the cap', () => {
  const game = createGame({ random: seeded(10) });
  const speed0 = game.speed;
  let speedAt10 = null;
  autoplay(game, 6000, () => {
    if (game.score === 10 && speedAt10 === null) speedAt10 = game.speed;
    assert.ok(game.speed <= CONFIG.MAX_SPEED);
  });
  assert.ok(speedAt10 > speed0);
  assert.ok(game.score > 10);
});

test('FR6.2 gap size stays equal as speed rises', () => {
  const game = createGame({ random: seeded(11) });
  const sizes = new Set();
  const speeds = new Set();
  autoplay(game, 3000, () => {
    speeds.add(game.speed);
    game.walls.forEach((w) => sizes.add(w.gapSize));
  });
  assert.ok(speeds.size > 1);
  assert.strictEqual(sizes.size, 1);
});

test('FR6.2 gap height does not depend on the score', () => {
  // A constant random source gives the same height at every score if the score plays no part.
  const game = createGame({ random: () => 0.5 });
  const heights = new Set();
  autoplay(game, 3000, () => game.walls.forEach((w) => heights.add(w.gapY)));
  assert.ok(game.score >= 10);
  assert.strictEqual(heights.size, 1);
});

// Frontend

function fakeCtx() {
  const calls = { fillText: [], drawImage: [] };
  const ctx = {
    calls,
    fillRect() {},
    fillText(text) { calls.fillText.push(String(text)); },
    drawImage(img) { calls.drawImage.push(img); }
  };
  return ctx;
}

test('FR3.2 the score is drawn while playing', () => {
  const game = createGame({ random: seeded(12) });
  game.press(0);
  game.score = 7;
  const ctx = fakeCtx();
  main.drawFrame(ctx, game, {});
  assert.ok(ctx.calls.fillText.includes('7'));
  game.score = 8;
  const ctx2 = fakeCtx();
  main.drawFrame(ctx2, game, {});
  assert.ok(ctx2.calls.fillText.includes('8'));
});

test('FR4.3 the game over screen shows "game over" and the final score', () => {
  const game = createGame({ random: seeded(13) });
  game.press(0);
  game.score = 4;
  game.state = 'over';
  const ctx = fakeCtx();
  main.drawFrame(ctx, game, {});
  assert.ok(ctx.calls.fillText.includes('game over'));
  assert.ok(ctx.calls.fillText.some((t) => t.includes('4')));
});

test('FR7.1 the game draws Ghosty with ghosty.png and uses the three asset files', () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  for (const f of ['assets/ghosty.png', 'assets/jump.wav', 'assets/game_over.wav']) {
    assert.ok(src.includes(f), f + ' is named in main.js');
    assert.ok(fs.existsSync(path.join(root, f)), f + ' exists');
  }
  const game = createGame({ random: seeded(14) });
  const image = { name: 'ghosty' };
  const ctx = fakeCtx();
  main.drawFrame(ctx, game, { ghost: image });
  assert.deepStrictEqual(ctx.calls.drawImage, [image]);
});

test('NFR1 index.html has a canvas and loads both scripts; a failed sound does not crash', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(/<canvas[^>]*id="game"/.test(html));
  assert.ok(html.includes('src/game.js'));
  assert.ok(html.includes('src/main.js'));
  const rejecting = { play: () => Promise.reject(new Error('blocked')) };
  const throwing = { play() { throw new Error('no audio'); } };
  assert.doesNotThrow(() => main.playSound(rejecting));
  assert.doesNotThrow(() => main.playSound(throwing));
});
