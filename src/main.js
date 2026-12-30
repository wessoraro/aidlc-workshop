/* Flappy Kiro drawing, keyboard and mouse input and sound. */
(function (root) {
  'use strict';

  var isNode = typeof require === 'function' && typeof module !== 'undefined';
  var Game = isNode ? require('./game.js') : root.FlappyGame;
  var Theme = isNode ? require('./theme.js') : root.FlappyTheme;
  var Menu = isNode ? require('./menu.js') : root.FlappyMenu;
  var Fx = isNode ? require('./fx.js') : root.FlappyFx;
  var Records = isNode ? require('./records.js') : root.FlappyRecords;
  var I18n = isNode ? require('./i18n.js') : root.FlappyI18n;
  // The bird outline data is made ahead of time. Without the file the Acciaieria version still plays.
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
    var dim = !!(game.blinkHidden && game.blinkHidden()); // flickers after a hit that a shield took
    if (dim) ctx.globalAlpha = 0.3;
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
    if (dim) ctx.globalAlpha = 1;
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
      ctx.fillText(I18n.t('tapStart'), c.WIDTH / 2, c.HEIGHT / 2 + 80);
    } else if (game.state === 'over') {
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText(I18n.t('gameOver'), c.WIDTH / 2, c.HEIGHT / 2 - 70);
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(I18n.t('score', { n: game.score }), c.WIDTH / 2, c.HEIGHT / 2 + 30);
      ctx.font = '16px sans-serif';
      ctx.fillText(I18n.t('tapAgain'), c.WIDTH / 2, c.HEIGHT / 2 + 82);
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

  // Short sounds made with Web Audio, so no sound files are needed: notes are [frequency in Hz, seconds, optional end frequency].
  var SFX = {
    star: { type: 'square', vol: 0.05, notes: [[880, 0.07], [1320, 0.12]] },
    shield: { type: 'sine', vol: 0.12, notes: [[523, 0.07], [784, 0.07], [1047, 0.18]] },
    'break': { type: 'sawtooth', vol: 0.07, notes: [[300, 0.25, 80]] },
    life: { type: 'sawtooth', vol: 0.07, notes: [[220, 0.2, 90]] },
    power: { type: 'triangle', vol: 0.12, notes: [[660, 0.06], [880, 0.06], [1175, 0.14]] },
    medal: { type: 'triangle', vol: 0.12, notes: [[784, 0.1], [1047, 0.1], [1319, 0.25]] },
    record: { type: 'triangle', vol: 0.14, notes: [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.09], [1319, 0.3]] }
  };
  // The tune gets faster as the score grows: from TUNE_BPM up to 40 beats per minute more at 40 points.
  function tempoFor(score) {
    return TUNE_BPM + 40 * Math.max(0, Math.min(1, (score || 0) / 40));
  }

  // What the phone buzzes for an event, in milliseconds on and off (see navigator.vibrate); none for events not listed.
  var BUZZ = {
    star: [10], shield: [15], power: [15], lostLife: [60], shieldBreak: [25],
    over: [60, 40, 120], record: [30, 40, 30, 40, 90]
  };

  function buzzFor(name) { return BUZZ[name] || null; }

  // Buttons of a game pad that count as a press, edge by edge. prev and cur are lists of true/false.
  // Returns the key codes to send: 'Space' for A, B, X and Y, 'Escape' for Start and Back.
  function padPresses(prev, cur) {
    var out = [];
    function fresh(i) { return !!cur[i] && !(prev && prev[i]); }
    if (fresh(0) || fresh(1) || fresh(2) || fresh(3)) out.push('Space');
    if (fresh(8) || fresh(9)) out.push('Escape');
    return out;
  }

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
    var sfxUntil = 0;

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

    function bass(freq, start, len) {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + len * 0.9);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + len);
    }

    function tone(freq, start, len, type, vol, endFreq) {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + len);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + len);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + len + 0.02);
    }

    return {
      // Plays one of the SFX sounds. Any failure is ignored.
      play: function (name) {
        var s = SFX[name];
        if (failed || !AudioCtx || !s) return;
        try {
          if (!ac) ac = new AudioCtx();
          if (ac.state === 'suspended') ac.resume();
          var t = ac.currentTime + 0.01;
          s.notes.forEach(function (n) { tone(n[0], t, n[1], s.type, s.vol, n[2]); t += n[1]; });
          sfxUntil = Math.max(sfxUntil, t);
        } catch (e) { failed = true; }
      },
      // Call from a tap or key press: phones only let sound start from a user action.
      unlock: function () {
        try {
          if (!ac && AudioCtx && !failed) ac = new AudioCtx();
          if (ac && ac.state === 'suspended') ac.resume();
        } catch (e) { failed = true; }
      },
      // Call every frame with whether the tune should be playing.
      tick: function (wanted, score) {
        if (failed) return;
        try {
          if (!ac) {
            if (!wanted || !AudioCtx) return;
            ac = new AudioCtx();
          }
          if (!wanted) {
            if (ac.state === 'running' && ac.currentTime >= sfxUntil) ac.suspend();
            return;
          }
          if (ac.state === 'suspended') {
            ac.resume();
            nextTime = ac.currentTime;
          }
          if (nextTime < ac.currentTime) nextTime = ac.currentTime;
          while (nextTime < ac.currentTime + AHEAD) {
            var n = TUNE[idx];
            var len = n[1] * 60 / tempoFor(score);
            if (n[0] > 0) note(n[0], nextTime, len);
            if (n[0] > 0 && score >= 20 && idx % 2 === 0) bass(n[0] / 2, nextTime, len * 2); // a low line joins in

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
      var picked = ctl.click(x, y);
      if (picked === 'share') return 'share';
      if (picked) return null;
      return ctl.game.state === 'over' ? ctl.key('Space', nowMs) : null; // a tap beside the game over menu plays again
    }
    if (x >= PAUSE.x && x < PAUSE.x + PAUSE.w && y >= PAUSE.y && y < PAUSE.y + PAUSE.h) {
      ctl.key('Escape', nowMs);
      return null;
    }
    return ctl.key('Space', nowMs);
  }
  // Shields lying in the gaps and the bubble around Ghosty while he holds one (real canvas only).
  function drawShields(ctx, game, now) {
    var i, w, p;
    for (i = 0; i < game.walls.length; i++) {
      w = game.walls[i];
      if (w.shield && !w.shield.taken) {
        p = game.starPos(w);
        Fx.shieldItem(ctx, p.x, p.y, now);
      }
    }
    if (game.shield) Fx.shieldAura(ctx, game.ghost, now);
    for (i = 0; i < game.walls.length; i++) {
      w = game.walls[i];
      if (w.power && !w.power.taken) {
        p = game.starPos(w);
        Fx.powerItem(ctx, p.x, p.y, w.power.kind, now);
      }
    }
  }

  // Small bars under the hearts while slow motion or double points last (real canvas only).
  function drawPowerHud(ctx, game) {
    var items = [];
    if (game.slowLeft > 0) items.push({ label: I18n.t('slow'), left: game.slowLeft / Game.CONFIG.SLOW_MS, color: '140,120,255' });
    if (game.doubleLeft > 0) items.push({ label: 'x2', left: game.doubleLeft / Game.CONFIG.DOUBLE_MS, color: '255,190,40' });
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px sans-serif';
    items.forEach(function (it, i) {
      var x = 10, y = 50 + i * 26;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(x, y, 84, 20);
      ctx.fillStyle = 'rgba(' + it.color + ', 0.85)';
      ctx.fillRect(x, y, 84 * clampUnit(it.left), 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(it.label, x + 8, y + 15);
    });
    ctx.restore();
  }

  // A short message in a pill at the bottom, e.g. after the score was copied.
  function drawToast(ctx, text) {
    ctx.save();
    ctx.font = 'bold 18px sans-serif';
    var w = ctx.measureText(text).width + 36;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(240 - w / 2, 590, w, 34);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, 240, 613);
    ctx.restore();
  }

  function clampUnit(v) { return Math.max(0, Math.min(1, v)); }

  // The best score, the medal and the new record notice on the game over screen (real canvas only).
  // result: { best, isNew, medal } from the records.
  function drawResult(ctx, result) {
    var cx = 240;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    if (result.medal) Fx.medal(ctx, result.isNew ? 170 : cx, 296, 28, result.medal);
    if (result.isNew) {
      ctx.fillStyle = '#ffd740';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = result.medal ? 'left' : 'center';
      ctx.fillText(I18n.t('newRecord'), result.medal ? 208 : cx, 304);
      ctx.textAlign = 'center';
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText(I18n.t('best', { n: result.best }), cx, 378);
    ctx.restore();
  }
  // Draws the whole screen for the controller's current state.
  // assets: the Acciaieria pictures (or null); images: the Kiro pictures ({ ghost }).
  // ex (optional): { fx, hover } for the effects and the highlighted menu entry on a real canvas.
  function render(ctx, ctl, assets, images, now, ex) {
    var pretty = !!ex && Fx.fancy(ctx);
    var deco = null;
    if (pretty) {
      deco = {
        hover: ex.hover,
        button: Fx.button,
        has3d: !!ex.has3d,
        stats: ex.plays > 0 ? I18n.t('games', { n: ex.plays }) : null,
        now: now,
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
    if (ctl.version === 'acciaieria' || ctl.version === 'acciaieria3d') {
      Theme.drawAcciaieria(ctx, ctl.game, assets, { now: now, ghosty: images && images.ghost, masks: Masks, look: pretty ? Fx : null });
    } else {
      drawFrame(ctx, ctl.game, images, pretty ? { now: now } : undefined);
    }
    if (pretty) drawShields(ctx, ctl.game, now);
    if (pretty && ctl.game.state === 'playing') drawPowerHud(ctx, ctl.game);
    if (pretty) ex.fx.drawParticles(ctx);
    if (pretty) ex.fx.end(ctx, begun);
    if (pretty) {
      Fx.vignette(ctx, Game.CONFIG);
      ex.fx.drawFlash(ctx, Game.CONFIG);
    }
    if (pretty && ex.result && ctl.game.state === 'over') drawResult(ctx, ex.result);
    if (ex && ctl.screen === 'game' && !ctl.menuVisible()) drawPause(ctx);
    if (ctl.menuVisible()) Menu.drawGameMenu(ctx, ctl.items(), ctl.game.state === 'over', deco || undefined);
  }

  function drawHeart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
    ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
    ctx.fill();
  }

  // The flat layer on top of the 3D scene: score, hearts, texts, effects and menus. render3d.js draws the scene below it.
  // ex: { fx, hover, result, transform } where transform puts game pixels on the scene (render3d's transform()).
  function renderOverlay3d(ctx, ctl, now, ex) {
    var c = Game.CONFIG;
    var cx = c.WIDTH / 2;
    var deco = { hover: ex.hover, button: Fx.button };
    ctx.clearRect(0, 0, c.WIDTH, c.HEIGHT);
    var game = ctl.game;
    if (game.state === 'over') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
    }
    var m = ex.transform || [1, 0, 0, 1, 0, 0];
    ctx.save();
    ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    ex.fx.drawParticles(ctx);
    ctx.restore();
    ex.fx.drawFlash(ctx, c);
    Fx.vignette(ctx, c);
    if (game.state === 'playing') drawPowerHud(ctx, game);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    if (game.maxLives > 1) {
      for (var i = 0; i < game.maxLives; i++) {
        ctx.fillStyle = i < game.lives ? '#ff4d5e' : 'rgba(255, 77, 94, 0.22)';
        drawHeart(ctx, 26 + i * 30, 14, 24);
      }
      ctx.fillStyle = '#ffffff';
    }
    if (game.state === 'playing') {
      ctx.font = 'bold 56px sans-serif';
      ctx.fillText(String(game.score), cx, 80);
    } else if (game.state === 'ready') {
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(I18n.t('tapStart'), cx, c.HEIGHT / 2 + 100);
    } else if (game.state === 'over') {
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText(I18n.t('gameOver'), cx, c.HEIGHT / 2 - 70);
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(I18n.t('score', { n: game.score }), cx, c.HEIGHT / 2 + 30);
      ctx.font = '16px sans-serif';
      ctx.fillText(I18n.t('tapAgain'), cx, c.HEIGHT / 2 + 82);
    }
    ctx.restore();
    if (ex.result && game.state === 'over') drawResult(ctx, ex.result);
    if (ctl.screen === 'game' && !ctl.menuVisible()) drawPause(ctx);
    if (ctl.menuVisible()) Menu.drawGameMenu(ctx, ctl.items(), game.state === 'over', deco);
  }
  function start() {
    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');
    var images = {};
    var img = new Image();
    img.src = ASSETS.ghost;
    img.onload = function () { images.ghost = img; };
    var assets = Theme.createAssets(Theme.browserLoader);
    var nav = root.navigator || {};
    I18n.setLang(I18n.detect(nav.language || (nav.languages && nav.languages[0])));
    document.documentElement.lang = I18n.lang();
    var reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // The 3D version is offered when this browser can draw it.
    var stage = document.getElementById('stage');
    var view3d = document.getElementById('view3d');
    var r3d = null;
    try {
      if (root.THREE && root.FlappyRender3d && view3d) r3d = root.FlappyRender3d.createRenderer(root.THREE, view3d, Game.CONFIG);
    } catch (e) { r3d = null; }
    var jump = new Audio(ASSETS.jump);
    var gameOver = new Audio(ASSETS.gameOver);

    var fx = Fx.createFx();
    fx.reduced = reduced;
    var music = createMusic(root.AudioContext || root.webkitAudioContext);
    var hover = null;
    var track = { game: null, score: 0, stars: 0, shields: 0, powers: 0, state: null, result: null, plays: 0 };
    var storage = null;
    try { storage = root.localStorage; } catch (e) { storage = null; }
    var records = Records.createRecords(storage);
    track.plays = records.plays(); // rounds played so far, shown on the start menu
    function buzz(name) {
      var pattern = reduced ? null : buzzFor(name);
      try { if (pattern && nav.vibrate) nav.vibrate(pattern); } catch (e) { /* ignore */ }
    }
    var savedSound = null;
    try { savedSound = storage && storage.getItem('flappy-kiro.sound'); } catch (e) { savedSound = null; }
    function persistSound() {
      var now = ctl.sound ? 'on' : 'off';
      if (now === savedSound) return;
      savedSound = now;
      try { storage && storage.setItem('flappy-kiro.sound', now); } catch (e) { /* ignore */ }
    }
    function toast(text) { track.toast = { text: text, until: performance.now() + 1800 }; }
    function doShare() {
      var g = ctl.game;
      if (!g) return;
      var text = I18n.t('shareText', { n: g.score, mode: 'Flappy Kiro - ' + I18n.t(ctl.version) });
      var url = root.location ? root.location.href.split('#')[0] : '';
      try {
        if (nav.share) nav.share({ title: 'Flappy Kiro', text: text, url: url }).catch(function () {});
        else if (nav.clipboard && nav.clipboard.writeText) nav.clipboard.writeText(text + ' ' + url).then(function () { toast(I18n.t('copied')); }, function () {});
      } catch (e) { /* ignore */ }
    }
    // Sounds follow the sound setting of the menu.
    function sfx(name, delayMs) {
      if (!name || !ctl.sound) return;
      if (delayMs) setTimeout(function () { if (ctl.sound) music.play(name); }, delayMs);
      else music.play(name);
    }

    var ctl = Menu.createController({
      Game: Game,
      masks: Masks,
      shields: true,
      moving: true,
      powers: true,
      varied: true,
      has3d: !!r3d,
      canShare: !!(nav.share || (nav.clipboard && nav.clipboard.writeText)),
      play: function (name) { playSound(name === 'jump' ? jump : gameOver); }
    });

    // Space and Escape, from the keyboard or a game pad.
    function sendKey(code) {
      music.unlock();
      if (ctl.screen === 'start') {
        if (code === 'Space') { var first = ctl.items()[0]; ctl.click(first.x + 1, first.y + 1); } // a pad starts the first version
        return;
      }
      if (code === 'Space' && ctl.menuOpen) code = 'Escape'; // A closes the pause menu
      var result = ctl.key(code, performance.now());
      if (result === 'restart') fx.clear();
      if (result === 'flap' || result === 'start' || result === 'restart') fx.flap(ctl.game.ghost);
      persistSound();
    }

    document.addEventListener('keydown', function (e) {
      if (e.code !== 'Space' && e.code !== 'Escape') return;
      e.preventDefault();
      if (e.repeat) return;
      sendKey(e.code);
    });

    // Leaving the page (another tab, the phone's home button) pauses a running round.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && ctl.screen === 'game' && !ctl.menuOpen && ctl.game && ctl.game.state === 'playing') ctl.key('Escape', performance.now());
    });
    var padPrev = [];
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
      persistSound();
      if (result === 'share') doShare();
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
    // installable and playable offline (only on http and https, where a service worker is allowed)
    try {
      if (nav.serviceWorker && root.location && /^https?:$/.test(root.location.protocol)) nav.serviceWorker.register('sw.js').catch(function () {});
    } catch (e) { /* ignore */ }

    var last = performance.now();
    function loop(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      var pads = nav.getGamepads ? nav.getGamepads() : [];
      var pad = null;
      for (var pi = 0; pads && pi < pads.length; pi++) if (pads[pi]) { pad = pads[pi]; break; }
      var padNow = pad ? Array.prototype.map.call(pad.buttons, function (b) { return !!b.pressed; }) : [];
      padPresses(padPrev, padNow).forEach(sendKey);
      padPrev = padNow;
      var result = ctl.update(dt, now);
      if (result === 'lostLife' || result === 'over') fx.crash(ctl.game.ghost, result === 'over');
      if (result === 'lostLife') { sfx('life'); buzz('lostLife'); }
      if (result === 'over') buzz('over');
      if (result === 'shieldBreak') { fx.shieldBreak(ctl.game.ghost); sfx('break'); buzz('shieldBreak'); }
      if (ctl.game !== track.game) {
        track.game = ctl.game;
        track.score = ctl.game ? ctl.game.score : 0;
        track.stars = 0;
        track.shields = 0;
        track.powers = 0;
        fx.clear();
      } else if (ctl.game) {
        var ds = ctl.game.score - track.score;
        track.score = ctl.game.score;
        if (ds > 0) {
          var gh = ctl.game.ghost;
          fx.point(gh.x + gh.w / 2, gh.y - 10, '+' + ds, ds >= 10);
        }
        var cg = ctl.game;
        if (cg.starsTaken > track.stars) {
          var sp = cg.pickups[cg.pickups.length - 1];
          if (sp) fx.sparkle(sp.x, sp.y, 'star');
          sfx('star');
          buzz('star');
        }
        track.stars = cg.starsTaken;
        if (cg.shieldsTaken > track.shields) {
          var hp = cg.shieldPickups[cg.shieldPickups.length - 1];
          if (hp) fx.sparkle(hp.x, hp.y, 'shield');
          fx.point(cg.ghost.x + cg.ghost.w / 2, cg.ghost.y - 34, I18n.t('shieldPopup'), false);
          sfx('shield');
          buzz('shield');
        }
        track.shields = cg.shieldsTaken;
        if (cg.powersTaken > track.powers) {
          var pp = cg.powerPickups[cg.powerPickups.length - 1];
          if (pp) { fx.sparkle(pp.x, pp.y, pp.kind); fx.point(cg.ghost.x + cg.ghost.w / 2, cg.ghost.y - 34, pp.kind === 'slow' ? I18n.t('slow') : 'x2', pp.kind === 'double'); }
          sfx('power');
          buzz('power');
        }
        track.powers = cg.powersTaken;
      }
      // The round has just ended: keep the best score and cheer a record or a medal.
      var st = ctl.game ? ctl.game.state : null;
      if (st === 'over' && track.state !== 'over') {
        records.addPlay(ctl.version);
        track.plays = records.plays();
        track.result = records.submit(ctl.version, ctl.game.score);
        if (track.result.isNew) { fx.confetti(); sfx('record', 700); buzz('record'); }
        else if (track.result.medal) sfx('medal', 700);
      }
      if (st !== 'over') track.result = null;
      track.state = st;
      fx.update(dt, ctl.screen === 'game' && !ctl.menuOpen ? ctl.game : null);
      music.tick(musicWanted(ctl), ctl.game ? ctl.game.score : 0);
      var use3d = !!r3d && ctl.version === 'acciaieria3d';
      if (stage) stage.className = use3d ? 'mode3d' : '';
      if (use3d) {
        var sm = fx.shakeLeft > 0 ? fx.shakeMag * (fx.shakeLeft / 0.5) : 0;
        r3d.render(ctl.game, now, { shake: { x: (Math.random() - 0.5) * 2 * sm, y: (Math.random() - 0.5) * 2 * sm } });
        renderOverlay3d(ctx, ctl, now, { fx: fx, hover: hover, result: track.result, transform: r3d.transform() });
      } else {
        render(ctx, ctl, assets, images, now, { fx: fx, hover: hover, result: track.result, has3d: !!r3d, plays: track.plays });
      }
      if (track.toast && now < track.toast.until) drawToast(ctx, track.toast.text);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  var api = { drawFrame: drawFrame, playSound: playSound, render: render, renderOverlay3d: renderOverlay3d, pointerPress: pointerPress, tempoFor: tempoFor, buzzFor: buzzFor, padPresses: padPresses, PAUSE: PAUSE, start: start, ASSETS: ASSETS, TUNE: TUNE, SFX: SFX, musicWanted: musicWanted, createMusic: createMusic };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined' && document.getElementById('game')) start();
})(typeof window !== 'undefined' ? window : this);
