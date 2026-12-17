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
    RESTART_DELAY_MS: 500
  };

  // Options:
  //   random      number source for gap heights
  function createGame(options) {
    options = options || {};
    var random = options.random || Math.random;
    var c = CONFIG;
    var game = {
      config: c,
      state: 'ready',
      score: 0,
      distance: 0,
      speed: c.START_SPEED,
      ghost: null,
      walls: [],
      overAt: 0
    };

    var minGapY = c.GAP_MARGIN;
    var maxGapY = c.HEIGHT - c.GROUND_HEIGHT - c.GAP_SIZE - c.GAP_MARGIN;

    function speedFor(score) {
      return Math.min(c.START_SPEED + c.SPEED_PER_POINT * score, c.MAX_SPEED);
    }

    function nextGapY(prev) {
      var lo = minGapY, hi = maxGapY;
      if (prev !== undefined) {
        lo = Math.max(lo, prev - c.MAX_GAP_SHIFT);
        hi = Math.min(hi, prev + c.MAX_GAP_SHIFT);
      }
      return lo + random() * (hi - lo);
    }

    function addWall() {
      var last = game.walls[game.walls.length - 1];
      game.walls.push({
        x: last ? last.x + c.WALL_SPACING : c.FIRST_WALL_X,
        gapY: nextGapY(last ? last.gapY : undefined), // top of the gap
        gapSize: c.GAP_SIZE,
        passed: false
      });
    }

    function reset() {
      game.score = 0;
      game.distance = 0;
      game.speed = speedFor(0);
      game.ghost = {
        x: c.GHOST_X,
        y: (c.HEIGHT - c.GROUND_HEIGHT) / 2 - c.GHOST_SIZE / 2,
        vy: 0,
        size: c.GHOST_SIZE,
        w: c.GHOST_SIZE,
        h: c.GHOST_SIZE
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

    function collides() {
      var g = game.ghost;
      if (g.y + g.h >= c.HEIGHT - c.GROUND_HEIGHT) return true;
      for (var i = 0; i < game.walls.length; i++) if (hitsWall(game.walls[i])) return true;
      return false;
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

    // Advance by dt seconds. Returns 'over' on the update that ends the round.
    game.update = function (dt, nowMs) {
      if (game.state !== 'playing') return null;
      var g = game.ghost;

      g.vy += c.GRAVITY * dt;
      g.y += g.vy * dt;
      if (g.y < 0) { g.y = 0; if (g.vy < 0) g.vy = 0; } // ceiling does not end the round

      var dx = game.speed * dt;
      game.distance += dx;
      var i;
      for (i = 0; i < game.walls.length; i++) game.walls[i].x -= dx;

      while (game.walls.length && game.walls[0].x + c.WALL_WIDTH < 0) game.walls.shift();
      while (game.walls[game.walls.length - 1].x < c.WIDTH + c.WALL_SPACING) addWall();

      for (i = 0; i < game.walls.length; i++) {
        var w = game.walls[i];
        if (!w.passed && w.x + c.WALL_WIDTH < g.x) {
          w.passed = true;
          game.score += 1;
          game.speed = speedFor(game.score);
        }
      }

      if (collides()) {
        game.state = 'over';
        game.overAt = nowMs || 0;
        return 'over';
      }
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
