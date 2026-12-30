/* Menus and screen state: the start menu, the in-game menu, the sound setting.
   No browser objects are used here, so it runs in Node for tests. */
(function (root) {
  'use strict';

  var isNode = typeof require === 'function' && typeof module !== 'undefined';
  var I18n = isNode ? require('./i18n.js') : root.FlappyI18n;

  var LAYOUT = {
    ITEM_W: 220,
    ITEM_H: 44,
    ITEM_GAP: 12,
    START_Y: 320,     // first choice of the start menu
    PAUSE_Y: 200,     // first entry of the menu opened with Escape
    OVER_Y: 412,      // first entry of the menu on the game over screen
    BANNER_Y: 70
  };
  var WIDTH = 480;

  function build(entries, startY) {
    return entries.map(function (e, i) {
      return {
        id: e.id,
        label: e.label,
        x: (WIDTH - LAYOUT.ITEM_W) / 2,
        y: startY + i * (LAYOUT.ITEM_H + LAYOUT.ITEM_GAP),
        w: LAYOUT.ITEM_W,
        h: LAYOUT.ITEM_H
      };
    });
  }

  // The two flat versions, and a third in 3D (Acciaieria only) when this device can show 3D.
  function startItems(has3d) {
    var entries = [{ id: 'kiro', label: I18n.t('kiro') }, { id: 'acciaieria', label: I18n.t('acciaieria') }];
    if (has3d) entries.push({ id: 'acciaieria3d', label: I18n.t('acciaieria3d') });
    return build(entries, LAYOUT.START_Y);
  }

  // The 3D version plays by the rules of the flat Acciaieria: lives, stars, wall looks and the bird outline.
  function isAcciaieria(version) {
    return version === 'acciaieria' || version === 'acciaieria3d';
  }

  // The same menu in a round and on the game over screen; Resume only while a round can go on.
  // canShare: true where the page can send the score to another app (the game over menu then has a Share entry).
  function gameItems(over, sound, canShare) {
    var entries = [];
    if (!over) entries.push({ id: 'resume', label: I18n.t('resume') });
    entries.push({ id: 'restart', label: I18n.t('restart') });
    if (over && canShare) entries.push({ id: 'share', label: I18n.t('share') });
    entries.push({ id: 'back', label: I18n.t('back') });
    entries.push({ id: 'sound', label: I18n.t(sound ? 'soundOn' : 'soundOff') });
    return build(entries, over ? LAYOUT.OVER_Y : LAYOUT.PAUSE_Y);
  }

  function hit(items, x, y) {
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (x >= it.x && x < it.x + it.w && y >= it.y && y < it.y + it.h) return it.id;
    }
    return null;
  }

  function drawItems(ctx, items, deco) {
    ctx.textAlign = 'center';
    items.forEach(function (it) {
      if (deco && deco.button && deco.button(ctx, it, deco.hover === it.id)) return;
      ctx.fillStyle = '#3a3f4b';
      ctx.fillRect(it.x, it.y, it.w, it.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(it.label, it.x + it.w / 2, it.y + it.h / 2 + 8);
    });
  }

  function drawStartMenu(ctx, assets, c, deco) {
    if (deco && deco.transparent) { // a 3D scene is behind: only darken it a little so the text reads well
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    } else {
      ctx.fillStyle = '#1b1b2f';
    }
    ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
    if (deco && deco.backdrop) deco.backdrop(ctx, c);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px sans-serif';
    var bob = deco && deco.now ? Math.sin(deco.now / 500) * 4 : 0; // the title floats a little
    ctx.fillText('Flappy Kiro', c.WIDTH / 2, LAYOUT.BANNER_Y + 60 + bob);
    if (deco && deco.stats) { // how many rounds were played, small, at the top
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.textAlign = 'center';
      ctx.font = '16px sans-serif';
      ctx.fillText(deco.stats, c.WIDTH / 2, 34);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(I18n.t('choose'), c.WIDTH / 2, LAYOUT.START_Y - 24);
    drawItems(ctx, startItems(deco && deco.has3d), deco);
  }

  function drawGameMenu(ctx, items, over, deco) {
    if (!over) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, 0, 480, 640);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText(I18n.t('paused'), 240, LAYOUT.PAUSE_Y - 30);
    }
    drawItems(ctx, items, deco);
  }

  // deps: { Game (the game.js module), random, masks, shields, moving, powers and varied (true to turn on shields, swinging walls, slow motion / double points and uneven wall spacing), has3d, canShare, play(name) } where play is called with
  // 'jump' or 'over' only while the sound is on.
  function createController(deps) {
    var Game = deps.Game;
    var c = Game.CONFIG;
    var ctl = { screen: 'start', version: null, game: null, menuOpen: false, sound: true };
    var has3d = !!deps.has3d; // the 3D version is offered only where this device can draw it

    function newGame(version) {
      var random = deps.random || Math.random;
      if (isAcciaieria(version)) {
        return Game.createGame({
          random: random, lives: c.LIVES, stars: true, looks: c.LOOKS,
          outline: deps.masks || null, frames: c.BIRD_FRAMES,
          shields: !!deps.shields, shieldRandom: deps.shieldRandom, varied: !!deps.varied, spacingRandom: deps.spacingRandom,
          moving: !!deps.moving, moveRandom: deps.moveRandom, powers: !!deps.powers, powerRandom: deps.powerRandom
        });
      }
      return Game.createGame({
        random: random, shields: !!deps.shields, shieldRandom: deps.shieldRandom, varied: !!deps.varied, spacingRandom: deps.spacingRandom,
        moving: !!deps.moving, moveRandom: deps.moveRandom, powers: !!deps.powers, powerRandom: deps.powerRandom
      });
    }

    function sfx(name) {
      if (ctl.sound && deps.play) deps.play(name);
    }

    ctl.menuVisible = function () {
      return ctl.screen === 'game' && (ctl.menuOpen || ctl.game.state === 'over');
    };

    ctl.items = function () {
      if (ctl.screen === 'start') return startItems(has3d);
      return gameItems(ctl.game.state === 'over', ctl.sound, !!deps.canShare);
    };

    ctl.click = function (x, y) {
      if (ctl.screen === 'game' && !ctl.menuVisible()) return null;
      var id = hit(ctl.items(), x, y);
      if (!id) return null;
      if (ctl.screen === 'start') {
        ctl.version = id;
        ctl.game = newGame(id);
        ctl.screen = 'game';
        ctl.menuOpen = false;
      } else if (id === 'resume') {
        ctl.menuOpen = false;
      } else if (id === 'restart') {
        ctl.game.reset();
        ctl.menuOpen = false;
      } else if (id === 'back') {
        ctl.screen = 'start';
        ctl.version = null;
        ctl.game = null;
        ctl.menuOpen = false;
      } else if (id === 'sound') {
        ctl.sound = !ctl.sound;
      }
      return id;
    };

    // code is 'Space' or 'Escape'.
    ctl.key = function (code, nowMs) {
      if (ctl.screen !== 'game') return null;
      if (code === 'Escape') {
        if (ctl.game.state === 'over') return null;
        ctl.menuOpen = !ctl.menuOpen;
        return ctl.menuOpen ? 'menu-open' : 'menu-close';
      }
      if (code === 'Space' && !ctl.menuOpen) {
        var result = ctl.game.press(nowMs);
        if (result) sfx('jump');
        return result;
      }
      return null;
    };

    ctl.update = function (dt, nowMs) {
      if (ctl.screen !== 'game' || ctl.menuOpen) return null;
      var result = ctl.game.update(dt, nowMs);
      if (result === 'over') sfx('over');
      return result;
    };

    return ctl;
  }

  var api = {
    LAYOUT: LAYOUT, startItems: startItems, gameItems: gameItems, hit: hit,
    drawStartMenu: drawStartMenu, drawGameMenu: drawGameMenu, createController: createController
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyMenu = api;
})(typeof window !== 'undefined' ? window : this);
