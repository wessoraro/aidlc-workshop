'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createGame, CONFIG } = require('../src/game.js');
const masks = require('../src/bird-masks.js');
const tool = require('../tools/make-bird-masks.js');

const DT = 1 / 60;
const ROOT = path.join(__dirname, '..');

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// Acciaieria rules without the bird picture outline (square box of the mask size).
function acciaieria(opts) {
  return createGame(Object.assign({ random: seeded(1), pickRandom: seeded(99), lives: CONFIG.LIVES, looks: CONFIG.LOOKS, frames: 4 }, opts));
}

// Keeps Ghosty in the middle of the next gap every step, so no collision happens.
function fly(game, steps, onStep) {
  if (game.state === 'ready') game.press(0);
  for (let i = 0; i < steps; i++) {
    const g = game.ghost;
    const next = game.walls.find((w) => w.x + CONFIG.WALL_WIDTH >= g.x - g.w);
    g.y = next.gapY + next.gapSize / 2 - g.h / 2;
    g.vy = 0;
    game.update(DT, i * 16);
    if (onStep) onStep(i);
  }
}

// Puts Ghosty inside the top part of the first wall, then runs one tiny step.
function crash(game, nowMs) {
  game.ghost.y = 100;
  game.ghost.vy = 0;
  game.walls[0].x = game.ghost.x;
  game.walls[0].gapY = 400;
  return game.update(1e-6, nowMs || 0);
}

// ---- Step 2: the runner works -------------------------------------------------------------

test('NFR2 the unit test runner runs this file and the Kiro game is unchanged by default', () => {
  const game = createGame();
  assert.strictEqual(game.lives, 1);
  assert.strictEqual(game.ghost.size, CONFIG.GHOST_SIZE);
  assert.strictEqual(game.walls[0].look, undefined);
  assert.strictEqual(game.walls[0].star, undefined);
});

// ---- Step 4: bird outline data ------------------------------------------------------------

test('FR7.1 masks exist for all four bird frames, each with visible pixels and the drawn size', () => {
  assert.strictEqual(masks.width, CONFIG.BIRD_W);
  assert.strictEqual(masks.height, CONFIG.BIRD_H);
  assert.strictEqual(masks.frames.length, CONFIG.BIRD_FRAMES);
  for (const f of masks.frames) {
    assert.strictEqual(f.rows.length, CONFIG.BIRD_H);
    for (const r of f.rows) assert.strictEqual(r.length, CONFIG.BIRD_W);
    const visible = f.rows.join('').split('1').length - 1;
    assert.ok(visible > 0.4 * f.draw.dw * f.draw.dh, 'bird fills most of its box');
    assert.ok(visible <= f.draw.dw * f.draw.dh);
  }
});

test('FR7.1 a mask follows the drawn scale: the bird is cut and scaled to fit the drawn size', () => {
  for (const f of masks.frames) {
    const scale = Math.min(CONFIG.BIRD_W / f.crop.sw, CONFIG.BIRD_H / f.crop.sh);
    assert.ok(Math.abs(f.draw.dw - f.crop.sw * scale) <= 1);
    assert.ok(Math.abs(f.draw.dh - f.crop.sh * scale) <= 1);
    assert.ok(f.draw.dx >= 0 && f.draw.dx + f.draw.dw <= CONFIG.BIRD_W);
  }
  // Transparent corners exist: the bird is not the whole box.
  const f = masks.frames[0];
  assert.strictEqual(f.rows[0][0], '0');
  assert.strictEqual(f.rows[CONFIG.BIRD_H - 1][CONFIG.BIRD_W - 1], '0');
});

test('FR7.1 src/bird-masks.js is what the tool makes from the pictures now', () => {
  const made = tool.buildMasks();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(made)), JSON.parse(JSON.stringify(masks)));
});

test('FR7.1 the PNG reader handles all five filter types', () => {
  const w = 3, h = 5, bpp = 4, stride = w * bpp;
  const pix = [];
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < stride; x++) row.push((x * 37 + y * 91 + (x * y) % 7) & 255);
    pix.push(row);
  }
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : (pb <= pc ? b : c);
  };
  const raw = [];
  for (let y = 0; y < h; y++) {
    raw.push(y); // filter type 0..4, one for each row
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? pix[y][x - bpp] : 0;
      const b = y > 0 ? pix[y - 1][x] : 0;
      const c = x >= bpp && y > 0 ? pix[y - 1][x - bpp] : 0;
      const pred = [0, a, b, Math.floor((a + b) / 2), paeth(a, b, c)][y];
      raw.push((pix[y][x] - pred) & 255);
    }
  }
  const chunk = (type, body) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    return Buffer.concat([len, Buffer.from(type, 'latin1'), body, Buffer.alloc(4)]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.from(raw))),
    chunk('IEND', Buffer.alloc(0))
  ]);
  const img = tool.decodePng(png);
  assert.strictEqual(img.width, w);
  assert.strictEqual(img.height, h);
  assert.deepStrictEqual(Array.from(img.data), [].concat(...pix));
  assert.throws(() => tool.decodePng(Buffer.from('not a png file')));
});

// ---- Step 6: business logic ---------------------------------------------------------------

test('FR3.2 each new pair of walls gets one of three looks with about equal chance', () => {
  const game = acciaieria();
  const seen = new Set();
  const counts = { steel: 0, hot: 0, crane: 0 };
  fly(game, 30000, () => game.walls.forEach((w) => {
    if (!seen.has(w)) { seen.add(w); counts[w.look]++; }
  }));
  assert.ok(seen.size >= 300, 'at least 300 pairs: ' + seen.size);
  for (const k of Object.keys(counts)) {
    assert.ok(counts[k] > seen.size * 0.2 && counts[k] < seen.size * 0.47, k + ' ' + counts[k] + ' of ' + seen.size);
  }
});

test('FR3.2 the gap size and the collision column do not depend on the look', () => {
  const game = acciaieria();
  const sizes = new Set();
  fly(game, 6000, () => game.walls.forEach((w) => sizes.add(w.gapSize)));
  assert.deepStrictEqual([...sizes], [CONFIG.GAP_SIZE]);
  // Whatever the look, a wall collides only inside the same WALL_WIDTH column.
  for (const look of CONFIG.LOOKS) {
    const g = acciaieria();
    g.press(0);
    g.walls[0].look = look;
    g.walls[0].x = g.ghost.x + CONFIG.WALL_WIDTH + 1; // just right of Ghosty
    g.walls[0].gapY = 400;
    g.ghost.y = 100; g.ghost.vy = 0;
    assert.strictEqual(g.update(1e-6, 0), null, look + ' beside the column');
    g.walls[0].x = g.ghost.x;
    assert.strictEqual(g.update(1e-6, 0), 'lostLife', look + ' inside the column');
  }
});

test('FR4.2 a hit costs a life and play carries on at once, with no pause', () => {
  const game = acciaieria();
  game.press(0);
  game.score = 4;
  game.speed = 190;
  const hitWall = game.walls[0];
  assert.strictEqual(crash(game), 'lostLife');
  assert.strictEqual(game.lives, 2);
  assert.strictEqual(game.state, 'playing', 'no pause state');
  assert.strictEqual(game.blinkLeft, CONFIG.BLINK_MS);
  assert.strictEqual(game.blinkWall, hitWall, 'the obstacle he hit is the one that blinks');
  const x0 = game.walls[0].x;
  assert.strictEqual(game.update(DT, 0), null);
  assert.ok(game.walls[0].x < x0, 'the walls keep moving');
  assert.strictEqual(game.press(0), 'flap', 'the player can flap straight away');
  assert.strictEqual(game.score, 4);
  assert.strictEqual(game.speed, 190);
});

test('FR4.2 while blinking Ghosty cannot be hit, and after the blink he can again', () => {
  const game = acciaieria();
  game.press(0);
  assert.strictEqual(crash(game), 'lostLife');
  // Still inside the wall, and on the ground: no second life is lost while blinking.
  for (let i = 0; i < 30; i++) {
    game.ghost.y = 100; game.ghost.vy = 0; game.walls[0].x = game.ghost.x;
    assert.strictEqual(game.update(DT, 0), null);
  }
  game.ghost.y = CONFIG.HEIGHT; game.ghost.vy = 300;
  assert.strictEqual(game.update(DT, 0), null);
  assert.ok(game.ghost.y + game.ghost.h <= CONFIG.HEIGHT - CONFIG.GROUND_HEIGHT, 'the ground holds him up while he blinks');
  assert.strictEqual(game.lives, 2);
  for (let i = 0; i < 80 && game.blinkLeft > 0; i++) game.update(DT, 0);
  assert.strictEqual(game.blinkLeft, 0);
  assert.strictEqual(game.blinkWall, null);
  assert.strictEqual(crash(game), 'lostLife', 'after the blink a hit costs a life again');
  assert.strictEqual(game.lives, 1);
});

test('FR4.2 the wall he flew into gives no point, and a ground hit bounces him up', () => {
  const game = acciaieria();
  game.press(0);
  game.score = 2;
  const hitWall = game.walls[0];
  crash(game);
  assert.strictEqual(hitWall.passed, true);
  for (let i = 0; i < 200 && game.walls.includes(hitWall); i++) {
    game.ghost.y = 100; game.ghost.vy = 0;
    game.update(DT, 0);
  }
  assert.strictEqual(game.score, 2, 'no point for the wall that was hit');
  const g2 = acciaieria();
  g2.press(0);
  g2.walls.forEach((w) => { w.x += 1000; });
  g2.ghost.y = CONFIG.HEIGHT - CONFIG.GROUND_HEIGHT - g2.ghost.h + 2; g2.ghost.vy = 100;
  assert.strictEqual(g2.update(1e-6, 0), 'lostLife');
  assert.strictEqual(g2.blinkWall, null, 'nothing but Ghosty blinks after a ground hit');
  assert.ok(g2.ghost.vy < 0, 'he bounces up off the ground');
});

test('FR4.3 the round ends when the third life is lost, with the final score', () => {
  const game = acciaieria();
  game.press(0);
  game.score = 6;
  for (let life = 0; life < 2; life++) {
    assert.strictEqual(crash(game), 'lostLife');
    for (let i = 0; i < 80 && game.blinkLeft > 0; i++) game.update(DT, 0);
    assert.strictEqual(game.state, 'playing');
  }
  assert.strictEqual(game.lives, 1);
  assert.strictEqual(crash(game, 5000), 'over');
  assert.strictEqual(game.state, 'over');
  assert.strictEqual(game.lives, 0);
  assert.strictEqual(game.score, 6);
});

test('FR4.1 a new Acciaieria round has three lives and a restart gives them back', () => {
  const game = acciaieria();
  assert.strictEqual(game.lives, 3);
  game.press(0);
  crash(game);
  assert.strictEqual(game.lives, 2);
  game.reset();
  assert.strictEqual(game.lives, 3);
  assert.strictEqual(game.score, 0);
  assert.strictEqual(game.state, 'ready');
});

test('FR5.1 about 1 in 8 new pairs of walls carry a star', () => {
  const game = acciaieria({ stars: true, pickRandom: seeded(7) });
  const seen = new Set();
  let stars = 0;
  fly(game, 60000, () => game.walls.forEach((w) => {
    if (!seen.has(w)) { seen.add(w); if (w.star) stars++; }
  }));
  assert.ok(seen.size >= 800, 'pairs ' + seen.size);
  const per800 = stars * 800 / seen.size;
  assert.ok(per800 >= 60 && per800 <= 140, 'stars per 800 pairs: ' + per800);
  assert.strictEqual(createGame({ random: seeded(1) }).walls.every((w) => !w.star), true, 'the Kiro version has no stars');
});

test('FR5.2 flying through a star adds the bonus once, and the star disappears', () => {
  assert.strictEqual(CONFIG.STAR_POINTS, 10);
  const game = acciaieria({ stars: true });
  game.press(0);
  game.score = 3;
  const wall = game.walls[0];
  wall.star = { taken: false };
  wall.x = game.ghost.x;                       // star at the middle of the gap, over Ghosty's column
  wall.gapY = game.ghost.y + game.ghost.h / 2 - wall.gapSize / 2;
  game.ghost.vy = 0;
  assert.strictEqual(game.update(1e-6, 1000), null);
  assert.strictEqual(game.score, 3 + CONFIG.STAR_POINTS);
  assert.strictEqual(wall.star.taken, true);
  assert.strictEqual(game.pickups.length, 1);
  assert.strictEqual(game.pickups[0].at, 1000);
  game.ghost.vy = 0;
  game.update(1e-6, 1010);
  assert.strictEqual(game.score, 3 + CONFIG.STAR_POINTS, 'not counted twice');
});

test('FR7.1 a transparent corner of the bird does not collide, a visible pixel does', () => {
  const corner = { width: 4, height: 4, frames: [{ rows: ['1110', '1111', '1111', '1111'] }] };
  const solid = { width: 4, height: 4, frames: [{ rows: ['1111', '1111', '1111', '1111'] }] };
  const setup = (m) => {
    const g = createGame({ random: seeded(3), outline: m });
    g.press(0);
    g.ghost.y = 100; g.ghost.vy = 0;
    g.walls[0].x = g.ghost.x + 3;  // only the last column of the bird overlaps the wall
    g.walls[0].gapY = 101;         // the wall covers y below 101 only at row 0 of that column
    return g;
  };
  assert.strictEqual(setup(corner).update(1e-6, 0), null, 'transparent corner');
  assert.strictEqual(setup(solid).update(1e-6, 0), 'over', 'visible pixel');
  // The Kiro square of the same size would have collided.
  const box = createGame({ random: seeded(3) });
  box.press(0);
  box.ghost.y = 100; box.ghost.vy = 0;
  box.walls[0].x = box.ghost.x + box.ghost.size - 1;
  box.walls[0].gapY = 101;
  assert.strictEqual(box.update(1e-6, 0), 'over');
});

test('FR7.1 the ground is hit by visible pixels only and each frame has its own outline', () => {
  const m = { width: 4, height: 4, frames: [{ rows: ['1111', '1111', '1111', '0000'] }, { rows: ['1111', '1111', '1111', '1111'] }] };
  const groundY = CONFIG.HEIGHT - CONFIG.GROUND_HEIGHT;
  const g = createGame({ random: seeded(3), outline: m });
  g.press(0);
  g.walls.forEach((w) => { w.x += 5000; });
  g.ghost.y = groundY - 4 + 0.5; g.ghost.vy = 0;       // the empty bottom row reaches the ground
  g.birdFrame = 0;
  assert.strictEqual(g.update(1e-6, 0), null);
  g.ghost.y = groundY - 4 + 0.5; g.ghost.vy = 0;
  g.birdFrame = 1;                                      // the second picture has a visible bottom row
  g.flapTime = 0.1;                                     // update() picks frame 1 for this time
  assert.strictEqual(g.update(1e-6, 0), 'over');
});

test('FR7.2 decorations never collide: a star glow, hearts and decoration data do not change collisions', () => {
  const game = acciaieria();
  game.press(0);
  game.ghost.vy = 0;
  game.pickups.push({ x: game.ghost.x + 10, y: game.ghost.y + 10, at: 0 }); // glow right on Ghosty
  game.clouds = [{ x: game.ghost.x, y: game.ghost.y, w: 100, h: 60 }];
  game.walls.forEach((w) => { w.x += 5000; });
  for (let i = 0; i < 20; i++) assert.strictEqual(game.update(DT, 0), null);
  assert.strictEqual(game.lives, 3);
});

test('FR7.3 Acciaieria and Kiro give equal gaps, wall positions and scores until the first collision', () => {
  const kiro = createGame({ random: seeded(21) });
  const dan = createGame({ random: seeded(21), pickRandom: seeded(5), lives: 3, looks: CONFIG.LOOKS });
  kiro.press(0); dan.press(0);
  for (let i = 0; i < 3000; i++) {
    for (const game of [kiro, dan]) {
      const g = game.ghost;
      const next = game.walls.find((w) => w.x + CONFIG.WALL_WIDTH >= g.x - 50);
      g.y = next.gapY + next.gapSize / 2 - g.h / 2;
      g.vy = 0;
      assert.strictEqual(game.update(DT, i * 16), null);
    }
    assert.strictEqual(dan.score, kiro.score);
    assert.strictEqual(dan.speed, kiro.speed);
    assert.deepStrictEqual(dan.walls.map((w) => [w.x, w.gapY, w.gapSize]), kiro.walls.map((w) => [w.x, w.gapY, w.gapSize]));
  }
  assert.ok(kiro.score > 10);
});

test('FR3.1 the bird frame changes 8 to 12 times a second, in the order 1, 2, 3, 4', () => {
  const game = acciaieria();
  const frames = [];
  fly(game, 60, () => { if (frames[frames.length - 1] !== game.birdFrame) frames.push(game.birdFrame); });
  const changes = frames.length - 1;
  assert.ok(changes >= 8 && changes <= 12, 'changes in one second: ' + changes);
  assert.ok(CONFIG.BIRD_FPS >= 8 && CONFIG.BIRD_FPS <= 12);
  for (let i = 1; i < frames.length; i++) assert.strictEqual(frames[i], (frames[i - 1] + 1) % 4);
});

// ---- Step 8: frontend behavior (fake canvas, fake pictures, fake sounds) -------------------

const Theme = require('../src/theme.js');
const Menu = require('../src/menu.js');
const Game = require('../src/game.js');
const main = require('../src/main.js');

// A canvas context that records every drawing call in order.
function recCtx() {
  const ops = [];
  const ctx = {
    ops,
    fillStyle: '', font: '', textAlign: '',
    fillRect(x, y, w, h) { ops.push({ op: 'fillRect', style: this.fillStyle, x, y, w, h }); },
    fillText(text, x, y) { ops.push({ op: 'fillText', text: String(text), x, y }); },
    drawImage(img, ...args) { ops.push({ op: 'drawImage', name: img.name, args, x: args.length === 4 ? args[0] : args[4] }); }
  };
  return ctx;
}
const imgOps = (ctx, name) => ctx.ops.filter((o) => o.op === 'drawImage' && o.name === name);
const firstIdx = (ctx, name) => ctx.ops.findIndex((o) => o.op === 'drawImage' && o.name === name);

// Stand-in picture loader. Rejects the named files (without .png) and records every request.
function makeLoader(rejectNames, throwNames) {
  const requests = [];
  const fn = (p, done) => {
    requests.push(p);
    const name = path.basename(p, '.png');
    if (throwNames && throwNames.includes(name)) throw new Error('loader crashed');
    if (rejectNames && rejectNames.includes(name)) done(new Error('cannot load ' + p));
    else done(null, { name, width: 100, height: 100 });
  };
  fn.requests = requests;
  return fn;
}

function setup(opts) {
  opts = opts || {};
  const played = [];
  const loader = makeLoader(opts.reject, opts.throwOn);
  const assets = Theme.createAssets(loader);
  const ctl = Menu.createController({ Game, random: seeded(opts.seed || 1), masks, play: (n) => played.push(n) });
  const images = { ghost: { name: 'ghosty' } };
  return { ctl, assets, played, loader, images, ctx: recCtx() };
}

function choose(ctl, id) {
  const it = ctl.items().find((i) => i.id === id);
  assert.ok(it, id + ' is on the screen');
  return ctl.click(it.x + 5, it.y + 5);
}

// Keeps Ghosty in the next gap, then advances the controller one step.
function step(ctl, now) {
  const g = ctl.game.ghost;
  const next = ctl.game.walls.find((w) => w.x + Game.CONFIG.WALL_WIDTH >= g.x - g.w);
  g.y = next.gapY + next.gapSize / 2 - g.h / 2;
  g.vy = 0;
  return ctl.update(DT, now);
}

test('FR1.1 the start menu shows the choices Kiro and Acciaieria and the title, and no round runs', () => {
  const s = setup();
  assert.strictEqual(s.ctl.screen, 'start');
  main.render(s.ctx, s.ctl, s.assets, s.images, 0);
  const texts = s.ctx.ops.filter((o) => o.op === 'fillText').map((o) => o.text);
  assert.ok(texts.includes('Kiro'));
  assert.ok(texts.includes('Acciaieria'));
  assert.ok(texts.includes('Flappy Kiro'));
  assert.strictEqual(imgOps(s.ctx, 'ui_acciaieria').length, 0);
  assert.strictEqual(s.ctl.game, null);
});

test('FR1.2 a click on Acciaieria readies that version and nothing moves until the first space press', () => {
  const s = setup();
  assert.strictEqual(choose(s.ctl, 'acciaieria'), 'acciaieria');
  assert.strictEqual(s.ctl.screen, 'game');
  assert.strictEqual(s.ctl.version, 'acciaieria');
  assert.strictEqual(s.ctl.game.state, 'ready');
  assert.strictEqual(s.ctl.game.lives, 3);
  const y = s.ctl.game.ghost.y, x = s.ctl.game.walls[0].x;
  for (let i = 0; i < 60; i++) s.ctl.update(DT, i * 16);
  assert.strictEqual(s.ctl.game.ghost.y, y);
  assert.strictEqual(s.ctl.game.walls[0].x, x);
  assert.strictEqual(s.ctl.click(1, 1), null, 'a click outside the choices does nothing');
  assert.strictEqual(s.ctl.key('Space', 0), 'start');
  assert.strictEqual(s.ctl.game.state, 'playing');
  assert.deepStrictEqual(s.played, ['jump']);
});

test('FR1.3 the Kiro version plays with the Kiro look and the one-collision rule', () => {
  const s = setup();
  choose(s.ctl, 'kiro');
  assert.strictEqual(s.ctl.version, 'kiro');
  assert.strictEqual(s.ctl.game.lives, 1);
  s.ctl.key('Space', 0);
  main.render(s.ctx, s.ctl, s.assets, s.images, 0);
  assert.deepStrictEqual(s.ctx.ops.filter((o) => o.op === 'drawImage').map((o) => o.name), ['ghosty'], 'only ghosty.png is drawn');
  assert.ok(s.ctx.ops.some((o) => o.op === 'fillRect' && o.style === '#4caf7a'), 'green walls');
  s.ctl.game.ghost.y = 100; s.ctl.game.ghost.vy = 0;
  s.ctl.game.walls[0].x = s.ctl.game.ghost.x; s.ctl.game.walls[0].gapY = 400;
  assert.strictEqual(s.ctl.update(1e-6, 0), 'over');
  assert.deepStrictEqual(s.played, ['jump', 'over']);
});

test('FR2.1 Escape opens the in-game menu with four entries and the game stops', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  for (let i = 0; i < 5; i++) step(s.ctl, i * 16);
  assert.strictEqual(s.ctl.key('Escape', 0), 'menu-open');
  assert.ok(s.ctl.menuVisible());
  assert.deepStrictEqual(s.ctl.items().map((i) => i.id), ['resume', 'restart', 'back', 'sound']);
  const y = s.ctl.game.ghost.y, x = s.ctl.game.walls[0].x;
  for (let i = 0; i < 30; i++) s.ctl.update(DT, 0);
  assert.strictEqual(s.ctl.game.ghost.y, y);
  assert.strictEqual(s.ctl.game.walls[0].x, x);
  assert.strictEqual(s.ctl.key('Space', 0), null, 'space does nothing while the menu is open');
  main.render(s.ctx, s.ctl, s.assets, s.images, 0);
  const texts = s.ctx.ops.filter((o) => o.op === 'fillText').map((o) => o.text);
  for (const t of ['Resume', 'Restart', 'Back to the menu', 'Sound: on']) assert.ok(texts.includes(t), t);
  assert.strictEqual(s.ctl.key('Escape', 0), 'menu-close');
  assert.ok(!s.ctl.menuVisible());
});

test('FR2.2 the game over screen shows the menu without Resume', () => {
  const s = setup();
  choose(s.ctl, 'kiro');
  s.ctl.key('Space', 0);
  s.ctl.game.state = 'over';
  assert.ok(s.ctl.menuVisible());
  assert.deepStrictEqual(s.ctl.items().map((i) => i.id), ['restart', 'back', 'sound']);
  assert.strictEqual(s.ctl.key('Escape', 0), null);
  main.render(s.ctx, s.ctl, s.assets, s.images, 0);
  const texts = s.ctx.ops.filter((o) => o.op === 'fillText').map((o) => o.text);
  assert.ok(texts.includes('Restart') && !texts.includes('Resume'));
});

test('FR2.3 Resume keeps the score, Restart starts again at 0 with three lives, Back shows the start menu', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  s.ctl.game.score = 7;
  s.ctl.key('Escape', 0);
  choose(s.ctl, 'resume');
  assert.strictEqual(s.ctl.menuOpen, false);
  assert.strictEqual(s.ctl.game.score, 7);
  assert.strictEqual(s.ctl.game.state, 'playing');
  s.ctl.game.lives = 1;
  s.ctl.key('Escape', 0);
  choose(s.ctl, 'restart');
  assert.strictEqual(s.ctl.version, 'acciaieria');
  assert.strictEqual(s.ctl.game.score, 0);
  assert.strictEqual(s.ctl.game.lives, 3);
  assert.strictEqual(s.ctl.game.state, 'ready');
  s.ctl.key('Space', 0);
  s.ctl.key('Escape', 0);
  choose(s.ctl, 'back');
  assert.strictEqual(s.ctl.screen, 'start');
  assert.deepStrictEqual(s.ctl.items().map((i) => i.id), ['kiro', 'acciaieria']);
});

test('FR2.4 the sound setting silences the jump and game over sounds and the menu shows its state', () => {
  const s = setup();
  choose(s.ctl, 'kiro');
  s.ctl.key('Escape', 0);
  assert.strictEqual(s.ctl.items().find((i) => i.id === 'sound').label, 'Sound: on');
  choose(s.ctl, 'sound');
  assert.strictEqual(s.ctl.items().find((i) => i.id === 'sound').label, 'Sound: off');
  assert.ok(s.ctl.menuOpen, 'the menu stays open after the switch');
  choose(s.ctl, 'resume');
  s.ctl.key('Space', 0);
  s.ctl.game.ghost.y = 100; s.ctl.game.ghost.vy = 0;
  s.ctl.game.walls[0].x = s.ctl.game.ghost.x; s.ctl.game.walls[0].gapY = 400;
  assert.strictEqual(s.ctl.update(1e-6, 0), 'over');
  assert.deepStrictEqual(s.played, [], 'no sound while off');
  choose(s.ctl, 'sound');
  assert.strictEqual(s.ctl.key('Space', 10000), 'restart');
  assert.deepStrictEqual(s.played, ['jump'], 'on again');
});

test('FR4.3 the game over sound plays once, on the third life, and not for a lost life', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  s.played.length = 0;
  for (let life = 0; life < 3; life++) {
    s.ctl.game.ghost.y = 100; s.ctl.game.ghost.vy = 0;
    s.ctl.game.walls[0].x = s.ctl.game.ghost.x; s.ctl.game.walls[0].gapY = 400;
    s.ctl.update(1e-6, 0);
    for (let i = 0; i < 80 && s.ctl.game.blinkLeft > 0; i++) s.ctl.update(DT, 0);
  }
  assert.strictEqual(s.ctl.game.state, 'over');
  assert.deepStrictEqual(s.played, ['over']);
});

test('FR3.1 the bird pictures are drawn in the order 1, 2, 3, 4, changing 8 to 12 times a second', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  const names = [];
  for (let i = 0; i < 60; i++) {
    step(s.ctl, i * 16);
    const ctx = recCtx();
    main.render(ctx, s.ctl, s.assets, s.images, i * 16);
    const bird = ctx.ops.find((o) => o.op === 'drawImage' && /^bird_flap_0/.test(o.name));
    if (names[names.length - 1] !== bird.name) names.push(bird.name);
  }
  const changes = names.length - 1;
  assert.ok(changes >= 8 && changes <= 12, 'changes ' + changes);
  names.forEach((n, i) => assert.strictEqual(n, 'bird_flap_0' + ((i % 4) + 1)));
});

test('FR3.3 FR3.4 skyline and clouds move left slower than the walls, the ground moves with them', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  const g = s.ctl.game;
  const at = (dist) => {
    g.distance = dist;
    const ctx = recCtx();
    main.render(ctx, s.ctl, s.assets, s.images, 0);
    return {
      sky: imgOps(ctx, 'background_factory')[0].args[0],
      cloud: imgOps(ctx, 'cloud_large')[0].args[0],
      ground: imgOps(ctx, 'ground_tile')[0].args[4]
    };
  };
  const a = at(0), b = at(40);
  assert.ok(b.sky < a.sky && a.sky - b.sky < 40, 'skyline moves left, slower than the 40 px of the walls');
  assert.ok(b.cloud < a.cloud && a.cloud - b.cloud < 40, 'clouds move left, slower than the walls');
  assert.ok(b.ground < a.ground, 'ground moves left');
  assert.ok(Math.abs((a.ground - b.ground) - 40) < 1e-9, 'ground moves as fast as the walls');
});

test('FR3.4 the ground picture is drawn without its logo panel', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  const ctx = recCtx();
  main.render(ctx, s.ctl, s.assets, s.images, 0);
  const a = imgOps(ctx, 'ground_tile')[0].args;
  assert.ok(a[1] + a[3] <= 950, 'source part ends before the logo panel at x 965 of 1205');
});

test('FR3.5 the score is written over the score panel, and the game over plate is drawn on game over', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  s.ctl.game.score = 12;
  const ctx = recCtx();
  main.render(ctx, s.ctl, s.assets, s.images, 0);
  const panel = firstIdx(ctx, 'ui_score');
  const text = ctx.ops.findIndex((o) => o.op === 'fillText' && o.text === '012');
  assert.ok(panel >= 0 && text > panel, 'number after the panel');
  // The panel's printed "000" is covered before the live score is written, and the score is written once.
  const cover = ctx.ops.findIndex((o, i) => i > panel && o.op === 'fillRect' && o.style === Theme.LOOK.SCORE_COVER);
  assert.ok(cover > panel && cover < text, 'printed digits covered between the panel and the score');
  const scores = ctx.ops.filter((o) => o.op === 'fillText' && /^\d+$/.test(o.text));
  assert.deepStrictEqual(scores.map((o) => o.text), ['012'], 'only one score is drawn');
  s.ctl.game.score = 13;
  const ctx3 = recCtx();
  main.render(ctx3, s.ctl, s.assets, s.images, 0);
  assert.ok(ctx3.ops.some((o) => o.op === 'fillText' && o.text === '013'), 'the drawn score follows the game score');
  s.ctl.game.score = 1234;
  const ctx4 = recCtx();
  main.render(ctx4, s.ctl, s.assets, s.images, 0);
  assert.ok(ctx4.ops.some((o) => o.op === 'fillText' && o.text === '1234'), 'a score over 999 is drawn in full');
  s.ctl.game.score = 12;
  assert.strictEqual(firstIdx(ctx, 'ui_game_over'), -1);
  s.ctl.game.state = 'over';
  const ctx2 = recCtx();
  main.render(ctx2, s.ctl, s.assets, s.images, 0);
  assert.ok(firstIdx(ctx2, 'ui_game_over') >= 0);
  assert.ok(ctx2.ops.some((o) => o.op === 'fillText' && o.text === 'Score: 12'));
});

test('FR3.6 layer order in one frame', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  s.ctl.game.walls.forEach((w) => { w.look = 'steel'; });
  s.ctl.game.walls[0].star = { taken: false };
  const ctx = recCtx();
  main.render(ctx, s.ctl, s.assets, s.images, 0);
  assert.strictEqual(ctx.ops[0].op, 'fillRect', 'sky first');
  assert.strictEqual(ctx.ops[0].style, Theme.LOOK.SKY);
  const order = ['cloud_large', 'background_factory', 'sign_tomorrow', 'pipe_steel_top', 'collectible_star', 'bird_flap_01', 'ground_tile', 'ui_score', 'heart_01'];
  const idx = order.map((n) => firstIdx(ctx, n));
  idx.forEach((v, i) => assert.ok(v >= 0, order[i] + ' is drawn'));
  for (let i = 1; i < idx.length; i++) assert.ok(idx[i] > idx[i - 1], order[i] + ' after ' + order[i - 1]);
});

test('FR4.2 after a lost life Ghosty and the obstacle he hit blink, the other walls do not', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  const game = s.ctl.game;
  game.walls.forEach((w) => { w.look = 'steel'; });
  game.walls[1].look = 'hot';
  game.ghost.y = 100; game.ghost.vy = 0;
  game.walls[0].x = game.ghost.x; game.walls[0].gapY = 400;
  s.ctl.update(1e-6, 0);
  assert.strictEqual(game.blinkWall, game.walls[0]);
  let hiddenFrames = 0, shownFrames = 0;
  for (let i = 0; i < 50 && game.blinkLeft > 0; i++) {
    const ctx = recCtx();
    main.render(ctx, s.ctl, s.assets, s.images, i * 16);
    const bird = ctx.ops.some((o) => o.op === 'drawImage' && /^bird_flap_0/.test(o.name));
    const steel = imgOps(ctx, 'pipe_steel_top').length;
    assert.ok(imgOps(ctx, 'pipe_hot_top').length > 0, 'a wall he did not hit is always drawn');
    if (game.blinkHidden()) {
      hiddenFrames++;
      assert.ok(!bird, 'Ghosty is hidden in the off part of the blink');
    } else {
      shownFrames++;
      assert.ok(bird && steel > 0, 'Ghosty and the hit wall are shown in the on part of the blink');
    }
    game.ghost.y = 100; game.ghost.vy = 0;
    s.ctl.update(DT, i * 16);
  }
  assert.ok(hiddenFrames > 0 && shownFrames > 0, 'both blink parts happen: ' + hiddenFrames + ' / ' + shownFrames);
});

test('FR4.1 one heart is drawn for each life left', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  const hearts = (ctx) => ctx.ops.filter((o) => o.op === 'drawImage' && /^heart_/.test(o.name)).map((o) => o.name);
  let ctx = recCtx();
  main.render(ctx, s.ctl, s.assets, s.images, 0);
  assert.deepStrictEqual(hearts(ctx), ['heart_01', 'heart_02', 'heart_03']);
  s.ctl.key('Space', 0);
  s.ctl.game.ghost.y = 100; s.ctl.game.ghost.vy = 0;
  s.ctl.game.walls[0].x = s.ctl.game.ghost.x; s.ctl.game.walls[0].gapY = 400;
  s.ctl.update(1e-6, 0);
  ctx = recCtx();
  main.render(ctx, s.ctl, s.assets, s.images, 0);
  assert.deepStrictEqual(hearts(ctx), ['heart_01', 'heart_02']);
  // The Kiro version shows no hearts.
  const k = setup();
  choose(k.ctl, 'kiro');
  ctx = recCtx();
  main.render(ctx, k.ctl, k.assets, k.images, 0);
  assert.deepStrictEqual(hearts(ctx), []);
});

test('FR5.3 the glow is drawn briefly where a star was picked up and does not collide', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  const g = s.ctl.game;
  g.score = 3;
  g.walls[0].star = { taken: false };
  g.walls[0].x = g.ghost.x;
  g.walls[0].gapY = g.ghost.y + g.ghost.h / 2 - g.walls[0].gapSize / 2;
  g.ghost.vy = 0;
  assert.strictEqual(s.ctl.update(1e-6, 1000), null);
  assert.strictEqual(g.score, 3 + Game.CONFIG.STAR_POINTS);
  let ctx = recCtx();
  main.render(ctx, s.ctl, s.assets, s.images, 1100);
  assert.strictEqual(imgOps(ctx, 'collectible_star_glow').length, 1, 'glow shown 100 ms after');
  assert.ok(firstIdx(ctx, 'collectible_star_glow') < firstIdx(ctx, 'bird_flap_01'), 'glow is in the walls and stars layer');
  ctx = recCtx();
  main.render(ctx, s.ctl, s.assets, s.images, 1000 + Game.CONFIG.GLOW_MS);
  assert.strictEqual(imgOps(ctx, 'collectible_star_glow').length, 0, 'glow gone after GLOW_MS');
  assert.strictEqual(g.lives, 3);
  assert.strictEqual(g.state, 'playing');
});

test('FR6.1 a picture that cannot be loaded is drawn in the Kiro look and the game keeps working', () => {
  const s = setup({ reject: ['pipe_hot_top', 'ground_tile', 'bird_flap_01', 'heart_02', 'ui_score'] });
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  s.ctl.game.walls.forEach((w) => { w.look = 'hot'; });
  const ctx = recCtx();
  assert.doesNotThrow(() => main.render(ctx, s.ctl, s.assets, s.images, 0));
  assert.strictEqual(firstIdx(ctx, 'pipe_hot_top'), -1);
  assert.ok(firstIdx(ctx, 'pipe_hot_bottom') >= 0, 'the other half of the look still uses its picture');
  const top = s.ctl.game.walls[0];
  assert.ok(ctx.ops.some((o) => o.op === 'fillRect' && o.style === '#4caf7a' && o.x === top.x && o.h === top.gapY), 'green wall part');
  assert.ok(ctx.ops.some((o) => o.op === 'fillRect' && o.style === '#6b4f2a'), 'brown ground');
  assert.ok(imgOps(ctx, 'ghosty').length === 1, 'the Kiro ghost replaces the missing bird picture');
  assert.ok(ctx.ops.some((o) => o.op === 'fillText' && o.text === String(s.ctl.game.score)), 'plain score without the panel');
  for (let i = 0; i < 120; i++) step(s.ctl, i * 16);
  assert.strictEqual(s.ctl.game.state, 'playing');
});

test('FR6.1 with no Acciaieria picture at all and no outline file, both screens still draw and play', () => {
  const all = Theme.NAMES.slice();
  const s = setup({ reject: all.slice(0, 10), throwOn: all.slice(10) });
  assert.strictEqual(Object.keys(s.assets.failed).length, all.length);
  const ctl = Menu.createController({ Game, random: seeded(2), masks: null, play: () => {} });
  const ctx = recCtx();
  assert.doesNotThrow(() => main.render(ctx, ctl, s.assets, s.images, 0));
  choose(ctl, 'acciaieria');
  ctl.key('Space', 0);
  for (let i = 0; i < 30; i++) ctl.update(DT, i * 16);
  assert.doesNotThrow(() => main.render(ctx, ctl, s.assets, s.images, 0));
  assert.doesNotThrow(() => main.render(ctx, ctl, null, {}, 0));
});

test('NFR3 each Acciaieria picture is requested once, however long the game runs', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  for (let i = 0; i < 600; i++) {
    step(s.ctl, i * 16);
    main.render(recCtx(), s.ctl, s.assets, s.images, i * 16);
  }
  assert.strictEqual(s.loader.requests.length, 22);
  assert.strictEqual(new Set(s.loader.requests).size, 22);
  for (const p of s.loader.requests) assert.ok(fs.existsSync(path.join(ROOT, p)), p + ' exists');
});

test('FR7.4 after Back to the menu a new Kiro round has score 0 and the one-collision rule', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  s.ctl.key('Space', 0);
  s.ctl.game.score = 9;
  s.ctl.game.lives = 1;
  const old = s.ctl.game;
  s.ctl.key('Escape', 0);
  choose(s.ctl, 'back');
  choose(s.ctl, 'kiro');
  assert.notStrictEqual(s.ctl.game, old);
  assert.strictEqual(s.ctl.game.score, 0);
  assert.strictEqual(s.ctl.game.lives, 1);
  assert.strictEqual(s.ctl.game.state, 'ready');
  assert.strictEqual(s.ctl.version, 'kiro');
  assert.ok(s.ctl.game.walls.every((w) => !w.look && !w.star));
  s.ctl.key('Space', 0);
  s.ctl.game.ghost.y = 100; s.ctl.game.ghost.vy = 0;
  s.ctl.game.walls[0].x = s.ctl.game.ghost.x; s.ctl.game.walls[0].gapY = 400;
  assert.strictEqual(s.ctl.update(1e-6, 0), 'over');
});

test('NFR1 index.html loads plain scripts in order, and the sources have no module syntax or server calls', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const order = ['src/game.js', 'src/bird-masks.js', 'src/theme.js', 'src/menu.js', 'src/main.js'].map((f) => html.indexOf('<script src="' + f + '"'));
  order.forEach((v) => assert.ok(v >= 0));
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1]);
  assert.ok(!/type="module"/.test(html));
  for (const f of ['game', 'bird-masks', 'theme', 'menu', 'main']) {
    const src = fs.readFileSync(path.join(ROOT, 'src', f + '.js'), 'utf8');
    assert.ok(!/^\s*(import|export)\s/m.test(src), f + ' has no module syntax');
    assert.ok(!/\b(fetch|XMLHttpRequest)\b/.test(src), f + ' makes no server request');
  }
  const rules = fs.readFileSync(path.join(ROOT, 'src', 'game.js'), 'utf8');
  assert.ok(!/\b(document|new Image|new Audio|getContext)\b/.test(rules), 'game.js has no browser code');
});

// Touch: a tap does what the keys do.
test('TOUCH a tap picks a start menu entry, flaps in a round, and the pause button opens the menu', () => {
  const s = setup();
  const kiro = s.ctl.items().find((i) => i.id === 'kiro');
  main.pointerPress(s.ctl, kiro.x + 5, kiro.y + 5, 0);
  assert.strictEqual(s.ctl.screen, 'game');
  assert.strictEqual(s.ctl.version, 'kiro');
  assert.strictEqual(main.pointerPress(s.ctl, 200, 300, 10), 'start');
  assert.strictEqual(main.pointerPress(s.ctl, 200, 300, 20), 'flap');
  assert.strictEqual(s.ctl.menuOpen, false);
  main.pointerPress(s.ctl, main.PAUSE.x + 5, main.PAUSE.y + 5, 30);
  assert.strictEqual(s.ctl.menuOpen, true);
  const resume = s.ctl.items().find((i) => i.id === 'resume');
  main.pointerPress(s.ctl, resume.x + 5, resume.y + 5, 40);
  assert.strictEqual(s.ctl.menuOpen, false);
});

test('TOUCH a tap beside the game over menu plays again once the restart delay has passed', () => {
  const s = setup();
  choose(s.ctl, 'acciaieria');
  main.pointerPress(s.ctl, 200, 300, 0);
  s.ctl.game.state = 'over';
  s.ctl.game.overAt = 1000;
  assert.strictEqual(main.pointerPress(s.ctl, 20, 20, 1100), null, 'too soon');
  assert.strictEqual(s.ctl.game.state, 'over');
  assert.strictEqual(main.pointerPress(s.ctl, 20, 20, 2000), 'restart');
  assert.strictEqual(s.ctl.game.state, 'playing');
});

test('TOUCH the page fits any screen and blocks scrolling and zoom by touch', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(/name="viewport"[^>]*width=device-width/.test(html));
  assert.ok(/touch-action:\s*none/.test(html));
  assert.ok(/aspect-ratio:\s*3\s*\/\s*4/.test(html));
});