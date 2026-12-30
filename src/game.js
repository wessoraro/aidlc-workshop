/* Flappy Kiro game rules. No browser code, so it runs in Node for tests. */
(function (root) {
  'use strict';

  // Tuning values: adjust these after playtesting.
  var CONFIG = {
    WIDTH: 480,
    HEIGHT: 640,
    GROUND_HEIGHT: 80,
    GHOST_X: 110,          // fixed screen position; walls scroll left
    GHOST_SIZE: 34,
    GRAVITY: 1500,         // px/s^2
    FLAP_VELOCITY: -450,   // px/s, upwards is negative
    WALL_WIDTH: 64,
    WALL_SPACING: 240,     // distance between wall pairs
    FIRST_WALL_X: 560,
    GAP_SIZE: 180,         // same for every pair
    GAP_MARGIN: 50,        // min distance from gap to ceiling / ground
    MAX_GAP_SHIFT: 150,    // max change of gap height between consecutive pairs
    START_SPEED: 150,      // px/s
    SPEED_PER_POINT: 8,
    MAX_SPEED: 320,
    RESTART_DELAY_MS: 500,

    // Acciaieria version only. The Kiro version never reads these.
    LIVES: 3,
    BLINK_MS: 1000,        // after a lost life Ghosty and the obstacle he hit blink this long and he cannot be hit
    BLINK_PERIOD_MS: 160,  // one on and off cycle of the blink
    STAR_CHANCE: 1 / 8,    // chance that a new pair of walls carries a star
    STAR_POINTS: 10,       // bonus points for one star (the one place to change it)
    STAR_SIZE: 40,         // drawn and pick-up size of a star
    SPACING_VARIATION: 0.25, // with the varied option the distance between walls is WALL_SPACING plus or minus this share
    MOVE_FROM_SCORE: 12,   // from this score on, new walls may move up and down (moving option)
    MOVE_CHANCE: 0.4,      // share of those walls that move
    MOVE_AMP: 36,          // how far a moving gap swings from its middle position, in px
    MOVE_SPEED: 0.011,     // swing speed in radians per px of distance run
    POWER_CHANCE: 1 / 9,   // chance that a new pair of walls with nothing else carries a power-up (powers option)
    SLOW_MS: 5000,         // slow motion lasts this long
    SLOW_FACTOR: 0.6,      // and runs the world at this share of its speed
    DOUBLE_MS: 8000,       // double points last this long
    SHIELD_CHANCE: 1 / 8,  // chance that a new pair of walls without a star carries a shield (shields option)
    GLOW_MS: 300,          // how long the glow stays where a star was picked up
    BIRD_W: 50,            // drawn size of the Acciaieria bird; bird-masks.js is made for this size
    BIRD_H: 44,
    BIRD_FPS: 10,          // bird picture changes per second (8 to 12)
    BIRD_FRAMES: 4,
    LOOKS: ['steel', 'hot', 'crane']
  };

  // Options (all off by default, which gives the Kiro rules):
  //   random      number source for gap heights
  //   pickRandom  number source for wall looks and stars (default: random)
  //   lives       lives in a round (default 1)
  //   stars       true to put stars in about 1 of 8 gaps
  //   shields     true to put shields in about 1 of 8 of the other gaps; a shield takes one hit and Ghosty blinks
  //   shieldRandom  number source for shields (default Math.random; it never touches the gap heights)
  //   varied      true to space the walls unevenly (spacingRandom: its number source); close walls differ less in height
  //   moving      true to let some walls swing up and down after MOVE_FROM_SCORE points (moveRandom: its number source)
  //   powers      true to put slow motion and double points in some gaps (powerRandom: its number source)
  //   looks       list of wall look names to choose from, equal chance
  //   outline     bird masks ({ width, height, frames: [{ rows }] }) for pixel collisions
  //   frames      number of bird pictures to cycle (default: from outline, else 1)
  function createGame(options) {
    options = options || {};
    var random = options.random || Math.random;
    var pick = options.pickRandom || random;
    var c = CONFIG;
    var masks = options.outline || null;
    var looks = options.looks || null;
    var frameCount = options.frames || (masks ? masks.frames.length : 1);
    var maxLives = options.lives || 1;
    var ghostW = masks ? masks.width : c.GHOST_SIZE;
    var ghostH = masks ? masks.height : c.GHOST_SIZE;
    var game = {
      config: c,
      state: 'ready',
      score: 0,
      distance: 0,
      speed: c.START_SPEED,
      ghost: null,
      walls: [],
      overAt: 0,
      lives: maxLives,
      maxLives: maxLives,
      blinkLeft: 0,
      blinkWall: null,
      birdFrame: 0,
      flapTime: 0,
      pickups: [],
      shield: false,        // Ghosty holds a shield
      starsTaken: 0,        // counters for the sounds and effects of the page
      shieldsTaken: 0,
      shieldBreaks: 0,
      shieldPickups: [],
      slowLeft: 0,          // milliseconds of slow motion left
      doubleLeft: 0,        // milliseconds of double points left
      powersTaken: 0,
      lastPower: null,
      powerPickups: []
    };

    var minGapY = c.GAP_MARGIN;
    var maxGapY = c.HEIGHT - c.GROUND_HEIGHT - c.GAP_SIZE - c.GAP_MARGIN;

    function speedFor(score) {
      return Math.min(c.START_SPEED + c.SPEED_PER_POINT * score, c.MAX_SPEED);
    }

    // maxShift: how far the new gap may be from the one before (less when the walls are close together)
    function nextGapY(prev, maxShift) {
      var lo = minGapY, hi = maxGapY;
      if (prev !== undefined) {
        lo = Math.max(lo, prev - maxShift);
        hi = Math.min(hi, prev + maxShift);
      }
      return lo + random() * (hi - lo);
    }

    function addWall() {
      var last = game.walls[game.walls.length - 1];
      var spacing = c.WALL_SPACING;
      if (last && options.varied) spacing = c.WALL_SPACING * (1 + ((options.spacingRandom || Math.random)() * 2 - 1) * c.SPACING_VARIATION);
      var maxShift = c.MAX_GAP_SHIFT * Math.min(1, spacing / c.WALL_SPACING);
      var wall = {
        x: last ? last.x + spacing : c.FIRST_WALL_X,
        gapY: nextGapY(last ? (last.baseGapY !== undefined ? last.baseGapY : last.gapY) : undefined, maxShift), // top of the gap
        gapSize: c.GAP_SIZE,
        passed: false
      };
      // Acciaieria extras use their own number source, so the gap heights stay the same as in the Kiro version.
      if (looks && looks.length) {
        wall.look = looks[Math.min(looks.length - 1, Math.floor(pick() * looks.length))];
      }
      if (options.stars && pick() < c.STAR_CHANCE) wall.star = { taken: false };
      else if (options.shields && (options.shieldRandom || Math.random)() < c.SHIELD_CHANCE) wall.shield = { taken: false };
      else if (options.powers && (options.powerRandom || Math.random)() < c.POWER_CHANCE) {
        wall.power = { kind: (options.powerRandom || Math.random)() < 0.5 ? 'slow' : 'double', taken: false };
      }
      if (options.moving && game.score >= c.MOVE_FROM_SCORE && (options.moveRandom || Math.random)() < c.MOVE_CHANCE) {
        var room = Math.min(c.MOVE_AMP, wall.gapY - minGapY, maxGapY - wall.gapY);
        if (room >= 10) { // the swing stays inside the allowed heights
          wall.baseGapY = wall.gapY;
          wall.amp = room;
          wall.phase = (options.moveRandom || Math.random)() * 6.2832;
        }
      }
      game.walls.push(wall);
    }

    // Middle of the gap, where a star sits. It moves with its wall.
    game.starPos = function (wall) {
      return { x: wall.x + c.WALL_WIDTH / 2, y: wall.gapY + wall.gapSize / 2 };
    };

    function startY() {
      return (c.HEIGHT - c.GROUND_HEIGHT) / 2 - ghostH / 2;
    }

    function reset() {
      game.score = 0;
      game.distance = 0;
      game.speed = speedFor(0);
      game.lives = maxLives;
      game.blinkLeft = 0;
      game.blinkWall = null;
      game.birdFrame = 0;
      game.flapTime = 0;
      game.pickups = [];
      game.slowLeft = 0;
      game.doubleLeft = 0;
      game.powersTaken = 0;
      game.lastPower = null;
      game.powerPickups = [];
      game.shield = false;
      game.starsTaken = 0;
      game.shieldsTaken = 0;
      game.shieldBreaks = 0;
      game.shieldPickups = [];
      game.ghost = {
        x: c.GHOST_X,
        y: startY(),
        vy: 0,
        size: ghostH,
        w: ghostW,
        h: ghostH
      };
      game.walls = [];
      for (var i = 0; i < 4; i++) addWall();
      game.state = 'ready';
    }

    function flap() {
      game.ghost.vy = c.FLAP_VELOCITY;
    }

    function hitsWall(wall) {
      var g = game.ghost;
      var overlapX = g.x + g.w > wall.x && g.x < wall.x + c.WALL_WIDTH;
      if (!overlapX) return false;
      return g.y < wall.gapY || g.y + g.h > wall.gapY + wall.gapSize;
    }

    // Pixel-by-pixel test: only the visible pixels of the bird picture being shown can hit.
    function outlineHit() {
      var g = game.ghost;
      var frame = masks.frames[game.birdFrame % masks.frames.length];
      var groundY = c.HEIGHT - c.GROUND_HEIGHT;
      var near = [];
      for (var k = 0; k < game.walls.length; k++) {
        var w = game.walls[k];
        if (g.x + g.w > w.x && g.x < w.x + c.WALL_WIDTH) near.push(w);
      }
      for (var py = 0; py < frame.rows.length; py++) {
        var row = frame.rows[py];
        var wy = g.y + py + 0.5;
        for (var px = 0; px < row.length; px++) {
          if (row.charAt(px) !== '1') continue;
          if (wy >= groundY) return true;
          var wx = g.x + px + 0.5;
          for (var n = 0; n < near.length; n++) {
            var wl = near[n];
            if (wx >= wl.x && wx < wl.x + c.WALL_WIDTH && (wy < wl.gapY || wy >= wl.gapY + wl.gapSize)) return true;
          }
        }
      }
      return false;
    }

    function collides() {
      var g = game.ghost;
      var i;
      if (masks) return outlineHit();
      if (g.y + g.h >= c.HEIGHT - c.GROUND_HEIGHT) return true;
      for (i = 0; i < game.walls.length; i++) if (hitsWall(game.walls[i])) return game.walls[i];
      return false;
    }

    // The wall Ghosty overlaps, used to know which obstacle blinks (null for the ground).
    function wallAtGhost() {
      var g = game.ghost;
      for (var i = 0; i < game.walls.length; i++) {
        var w = game.walls[i];
        if (g.x + g.w > w.x && g.x < w.x + c.WALL_WIDTH && hitsWall(w)) return w;
      }
      return null;
    }

    function endRound(now) {
      game.state = 'over';
      game.overAt = now || 0;
    }

    // A collision costs a life and the game carries on: Ghosty and what he hit blink for BLINK_MS,
    // and while they blink he cannot be hit again. The last life ends the round.
    function loseLife(nowMs, hit) {
      if (game.shield) { // the shield takes the hit: Ghosty blinks, loses no life, and the wall does not score
        game.shield = false;
        game.shieldBreaks += 1;
        game.blinkLeft = c.BLINK_MS;
        game.blinkWall = hit || null;
        if (hit) hit.passed = true;
        else game.ghost.vy = c.FLAP_VELOCITY;
        return 'shieldBreak';
      }
      if (game.lives > 1) {
        game.lives -= 1;
        game.blinkLeft = c.BLINK_MS;
        game.blinkWall = hit || null;
        if (hit) hit.passed = true; // the wall he flew into does not score
        else game.ghost.vy = c.FLAP_VELOCITY; // off the ground: he bounces up and carries on
        return 'lostLife';
      }
      game.lives = 0;
      game.blinkLeft = 0;
      game.blinkWall = null;
      endRound(nowMs);
      return 'over';
    }

    // While blinking, the ground holds Ghosty up: he rests on it until he flaps away.
    function holdOnGround() {
      var g = game.ghost;
      var top = c.HEIGHT - c.GROUND_HEIGHT - g.h;
      if (g.y > top) { g.y = top; if (g.vy > 0) g.vy = 0; }
    }

    // On for the first half of each BLINK_PERIOD_MS while blinking; the drawing hides the blinking things then.
    game.blinkHidden = function () {
      if (!(game.blinkLeft > 0)) return false;
      var t = c.BLINK_MS - game.blinkLeft;
      return Math.floor(t / (c.BLINK_PERIOD_MS / 2)) % 2 === 0;
    };

    function pickUpStars(nowMs) {
      var g = game.ghost;
      var half = c.STAR_SIZE / 2;
      for (var i = 0; i < game.walls.length; i++) {
        var w = game.walls[i];
        if (!w.star || w.star.taken) continue;
        var p = game.starPos(w);
        if (g.x + g.w > p.x - half && g.x < p.x + half && g.y + g.h > p.y - half && g.y < p.y + half) {
          w.star.taken = true;
          game.starsTaken += 1;
          game.score += c.STAR_POINTS * (game.doubleLeft > 0 ? 2 : 1);
          game.speed = speedFor(game.score);
          game.pickups.push({ x: p.x, y: p.y, at: nowMs || 0 });
          if (game.pickups.length > 8) game.pickups.shift();
        }
      }
    }

    function pickUpShields(nowMs) {
      var g = game.ghost;
      var half = c.STAR_SIZE / 2;
      for (var i = 0; i < game.walls.length; i++) {
        var w = game.walls[i];
        if (!w.shield || w.shield.taken) continue;
        var p = game.starPos(w);
        if (g.x + g.w > p.x - half && g.x < p.x + half && g.y + g.h > p.y - half && g.y < p.y + half) {
          w.shield.taken = true;
          game.shield = true;
          game.shieldsTaken += 1;
          game.shieldPickups.push({ x: p.x, y: p.y, at: nowMs || 0 });
          if (game.shieldPickups.length > 8) game.shieldPickups.shift();
        }
      }
    }

    function pickUpPowers(nowMs) {
      var g = game.ghost;
      var half = c.STAR_SIZE / 2;
      for (var i = 0; i < game.walls.length; i++) {
        var w = game.walls[i];
        if (!w.power || w.power.taken) continue;
        var p = game.starPos(w);
        if (g.x + g.w > p.x - half && g.x < p.x + half && g.y + g.h > p.y - half && g.y < p.y + half) {
          w.power.taken = true;
          if (w.power.kind === 'slow') game.slowLeft = c.SLOW_MS; else game.doubleLeft = c.DOUBLE_MS;
          game.powersTaken += 1;
          game.lastPower = w.power.kind;
          game.powerPickups.push({ x: p.x, y: p.y, at: nowMs || 0, kind: w.power.kind });
          if (game.powerPickups.length > 8) game.powerPickups.shift();
        }
      }
    }

    // Space key. Returns the event that happened: 'flap', 'start', 'restart' or null.
    game.press = function (nowMs) {
      if (game.state === 'ready') {
        game.state = 'playing';
        flap();
        return 'start';
      }
      if (game.state === 'playing') {
        flap();
        return 'flap';
      }
      if (game.state === 'over') {
        if ((nowMs || 0) - game.overAt < c.RESTART_DELAY_MS) return null;
        reset();
        game.state = 'playing';
        flap();
        return 'restart';
      }
      return null;
    };

    // Advance by dt seconds. Returns 'over' on the update that ends the round,
    // 'lostLife' when a life is lost, 'shieldBreak' when a shield took the hit (play carries on while Ghosty blinks).
    game.update = function (dt, nowMs) {
      if (game.state !== 'playing') return null;
      var g = game.ghost;
      var realDt = dt; // timers of blinking and power-ups run in real time, the world in slow motion
      if (game.slowLeft > 0) {
        game.slowLeft = Math.max(0, game.slowLeft - realDt * 1000);
        dt = dt * c.SLOW_FACTOR;
      }
      if (game.doubleLeft > 0) game.doubleLeft = Math.max(0, game.doubleLeft - realDt * 1000);
      var blinking = game.blinkLeft > 0;
      if (blinking) {
        game.blinkLeft = Math.max(0, game.blinkLeft - realDt * 1000);
        if (game.blinkLeft === 0) game.blinkWall = null;
      }

      game.flapTime += dt;
      game.birdFrame = Math.floor(game.flapTime * c.BIRD_FPS) % frameCount;

      g.vy += c.GRAVITY * dt;
      g.y += g.vy * dt;
      if (g.y < 0) { g.y = 0; if (g.vy < 0) g.vy = 0; } // ceiling does not end the round

      var dx = game.speed * dt;
      game.distance += dx;
      var i;
      for (i = 0; i < game.walls.length; i++) {
        var mw = game.walls[i];
        mw.x -= dx;
        if (mw.amp) mw.gapY = mw.baseGapY + mw.amp * Math.sin(game.distance * c.MOVE_SPEED + mw.phase); // swinging walls
      }

      while (game.walls.length && game.walls[0].x + c.WALL_WIDTH < 0) game.walls.shift();
      var lookahead = options.varied ? c.WALL_SPACING * (1 + c.SPACING_VARIATION) : c.WALL_SPACING;
      while (game.walls[game.walls.length - 1].x < c.WIDTH + lookahead) addWall();

      for (i = 0; i < game.walls.length; i++) {
        var w = game.walls[i];
        if (!w.passed && w.x + c.WALL_WIDTH < g.x) {
          w.passed = true;
          game.score += game.doubleLeft > 0 ? 2 : 1;
          game.speed = speedFor(game.score);
        }
      }

      if (blinking) {
        holdOnGround();
      } else {
        var hit = collides();
        if (hit) return loseLife(nowMs, hit === true ? wallAtGhost() : hit);
      }
      pickUpStars(nowMs);
      pickUpShields(nowMs);
      pickUpPowers(nowMs);
      return null;
    };

    game.reset = reset;
    reset();
    return game;
  }

  var api = { CONFIG: CONFIG, createGame: createGame };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyGame = api;
})(typeof window !== 'undefined' ? window : this);
