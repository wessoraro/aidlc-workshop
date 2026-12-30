/* Acciaieria look: loads the pictures once and draws the Acciaieria version.
   Any picture that cannot be loaded is drawn in the Kiro look instead. */
(function (root) {
  'use strict';

  var isNode = typeof require === 'function' && typeof module !== 'undefined';
  var I18n = isNode ? require('./i18n.js') : root.FlappyI18n;

  var DIR = 'assets/acciaieria/';
  var NAMES = [
    'background_factory', 'bird_flap_01', 'bird_flap_02', 'bird_flap_03', 'bird_flap_04',
    'cloud_large', 'cloud_small', 'collectible_star', 'collectible_star_glow', 'ground_tile',
    'heart_01', 'heart_02', 'heart_03', 'obstacle_crane_bottom', 'obstacle_crane_top',
    'pipe_hot_bottom', 'pipe_hot_top', 'pipe_steel_bottom', 'pipe_steel_top',
    'sign_tomorrow', 'ui_game_over', 'ui_score'
  ];
  var FILES = {};
  NAMES.forEach(function (n) { FILES[n] = DIR + n + '.png'; });

  // Tuning values for drawing. Sizes are in canvas pixels.
  var LOOK = {
    SKY: '#8fd0f2',
    SKYLINE_HEIGHT: 160,
    SKYLINE_SPEED: 0.15,    // share of the wall speed
    CLOUD_SPEED: 0.3,
    CLOUD_SCALE: 0.6,
    CLOUD_PERIOD: 720,
    CLOUDS: [
      { name: 'cloud_large', x: 40, y: 70 },
      { name: 'cloud_small', x: 260, y: 130 },
      { name: 'cloud_large', x: 440, y: 40 }
    ],
    SIGN_SCALE: 0.5,
    SIGN_X: 330,
    SIGN_PERIOD: 900,
    GROUND_SX: 30,          // the repeatable middle of ground_tile.png: the logo panel at the right is left out
    GROUND_SW: 900,
    PIPE_W: 64,
    CRANE_W: 128,
    CRANE_FILL: '#3b414a',
    TOP_BODY_ROW: 0.15,     // picture row (share of its height) used to fill the rest of a top pipe
    BOTTOM_BODY_ROW: 0.5,
    GROUND_OVERLAP: 22,     // walls and skyline run this far under the grass: the top of ground_tile.png is see-through there
    GLOW_SCALE: 0.5,
    GLOW_CENTER_X: 87,      // where the star sits inside collectible_star_glow.png
    GLOW_CENTER_Y: 130,
    SCORE_PANEL_SCALE: 0.5,
    SCORE_PANEL_Y: 8,
    // Where ui_score.png prints its "000", in picture pixels; covered and replaced by the live score.
    SCORE_DIGITS: { x: 88, y: 64, w: 200, h: 72 },
    SCORE_COVER: '#2e333b',
    HEART_HEIGHT: 30,
    HEART_GAP: 6,
    HEART_X: 10,
    HEART_Y: 12,
    OVER_PLATE_SCALE: 0.9,
    OVER_PLATE_Y: 120
  };

  // Where the parts sit in each picture, in picture pixels (measured on the 185 px wide pipe files).
  //   top    the part of the top-wall picture that is kept (sy, sh: from the end of the big collar to the
  //          small collar at the gap) and a plain strip of body (body: [from, to]) that is stretched upward
  //   bottom the collar at the gap (sy, sh) and a plain strip of body that is stretched down to the ground
  //   capW, capX  width and left edge of the collar at the gap: it is scaled to the wall width
  var PIPE_PARTS = {
    steel: {
      top: { sy: 114, sh: 310, body: [352, 386], capW: 147, capX: 17 },
      bottom: { sy: 17, sh: 43, body: [66, 112], capW: 162, capX: 10 }
    },
    hot: {
      top: { sy: 114, sh: 301, body: [350, 368], capW: 146, capX: 16 },
      bottom: { sy: 12, sh: 43, body: [70, 110], capW: 153, capX: 13 }
    }
  };
  // The cranes are frames: the legs are carried on as plain steel posts. Picture pixels again.
  var CRANE_PARTS = {
    top: { sy: 36, sh: 149, legs: [[36, 44], [226, 48]] },
    bottom: { sy: 20, sh: 180, legs: [[38, 42], [228, 47]] }
  };

  var WALL_LOOKS = {
    steel: { top: 'pipe_steel_top', bottom: 'pipe_steel_bottom', crane: false, parts: PIPE_PARTS.steel },
    hot: { top: 'pipe_hot_top', bottom: 'pipe_hot_bottom', crane: false, parts: PIPE_PARTS.hot },
    crane: { top: 'obstacle_crane_top', bottom: 'obstacle_crane_bottom', crane: true, parts: CRANE_PARTS }
  };

  function wrap(v, period) {
    return ((v % period) + period) % period;
  }

  function natW(img) { return img.naturalWidth || img.width; }
  function natH(img) { return img.naturalHeight || img.height; }

  // The live score with at least three digits, like the panel's printed "000".
  function padScore(score) {
    var s = String(Math.max(0, Math.floor(score)));
    while (s.length < 3) s = '0' + s;
    return s;
  }

  // loadImage(path, done) calls done(error, image). createAssets asks for each file exactly once, at the start.
  // A file that fails stays missing: get(name) returns null for it and the caller draws the Kiro look.
  function createAssets(loadImage) {
    var images = {};
    var failed = {};
    var requests = [];
    NAMES.forEach(function (name) {
      var path = FILES[name];
      requests.push(path);
      try {
        loadImage(path, function (err, img) {
          if (err || !img) failed[name] = true;
          else images[name] = img;
        });
      } catch (e) {
        failed[name] = true;
      }
    });
    return {
      get: function (name) { return images[name] || null; },
      failed: failed,
      requests: requests
    };
  }

  function drawSky(ctx, c) {
    ctx.fillStyle = LOOK.SKY;
    ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
  }

  function drawClouds(ctx, game, assets) {
    var c = game.config;
    LOOK.CLOUDS.forEach(function (cl) {
      var img = assets.get(cl.name);
      if (!img) return;
      var x = wrap(cl.x - game.distance * LOOK.CLOUD_SPEED, LOOK.CLOUD_PERIOD) - 200;
      ctx.drawImage(img, x, cl.y, natW(img) * LOOK.CLOUD_SCALE, natH(img) * LOOK.CLOUD_SCALE);
    });
  }

  function drawSkyline(ctx, game, assets) {
    var c = game.config;
    var img = assets.get('background_factory');
    if (!img) return;
    var h = LOOK.SKYLINE_HEIGHT;
    var w = natW(img) * h / natH(img);
    var y = c.HEIGHT - c.GROUND_HEIGHT - h + LOOK.GROUND_OVERLAP;
    var x = -wrap(game.distance * LOOK.SKYLINE_SPEED, w);
    for (; x < c.WIDTH; x += w) ctx.drawImage(img, x, y, w, h);
  }

  function drawSign(ctx, game, assets) {
    var c = game.config;
    var img = assets.get('sign_tomorrow');
    if (!img) return;
    var w = natW(img) * LOOK.SIGN_SCALE, h = natH(img) * LOOK.SIGN_SCALE;
    var x = wrap(LOOK.SIGN_X - game.distance * LOOK.SKYLINE_SPEED, LOOK.SIGN_PERIOD) - w;
    ctx.drawImage(img, x, c.HEIGHT - c.GROUND_HEIGHT - h + LOOK.GROUND_OVERLAP, w, h);
  }

  // Kiro look of one part of a wall.
  function kiroPart(ctx, x, y, w, h, c) {
    ctx.fillStyle = '#4caf7a';
    ctx.fillRect(x, y, w, h);
  }

  // A plain steel post (crane leg): flat colour with a light and a dark side.
  function drawPost(ctx, x, w, y0, y1) {
    var h = y1 - y0;
    if (h <= 0) return;
    ctx.fillStyle = LOOK.CRANE_FILL;
    ctx.fillRect(x, y0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y0, Math.max(2, w * 0.22), h);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + w * 0.78, y0, w * 0.22, h);
  }

  // Top wall: the end of the picture sits at the gap; the rest up to the ceiling is the same body stretched,
  // so pipe and filling are one column of the same width.
  function drawWallTop(ctx, wall, look, assets, c) {
    var img = assets.get(look.top);
    if (!img) { kiroPart(ctx, wall.x, 0, c.WALL_WIDTH, wall.gapY, c); return; }
    var p = look.parts.top;
    var s, dw, x;
    if (look.crane) {
      dw = LOOK.CRANE_W;
      s = dw / natW(img);
      x = wall.x + (c.WALL_WIDTH - dw) / 2;
    } else {
      s = c.WALL_WIDTH / p.capW;
      dw = natW(img) * s;
      x = wall.x + c.WALL_WIDTH / 2 - (p.capX + p.capW / 2) * s;
    }
    var sy = p.sy, sh = p.sh;
    var y0 = wall.gapY - sh * s;                     // where the kept part starts
    var dy = y0;
    if (y0 < 0) { sy -= y0 / s; sh += y0 / s; dy = 0; } // wall shorter than the picture: cut its top
    if (y0 > 0) {
      if (look.crane) {
        p.legs.forEach(function (leg) { drawPost(ctx, x + leg[0] * s, leg[1] * s, 0, y0 + 1); });
      } else {
        ctx.drawImage(img, 0, p.body[0], natW(img), p.body[1] - p.body[0], x, 0, dw, y0 + 1);
      }
    }
    ctx.drawImage(img, 0, sy, natW(img), sh, x, dy, dw, sh * s);
  }

  // Bottom wall: the collar (or the frame) sits at the gap; below it the body runs under the grass.
  function drawWallBottom(ctx, wall, look, assets, c) {
    var top = wall.gapY + wall.gapSize;
    var endY = c.HEIGHT - c.GROUND_HEIGHT + LOOK.GROUND_OVERLAP;
    var img = assets.get(look.bottom);
    if (!img) { kiroPart(ctx, wall.x, top, c.WALL_WIDTH, endY - top, c); return; }
    var p = look.parts.bottom;
    var s, dw, x;
    if (look.crane) {
      dw = LOOK.CRANE_W;
      s = dw / natW(img);
      x = wall.x + (c.WALL_WIDTH - dw) / 2;
    } else {
      s = c.WALL_WIDTH / p.capW;
      dw = natW(img) * s;
      x = wall.x + c.WALL_WIDTH / 2 - (p.capX + p.capW / 2) * s;
    }
    var ph = p.sh * s;
    var fillFrom = top + ph - 1;
    if (endY > fillFrom) {
      if (look.crane) {
        p.legs.forEach(function (leg) { drawPost(ctx, x + leg[0] * s, leg[1] * s, fillFrom, endY); });
      } else {
        ctx.drawImage(img, 0, p.body[0], natW(img), p.body[1] - p.body[0], x, fillFrom, dw, endY - fillFrom);
      }
    }
    ctx.drawImage(img, 0, p.sy, natW(img), p.sh, x, top, dw, ph);
  }
  function drawWalls(ctx, game, assets) {
    var c = game.config;
    var hidden = game.blinkHidden && game.blinkHidden();
    game.walls.forEach(function (wall) {
      var look = WALL_LOOKS[wall.look] || WALL_LOOKS.steel;
      if (!(hidden && wall === game.blinkWall)) { // the obstacle Ghosty hit blinks with him
        drawWallTop(ctx, wall, look, assets, c);
        drawWallBottom(ctx, wall, look, assets, c);
      }
      if (wall.star && !wall.star.taken) {
        var p = game.starPos(wall);
        var s = c.STAR_SIZE;
        var star = assets.get('collectible_star');
        if (star) {
          ctx.drawImage(star, p.x - s / 2, p.y - s / 2, s, s);
        } else {
          ctx.fillStyle = '#f5c518';
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
      }
    });
  }

  function drawGlows(ctx, game, assets, now) {
    var glow = assets.get('collectible_star_glow');
    if (!glow) return;
    var w = natW(glow) * LOOK.GLOW_SCALE, h = natH(glow) * LOOK.GLOW_SCALE;
    game.pickups.forEach(function (p) {
      if (now - p.at < 0 || now - p.at >= game.config.GLOW_MS) return;
      ctx.drawImage(glow, p.x - LOOK.GLOW_CENTER_X * LOOK.GLOW_SCALE, p.y - LOOK.GLOW_CENTER_Y * LOOK.GLOW_SCALE, w, h);
    });
  }

  // The bird: the picture of the current frame, cut and placed as the outline was made, so what is
  // drawn is what collides. Without the picture the Kiro ghost is drawn; without that, a white square.
  function drawBird(ctx, game, assets, view) {
    if (game.blinkHidden && game.blinkHidden()) return; // blinking after a lost life
    var g = game.ghost;
    var frame = game.state === 'playing' ? game.birdFrame : 0;
    var img = assets.get('bird_flap_0' + (frame + 1));
    var m = view.masks && view.masks.frames && view.masks.frames[frame];
    if (img && m) {
      ctx.drawImage(img, m.crop.sx, m.crop.sy, m.crop.sw, m.crop.sh,
        g.x + m.draw.dx, g.y + m.draw.dy, m.draw.dw, m.draw.dh);
    } else if (img) {
      ctx.drawImage(img, g.x, g.y, g.w, g.h);
    } else if (view.ghosty) {
      var s = game.config.GHOST_SIZE;
      ctx.drawImage(view.ghosty, g.x + (g.w - s) / 2, g.y + (g.h - s) / 2, s, s);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(g.x, g.y, g.w, g.h);
    }
  }

  function drawGround(ctx, game, assets) {
    var c = game.config;
    var groundY = c.HEIGHT - c.GROUND_HEIGHT;
    var img = assets.get('ground_tile');
    if (!img) {
      ctx.fillStyle = '#6b4f2a';
      ctx.fillRect(0, groundY, c.WIDTH, c.GROUND_HEIGHT);
      return;
    }
    var w = LOOK.GROUND_SW * c.GROUND_HEIGHT / natH(img);
    var x = -wrap(game.distance, w);
    for (; x < c.WIDTH; x += w) {
      ctx.drawImage(img, LOOK.GROUND_SX, 0, LOOK.GROUND_SW, natH(img), x, groundY, w, c.GROUND_HEIGHT);
    }
  }

  function drawHearts(ctx, game, assets, view) {
    var x = LOOK.HEART_X;
    for (var i = 0; i < game.lives && i < 3; i++) {
      var img = assets.get('heart_0' + (i + 1));
      var crop = view.masks && view.masks.hearts && view.masks.hearts[i];
      var h = LOOK.HEART_HEIGHT;
      var w = h;
      if (img && crop) {
        w = crop.sw * h / crop.sh;
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x, LOOK.HEART_Y, w, h);
      } else if (img) {
        w = natW(img) * h / natH(img);
        ctx.drawImage(img, x, LOOK.HEART_Y, w, h);
      } else {
        ctx.fillStyle = '#e53935';
        ctx.fillRect(x, LOOK.HEART_Y, w, h);
      }
      x += w + LOOK.HEART_GAP;
    }
  }

  function drawHud(ctx, game, assets, view) {
    var c = game.config;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    if (game.state === 'playing') {
      var panel = assets.get('ui_score');
      if (panel) {
        var pw = natW(panel) * LOOK.SCORE_PANEL_SCALE, ph = natH(panel) * LOOK.SCORE_PANEL_SCALE;
        var px = (c.WIDTH - pw) / 2, k = pw / natW(panel);
        var d = LOOK.SCORE_DIGITS;
        ctx.drawImage(panel, px, LOOK.SCORE_PANEL_Y, pw, ph);
        // ui_score.png has "000" printed in it: cover those digits, then write the live score in their place.
        ctx.fillStyle = LOOK.SCORE_COVER;
        ctx.fillRect(px + d.x * k, LOOK.SCORE_PANEL_Y + d.y * k, d.w * k, d.h * k);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold ' + Math.round(d.h * k * 0.9) + 'px monospace';
        ctx.textBaseline = 'middle';
        ctx.fillText(padScore(game.score), c.WIDTH / 2, LOOK.SCORE_PANEL_Y + (d.y + d.h / 2) * k);
        ctx.textBaseline = 'alphabetic';
      } else {
        ctx.font = 'bold 48px sans-serif';
        ctx.fillText(String(game.score), c.WIDTH / 2, 70);
      }
    }
    drawHearts(ctx, game, assets, view);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    if (game.state === 'ready') {
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(I18n.t('tapStart'), c.WIDTH / 2, c.HEIGHT / 2 + 80);
    } else if (game.state === 'over') {
      var plate = assets.get('ui_game_over');
      if (plate) {
        var w = natW(plate) * LOOK.OVER_PLATE_SCALE, h = natH(plate) * LOOK.OVER_PLATE_SCALE;
        ctx.drawImage(plate, (c.WIDTH - w) / 2, LOOK.OVER_PLATE_Y, w, h);
      } else {
        ctx.font = 'bold 48px sans-serif';
        ctx.fillText(I18n.t('gameOver'), c.WIDTH / 2, c.HEIGHT / 2 - 70);
      }
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(I18n.t('score', { n: game.score }), c.WIDTH / 2, c.HEIGHT / 2 + 30);
      ctx.font = '16px sans-serif';
      ctx.fillText(I18n.t('tapAgain'), c.WIDTH / 2, c.HEIGHT / 2 + 82);
    }
  }

  // view: { now (ms), ghosty (Kiro ghost picture or null), masks (bird-masks data or null) }
  // Layers, back to front: sky, clouds, skyline and sign, walls and stars, glow, bird, ground, score and hearts.
  function drawAcciaieria(ctx, game, assets, view) {
    view = view || {};
    assets = assets || { get: function () { return null; } };
    drawSky(ctx, game.config);
    if (view.look) view.look.daySky(ctx, game);
    drawClouds(ctx, game, assets);
    drawSkyline(ctx, game, assets);
    drawSign(ctx, game, assets);
    drawWalls(ctx, game, assets);
    drawGlows(ctx, game, assets, view.now || 0);
    if (view.look && game.ghost && !(game.blinkHidden && game.blinkHidden())) {
      view.look.ghostGlow(ctx, game.ghost.x + game.ghost.w / 2, game.ghost.y + game.ghost.h / 2, 64, 'rgba(255,240,170,0.35)');
    }
    drawBird(ctx, game, assets, view);
    drawGround(ctx, game, assets);
    if (view.look) view.look.baseShadows(ctx, game, LOOK.GROUND_OVERLAP);
    if (view.look) view.look.speedLines(ctx, game, view.now);
    drawHud(ctx, game, assets, view);
  }

  // Browser loader: one Image for each file.
  function browserLoader(path, done) {
    var img = new Image();
    img.onload = function () { done(null, img); };
    img.onerror = function () { done(new Error('cannot load ' + path)); };
    img.src = path;
  }

  var api = {
    FILES: FILES, NAMES: NAMES, LOOK: LOOK, WALL_LOOKS: WALL_LOOKS,
    createAssets: createAssets, drawAcciaieria: drawAcciaieria, browserLoader: browserLoader
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyTheme = api;
})(typeof window !== 'undefined' ? window : this);
