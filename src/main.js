/* Flappy Kiro drawing, keyboard and mouse input and sound. */
(function (root) {
  'use strict';

  var isNode = typeof require === 'function' && typeof module !== 'undefined';
  var Game = isNode ? require('./game.js') : root.FlappyGame;
  var Theme = isNode ? require('./theme.js') : root.FlappyTheme;
  var Menu = isNode ? require('./menu.js') : root.FlappyMenu;
  var Fx = isNode ? require('./fx.js') : root.FlappyFx;
  // The bird outline data is made ahead of time. Without the file the Acciaio version still plays.
  var Masks = null;
  if (isNode) {
    try { Masks = require('./bird-masks.js'); } catch (e) { Masks = null; }
  } else {
    Masks = root.FlappyBirdMasks || null;
  }

  var ASSETS = {
    ghost: 'assets/ghosty.png',
    jump: 'assets/jump.wav',
    gameOver: 'assets/game_over.wav'
  };

  // Draws one frame. `images.ghost` is the loaded ghosty.png image (may be missing).
  // view (optional): { now } for the animated extras on a real canvas.
  function drawFrame(ctx, game, images, view) {
    var c = game.config;
    var g = game.ghost;
    var i, w;
    var now = (view && view.now) || 0;
    var pretty = Fx.fancy(ctx);

    ctx.fillStyle = '#2d2d4a';
    ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
    if (pretty) Fx.nightBackdrop(ctx, c, game.distance, now);

    ctx.fillStyle = '#4caf7a';
    for (i = 0; i < game.walls.length; i++) {
      w = game.walls[i];
      ctx.fillRect(w.x, 0, c.WALL_WIDTH, w.gapY);
      ctx.fillRect(w.x, w.gapY + w.gapSize, c.WALL_WIDTH, c.HEIGHT - c.GROUND_HEIGHT - (w.gapY + w.gapSize));
    }

    if (pretty) Fx.shadeWalls(ctx, game);

    ctx.fillStyle = '#6b4f2a';
    ctx.fillRect(0, c.HEIGHT - c.GROUND_HEIGHT, c.WIDTH, c.GROUND_HEIGHT);
    if (pretty) Fx.groundDecor(ctx, game);

    var gy = g.y;
    if (pretty && game.state === 'ready') gy += Math.sin(now / 260) * 5; // idle hover
    if (pretty) Fx.ghostGlow(ctx, g.x + g.size / 2, gy + g.size / 2, 58);
    if (images && images.ghost) {
      if (pretty && typeof ctx.rotate === 'function' && game.state !== 'ready') {
        // Nose up when climbing, down when falling.
        var tilt = Math.max(-0.4, Math.min(0.7, g.vy / 900));
        ctx.save();
        ctx.translate(g.x + g.size / 2, gy + g.size / 2);
        ctx.rotate(tilt);
        ctx.drawImage(images.ghost, -g.size / 2, -g.size / 2, g.size, g.size);
        ctx.restore();
      } else {
        ctx.drawImage(images.ghost, g.x, gy, g.size, g.size);
      }
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(g.x, gy, g.size, g.size);
    }
    if (pretty) Fx.speedLines(ctx, game, now);

    if (pretty && game.state === 'over') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
    }
    if (pretty) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';    if (game.state === 'playing') {
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText(String(game.score), c.WIDTH / 2, 70);
    } else if (game.state === 'ready') {
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('Tap or press space to start', c.WIDTH / 2, c.HEIGHT / 2 + 80);
    } else if (game.state === 'over') {
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText('game over', c.WIDTH / 2, c.HEIGHT / 2 - 20);
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText('Score: ' + game.score, c.WIDTH / 2, c.HEIGHT / 2 + 30);
      ctx.font = '20px sans-serif';
      ctx.fillText('Tap or press space to play again', c.WIDTH / 2, c.HEIGHT / 2 + 70);
    }
    if (pretty) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0)';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }
  }

  // A sound that cannot play (blocked, missing file) must never crash the game.
  function playSound(audio) {
    if (!audio) return;
    try {
      audio.currentTime = 0;
      var p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) { /* ignore */ }
  }

  // Background tune: [frequency in Hz (0 = rest), length in beats]. Loops while playing.
  var TUNE_BPM = 132;
  var TUNE = [
    [523.25, 1], [659.25, 1], [783.99, 1], [659.25, 1],
    [587.33, 1], [698.46, 1], [880.0, 1], [698.46, 1],
    [659.25, 1], [783.99, 1], [987.77, 1], [783.99, 1],
    [783.99, 0.5], [698.46, 0.5], [659.25, 0.5], [587.33, 0.5], [523.25, 2],
    [0, 1]
  ];

  // The tune plays only during a running game with the sound on and no menu open.
  function musicWanted(ctl) {
    return !!(ctl && ctl.screen === 'game' && ctl.sound && !ctl.menuOpen &&
      ctl.game && ctl.game.state === 'playing');
  }

  // Plays TUNE with Web Audio. Any failure (no audio support, blocked) is ignored.
  function createMusic(AudioCtx) {
    var ac = null;
    var idx = 0;
    var nextTime = 0;
    var failed = false;
    var AHEAD = 0.3;

    function note(freq, start, len) {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + len * 0.95);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + len);
    }

    return {
      // Call from a tap or key press: phones only let sound start from a user action.
      unlock: function () {
        try {
          if (!ac && AudioCtx && !failed) ac = new AudioCtx();
          if (ac && ac.state === 'suspended') ac.resume();
        } catch (e) { failed = true; }
      },
      // Call every frame with whether the tune should be playing.
      tick: function (wanted) {
        if (failed) return;
        try {
          if (!ac) {
            if (!wanted || !AudioCtx) return;
            ac = new AudioCtx();
          }
          if (!wanted) {
            if (ac.state === 'running') ac.suspend();
            return;
          }
          if (ac.state === 'suspended') {
            ac.resume();
            nextTime = ac.currentTime;
          }
          if (nextTime < ac.currentTime) nextTime = ac.currentTime;
          while (nextTime < ac.currentTime + AHEAD) {
            var n = TUNE[idx];
            var len = n[1] * 60 / TUNE_BPM;
            if (n[0] > 0) note(n[0], nextTime, len);
            nextTime += len;
            idx = (idx + 1) % TUNE.length;
          }
        } catch (e) { failed = true; }
      }
    };
  }

  // Pause button for touch screens (there is no Escape key on a phone): top right corner.
  var PAUSE = { x: 420, y: 12, w: 48, h: 48 };

  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(PAUSE.x, PAUSE.y, PAUSE.w, PAUSE.h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(PAUSE.x + 14, PAUSE.y + 12, 7, 24);
    ctx.fillRect(PAUSE.x + 27, PAUSE.y + 12, 7, 24);
  }

  // A tap or mouse press at canvas point (x, y). Does what the same press of Space or Escape does:
  // in a menu it picks the entry; in a round it flaps (or starts, or restarts); the pause button opens the menu.
  // Returns the game event ('flap', 'start', 'restart' ...) when there is one.
  function pointerPress(ctl, x, y, nowMs) {
    if (ctl.screen === 'start') { ctl.click(x, y); return null; }
    if (ctl.menuVisible()) {
      if (ctl.click(x, y)) return null;
      return ctl.game.state === 'over' ? ctl.key('Space', nowMs) : null; // a tap beside the game over menu plays again
    }
    if (x >= PAUSE.x && x < PAUSE.x + PAUSE.w && y >= PAUSE.y && y < PAUSE.y + PAUSE.h) {
      ctl.key('Escape', nowMs);
      return null;
    }
    return ctl.key('Space', nowMs);
  }
  // Draws the whole screen for the controller's current state.
  // assets: the Acciaio pictures (or null); images: the Kiro pictures ({ ghost }).
  // ex (optional): { fx, hover } for the effects and the highlighted menu entry on a real canvas.
  function render(ctx, ctl, assets, images, now, ex) {
    var pretty = !!ex && Fx.fancy(ctx);
    var deco = null;
    if (pretty) {
      deco = {
        hover: ex.hover,
        button: Fx.button,
        backdrop: function (cx, c) {
          Fx.nightBackdrop(cx, c, now * 0.04, now);
          if (images && images.ghost) {
            var by = 560 + Math.sin(now / 400) * 8;
            Fx.ghostGlow(cx, 240, by, 60);
            cx.drawImage(images.ghost, 216, by - 24, 48, 48);
          }
        }
      };
    }
    if (ctl.screen === 'start') {
      Menu.drawStartMenu(ctx, assets, Game.CONFIG, deco || undefined);
      return;
    }
    var begun = pretty && ex.fx.begin(ctx);
    if (ctl.version === 'acciaio') {
      Theme.drawAcciaio(ctx, ctl.game, assets, { now: now, ghosty: images && images.ghost, masks: Masks, look: pretty ? Fx : null });
    } else {
      drawFrame(ctx, ctl.game, images, pretty ? { now: now } : undefined);
    }
    if (pretty) ex.fx.drawParticles(ctx);
    if (pretty) ex.fx.end(ctx, begun);
    if (pretty) {
      Fx.vignette(ctx, Game.CONFIG);
      ex.fx.drawFlash(ctx, Game.CONFIG);
    }
    if (ex && ctl.screen === 'game' && !ctl.menuVisible()) drawPause(ctx);
    if (ctl.menuVisible()) Menu.drawGameMenu(ctx, ctl.items(), ctl.game.state === 'over', deco || undefined);
  }

  function start() {
    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');
    var images = {};
    var img = new Image();
    img.src = ASSETS.ghost;
    img.onload = function () { images.ghost = img; };
    var assets = Theme.createAssets(Theme.browserLoader);
    var jump = new Audio(ASSETS.jump);
    var gameOver = new Audio(ASSETS.gameOver);

    var fx = Fx.createFx();
    var music = createMusic(root.AudioContext || root.webkitAudioContext);
    var hover = null;
    var track = { game: null, score: 0 };

    var ctl = Menu.createController({
      Game: Game,
      masks: Masks,
      play: function (name) { playSound(name === 'jump' ? jump : gameOver); }
    });

    document.addEventListener('keydown', function (e) {
      if (e.code !== 'Space' && e.code !== 'Escape') return;
      e.preventDefault();
      if (e.repeat) return;
      var result = ctl.key(e.code, performance.now());
      if (result === 'restart') fx.clear();
      if (result === 'flap' || result === 'start' || result === 'restart') fx.flap(ctl.game.ghost);
    });

    function canvasPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
    }
    // pointerdown covers mouse, touch and pen, and reacts at once instead of waiting for a click.
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      music.unlock();
      var p = canvasPoint(e);
      var result = pointerPress(ctl, p.x, p.y, performance.now());
      if (result === 'restart') fx.clear();
      if (result === 'flap' || result === 'start' || result === 'restart') fx.flap(ctl.game.ghost);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var p = canvasPoint(e);
      var over = (ctl.screen === 'start' || ctl.menuVisible()) && Menu.hit(ctl.items(), p.x, p.y);
      hover = over || null;
      canvas.style.cursor = over ? 'pointer' : 'default';
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    var last = performance.now();
    function loop(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      var result = ctl.update(dt, now);
      if (result === 'lostLife' || result === 'over') fx.crash(ctl.game.ghost, result === 'over');
      if (ctl.game !== track.game) {
        track.game = ctl.game;
        track.score = ctl.game ? ctl.game.score : 0;
        fx.clear();
      } else if (ctl.game) {
        var ds = ctl.game.score - track.score;
        track.score = ctl.game.score;
        if (ds > 0) {
          var gh = ctl.game.ghost;
          fx.point(gh.x + gh.w / 2, gh.y - 10, '+' + ds, ds >= 10);
        }
      }
      fx.update(dt, ctl.screen === 'game' && !ctl.menuOpen ? ctl.game : null);
      music.tick(musicWanted(ctl));
      render(ctx, ctl, assets, images, now, { fx: fx, hover: hover });
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  var api = { drawFrame: drawFrame, playSound: playSound, render: render, pointerPress: pointerPress, PAUSE: PAUSE, start: start, ASSETS: ASSETS, TUNE: TUNE, musicWanted: musicWanted, createMusic: createMusic };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined' && document.getElementById('game')) start();
})(typeof window !== 'undefined' ? window : this);
