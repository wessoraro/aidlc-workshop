/* Visual effects: night sky, hills, shaded walls, particles, score pop-ups, screen shake,
   flashes, vignette and nicer buttons. Drawing only: it never changes the game rules.
   Every draw function does nothing on a canvas without gradients (the test doubles),
   so the plain drawing code keeps working unchanged. */
(function (root) {
  'use strict';

  // True for a real canvas 2D context.
  function fancy(ctx) {
    return !!ctx && typeof ctx.createLinearGradient === 'function' && typeof ctx.save === 'function';
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function wrap(v, period) { return ((v % period) + period) % period; }

  // Fixed star positions (same every run), so the sky does not jump around.
  var STARS = [];
  (function () {
    var s = 12345;
    function r() { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }
    for (var i = 0; i < 70; i++) STARS.push({ x: r() * 480, y: r() * 400, r: 0.6 + r() * 1.5, p: r() * 6.28, sp: 1 + r() * 2.5 });
  })();

  function hills(ctx, w, h, baseY, amp, period, offset, phase, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var x = 0; x <= w + 8; x += 8) {
      var u = x + offset;
      var y = baseY - amp * (0.6 * Math.sin(u / period) + 0.4 * Math.sin(u / (period * 0.47) + phase));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Night sky for the Kiro look and the menu: gradient, twinkling stars, moon, two layers of hills.
  function nightBackdrop(ctx, c, distance, now) {
    if (!fancy(ctx)) return;
    var groundY = c.HEIGHT - (c.GROUND_HEIGHT || 0);
    var g = ctx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, '#12123a');
    g.addColorStop(0.55, '#3b2a6b');
    g.addColorStop(0.85, '#b5527a');
    g.addColorStop(1, '#f2a07a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.WIDTH, groundY);

    var t = (now || 0) / 1000;
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      if (s.y > groundY * 0.75) continue;
      var a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.p));
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
    }

    var mx = 385, my = 105;
    var glow = ctx.createRadialGradient(mx, my, 10, mx, my, 110);
    glow.addColorStop(0, 'rgba(255,246,210,0.45)');
    glow.addColorStop(1, 'rgba(255,246,210,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 110, my - 110, 220, 220);
    ctx.fillStyle = '#fdf6d8';
    ctx.beginPath();
    ctx.arc(mx, my, 28, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,175,140,0.45)';
    ctx.beginPath(); ctx.arc(mx - 9, my - 6, 6, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 10, my + 8, 4, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 6, my - 12, 3, 0, 6.2832); ctx.fill();

    hills(ctx, c.WIDTH, groundY, groundY - 60, 38, 70, distance * 0.08, 1.3, '#2b2358');
    hills(ctx, c.WIDTH, groundY, groundY - 18, 26, 48, distance * 0.22, 4.1, '#1d1946');
  }

  // Shading, rims and a highlight over the plain green walls.
  function shadeWalls(ctx, game) {
    if (!fancy(ctx)) return;
    var c = game.config;
    var groundY = c.HEIGHT - c.GROUND_HEIGHT;
    var LIP = 18;
    game.walls.forEach(function (w) {
      var sh = ctx.createLinearGradient(w.x, 0, w.x + c.WALL_WIDTH, 0);
      sh.addColorStop(0, 'rgba(255,255,255,0.32)');
      sh.addColorStop(0.3, 'rgba(255,255,255,0)');
      sh.addColorStop(0.7, 'rgba(0,0,0,0)');
      sh.addColorStop(1, 'rgba(0,0,0,0.38)');
      var bottomY = w.gapY + w.gapSize;
      var parts = [
        { y: 0, h: w.gapY, lipY: w.gapY - LIP },
        { y: bottomY, h: groundY - bottomY, lipY: bottomY }
      ];
      parts.forEach(function (p) {
        if (p.h <= 0) return;
        ctx.fillStyle = sh;
        ctx.fillRect(w.x, p.y, c.WALL_WIDTH, p.h);
        ctx.fillStyle = '#3f9467';
        ctx.fillRect(w.x - 5, p.lipY, c.WALL_WIDTH + 10, LIP);
        ctx.fillStyle = sh;
        ctx.fillRect(w.x - 5, p.lipY, c.WALL_WIDTH + 10, LIP);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(w.x - 5, p.lipY, c.WALL_WIDTH + 10, 2);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(w.x - 5, p.lipY + LIP - 2, c.WALL_WIDTH + 10, 2);
      });
    });
  }

  function groundDecor(ctx, game) {
    if (!fancy(ctx)) return;
    var c = game.config;
    var y = c.HEIGHT - c.GROUND_HEIGHT;
    ctx.fillStyle = '#5fcf8a';
    ctx.fillRect(0, y, c.WIDTH, 6);
    ctx.fillStyle = '#3f9467';
    ctx.fillRect(0, y + 6, c.WIDTH, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (var x = -wrap(game.distance, 36); x < c.WIDTH; x += 36) ctx.fillRect(x, y + 18, 18, 7);
    var sh = ctx.createLinearGradient(0, y, 0, c.HEIGHT);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, y, c.WIDTH, c.GROUND_HEIGHT);
  }

  // Light over the flat blue sky of the Acciaieria look: depth plus a low sun.
  function daySky(ctx, game) {
    if (!fancy(ctx)) return;
    var c = game.config;
    var g = ctx.createLinearGradient(0, 0, 0, c.HEIGHT);
    g.addColorStop(0, 'rgba(40,90,180,0.40)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(255,200,130,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
    var sun = ctx.createRadialGradient(400, 120, 6, 400, 120, 150);
    sun.addColorStop(0, 'rgba(255,248,200,0.95)');
    sun.addColorStop(0.2, 'rgba(255,240,170,0.5)');
    sun.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(250, 0, 230, 280);
  }

  // Soft shadow where each wall meets the grass, so walls and ground read as one scene.
  function baseShadows(ctx, game, overlap) {
    if (!fancy(ctx) || typeof ctx.ellipse !== 'function') return;
    var c = game.config;
    var y = c.HEIGHT - c.GROUND_HEIGHT + Math.max(4, (overlap || 0) * 0.45);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    game.walls.forEach(function (w) {
      ctx.beginPath();
      ctx.ellipse(w.x + c.WALL_WIDTH / 2, y, c.WALL_WIDTH * 0.62, 6, 0, 0, 6.2832);
      ctx.fill();
    });
  }

  function ghostGlow(ctx, x, y, r, color) {
    if (!fancy(ctx)) return;
    var g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, color || 'rgba(190,170,255,0.55)');
    g.addColorStop(1, 'rgba(190,170,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function vignette(ctx, c) {
    if (!fancy(ctx)) return;
    var g = ctx.createRadialGradient(c.WIDTH / 2, c.HEIGHT / 2, c.HEIGHT * 0.35, c.WIDTH / 2, c.HEIGHT / 2, c.HEIGHT * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
  }

  // Streaks that appear as the game speeds up.
  function speedLines(ctx, game, now) {
    if (!fancy(ctx) || game.state !== 'playing' || game.speed < 200) return;
    var c = game.config;
    var k = clamp((game.speed - 200) / 120, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.13 * k).toFixed(3) + ')';
    for (var i = 0; i < 7; i++) {
      var span = c.WIDTH + 160;
      var x = c.WIDTH - wrap((now || 0) * (0.7 + (i % 3) * 0.35) + i * 151, span) + 40;
      var y = 40 + ((i * 89) % (c.HEIGHT - c.GROUND_HEIGHT - 60));
      ctx.fillRect(x, y, 40 + (i % 3) * 22, 1.5);
    }
  }

  function button(ctx, it, hover) {
    if (!fancy(ctx)) return false;
    var top = hover ? '#7c6cf2' : '#565b78';
    var bot = hover ? '#4a38c9' : '#34374d';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    var g = ctx.createLinearGradient(0, it.y, 0, it.y + it.h);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    roundRect(ctx, it.x, it.y, it.w, it.h, 12);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = hover ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    roundRect(ctx, it.x, it.y, it.w, it.h, 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(it.label, it.x + it.w / 2 + 1, it.y + it.h / 2 + 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(it.label, it.x + it.w / 2, it.y + it.h / 2 + 8);
    return true;
  }

  // A floating shield bubble where a shield waits in a gap (x, y is its middle).
  function shieldItem(ctx, x, y, now) {
    if (!fancy(ctx) || typeof ctx.arc !== 'function') return;
    var by = y + Math.sin((now || 0) / 260) * 4;
    var g = ctx.createRadialGradient(x - 5, by - 6, 2, x, by, 22);
    g.addColorStop(0, 'rgba(210,250,255,0.95)');
    g.addColorStop(0.6, 'rgba(70,200,255,0.55)');
    g.addColorStop(1, 'rgba(70,200,255,0.12)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, by, 22, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // the shield sign
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - 9, by - 9);
    ctx.lineTo(x + 9, by - 9);
    ctx.lineTo(x + 9, by + 1);
    ctx.quadraticCurveTo(x + 9, by + 9, x, by + 12);
    ctx.quadraticCurveTo(x - 9, by + 9, x - 9, by + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(40,150,230,0.9)';
    ctx.fillRect(x - 1.5, by - 6, 3, 13);
  }

  // The bubble around Ghosty while he holds a shield. blink: it flickers in the last moments after a hit.
  function shieldAura(ctx, ghost, now) {
    if (!fancy(ctx) || typeof ctx.arc !== 'function' || !ghost) return;
    var cx = ghost.x + ghost.w / 2, cy = ghost.y + ghost.h / 2;
    var r = Math.max(ghost.w, ghost.h) * 0.75 + Math.sin((now || 0) / 180) * 2;
    var g = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r);
    g.addColorStop(0, 'rgba(110,220,255,0.05)');
    g.addColorStop(1, 'rgba(110,220,255,0.45)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,245,255,0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // A floating orb where a power-up waits in a gap. kind: 'slow' (violet hourglass) or 'double' (gold x2).
  function powerItem(ctx, x, y, kind, now) {
    if (!fancy(ctx) || typeof ctx.arc !== 'function') return;
    var by = y + Math.sin((now || 0) / 240) * 4;
    var slow = kind === 'slow';
    var g = ctx.createRadialGradient(x - 5, by - 6, 2, x, by, 22);
    g.addColorStop(0, slow ? 'rgba(225,215,255,0.97)' : 'rgba(255,245,200,0.97)');
    g.addColorStop(0.6, slow ? 'rgba(130,110,255,0.7)' : 'rgba(255,190,40,0.7)');
    g.addColorStop(1, slow ? 'rgba(130,110,255,0.15)' : 'rgba(255,190,40,0.15)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, by, 22, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    if (slow) { // an hourglass
      ctx.beginPath();
      ctx.moveTo(x - 8, by - 11);
      ctx.lineTo(x + 8, by - 11);
      ctx.lineTo(x, by);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x + 8, by + 11);
      ctx.lineTo(x - 8, by + 11);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7a4a00';
      ctx.fillText('x2', x, by + 7);
    }
  }
  var MEDAL_COLORS = {
    gold: ['#ffe27a', '#e0a800', '#8a6400'],
    silver: ['#f2f4f8', '#aab2c0', '#59606e'],
    bronze: ['#f0b27a', '#c27a3a', '#6e3f14']
  };

  // A round medal with a star in it; name is 'gold', 'silver' or 'bronze'.
  function medal(ctx, x, y, r, name) {
    var col = MEDAL_COLORS[name];
    if (!col || typeof ctx.arc !== 'function') return;
    ctx.fillStyle = col[2];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = col[1];
    ctx.beginPath();
    ctx.arc(x, y, r - 3, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = col[0];
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rad = i % 2 === 0 ? r * 0.62 : r * 0.28;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Particles, pop-ups, shake and flash. random: number source in [0, 1) (default Math.random).
  function createFx(random) {
    var rnd = random || Math.random;
    var fx = { particles: [], popups: [], shakeLeft: 0, shakeMag: 0, flashLeft: 0, flashColor: '255,60,60', trailT: 0 };

    function spark(x, y, speed, life, size, color, grav, add) {
      var a = rnd() * 6.2832;
      var v = speed * (0.4 + rnd() * 0.6);
      fx.particles.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.6 + rnd() * 0.4), max: life, size: size * (0.6 + rnd() * 0.6),
        color: color, grav: grav, add: !!add
      });
      if (fx.particles.length > 400) fx.particles.shift();
    }

    // Small puff behind Ghosty when he flaps.
    fx.flap = function (ghost) {
      if (!ghost) return;
      for (var i = 0; i < 6; i++) {
        spark(ghost.x + ghost.w * 0.2, ghost.y + ghost.h * 0.75, 70, 0.45, 4, '255,255,255', 120, false);
      }
    };

    // A point scored: pop-up and a few sparkles.
    fx.point = function (x, y, text, gold) {
      fx.popups.push({ x: x, y: y, text: text, life: 0.9, max: 0.9, gold: !!gold });
      var n = gold ? 26 : 8;
      for (var i = 0; i < n; i++) spark(x, y, gold ? 230 : 110, gold ? 0.8 : 0.5, gold ? 4 : 3, gold ? '255,215,64' : '160,255,200', 60, true);
    };

    // A collision: burst, shake and red flash. The last life gets a bigger one.
    fx.reduced = false; // true for people who asked their system for less motion: no shake, no flash, no confetti

    fx.crash = function (ghost, final) {
      if (!ghost) return;
      var x = ghost.x + ghost.w / 2, y = ghost.y + ghost.h / 2;
      var n = final ? 46 : 26;
      for (var i = 0; i < n; i++) spark(x, y, final ? 340 : 240, 0.9, 5, i % 3 === 0 ? '255,255,255' : '255,120,90', 400, i % 2 === 0);
      if (fx.reduced) return;
      fx.flashColor = '255,60,60';
      fx.shakeLeft = final ? 0.5 : 0.3;
      fx.shakeMag = final ? 14 : 8;
      fx.flashLeft = final ? 0.45 : 0.25;
    };

    // A star or a shield picked up: a ring of sparkles. kind: 'star' (gold) or 'shield' (blue).
    fx.sparkle = function (x, y, kind) {
      var color = kind === 'shield' ? '120,230,255' : kind === 'slow' ? '160,140,255' : '255,215,64';
      for (var i = 0; i < 22; i++) spark(x, y, 190, 0.7, 4, i % 4 === 0 ? '255,255,255' : color, 40, true);
    };

    // The shield takes a hit: blue burst, small shake and a blue flash.
    fx.shieldBreak = function (ghost) {
      if (!ghost) return;
      var x = ghost.x + ghost.w / 2, y = ghost.y + ghost.h / 2;
      for (var i = 0; i < 34; i++) spark(x, y, 280, 0.8, 4.5, i % 3 === 0 ? '255,255,255' : '120,230,255', 120, true);
      if (fx.reduced) return;
      fx.flashColor = '120,230,255';
      fx.shakeLeft = 0.2;
      fx.shakeMag = 6;
      fx.flashLeft = 0.25;
    };

    // A new record: coloured paper falling over the whole screen.
    fx.confetti = function () {
      if (fx.reduced) return;
      var colors = ['255,215,64', '120,230,255', '255,120,160', '160,255,160', '200,160,255'];
      for (var i = 0; i < 70; i++) {
        fx.particles.push({
          x: rnd() * 480, y: -10 - rnd() * 60, vx: (rnd() - 0.5) * 120, vy: 60 + rnd() * 120,
          life: 1.6 + rnd() * 0.8, max: 2.4, size: 3 + rnd() * 3,
          color: colors[i % colors.length], grav: 160, add: false
        });
      }
      while (fx.particles.length > 400) fx.particles.shift();
    };
    fx.update = function (dt, game) {
      var i;
      for (i = fx.particles.length - 1; i >= 0; i--) {
        var p = fx.particles[i];
        p.life -= dt;
        if (p.life <= 0) { fx.particles.splice(i, 1); continue; }
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (i = fx.popups.length - 1; i >= 0; i--) {
        var q = fx.popups[i];
        q.life -= dt;
        q.y -= 48 * dt;
        if (q.life <= 0) fx.popups.splice(i, 1);
      }
      fx.shakeLeft = Math.max(0, fx.shakeLeft - dt);
      fx.flashLeft = Math.max(0, fx.flashLeft - dt);
      // Soft trail behind Ghosty while a round runs.
      if (game && game.state === 'playing' && game.ghost) {
        fx.trailT += dt;
        while (fx.trailT >= 0.05) {
          fx.trailT -= 0.05;
          spark(game.ghost.x + 4, game.ghost.y + game.ghost.h / 2, 14, 0.5, 3.5, '200,185,255', 0, true);
        }
      }
    };

    fx.clear = function () { fx.particles.length = 0; fx.popups.length = 0; fx.shakeLeft = 0; fx.flashLeft = 0; };

    // Wrap the scene in begin/end to shake it.
    fx.begin = function (ctx) {
      if (!fancy(ctx) || fx.shakeLeft <= 0) return false;
      var m = fx.shakeMag * (fx.shakeLeft / 0.5);
      ctx.save();
      ctx.translate((rnd() - 0.5) * 2 * m, (rnd() - 0.5) * 2 * m);
      return true;
    };
    fx.end = function (ctx, begun) { if (begun) ctx.restore(); };

    fx.drawParticles = function (ctx) {
      if (!fancy(ctx)) return;
      ctx.save();
      for (var i = 0; i < fx.particles.length; i++) {
        var p = fx.particles[i];
        var a = clamp(p.life / p.max, 0, 1);
        ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
        ctx.fillStyle = 'rgba(' + p.color + ',' + a.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + 0.6 * a)), 0, 6.2832);
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px sans-serif';
      for (var j = 0; j < fx.popups.length; j++) {
        var q = fx.popups[j];
        var qa = clamp(q.life / q.max, 0, 1);
        ctx.globalAlpha = qa;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillText(q.text, q.x + 2, q.y + 2);
        ctx.fillStyle = q.gold ? '#ffd740' : '#b9ffd6';
        ctx.fillText(q.text, q.x, q.y);
      }
      ctx.restore();
    };

    fx.drawFlash = function (ctx, c) {
      if (!fancy(ctx) || fx.flashLeft <= 0) return;
      ctx.fillStyle = 'rgba(' + fx.flashColor + ',' + (clamp(fx.flashLeft / 0.45, 0, 1) * 0.45).toFixed(3) + ')';
      ctx.fillRect(0, 0, c.WIDTH, c.HEIGHT);
    };

    return fx;
  }

  var api = {
    fancy: fancy, createFx: createFx, nightBackdrop: nightBackdrop, shadeWalls: shadeWalls,
    groundDecor: groundDecor, daySky: daySky, baseShadows: baseShadows, ghostGlow: ghostGlow, vignette: vignette,
    speedLines: speedLines, button: button, roundRect: roundRect,
    shieldItem: shieldItem, shieldAura: shieldAura, powerItem: powerItem, medal: medal
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyFx = api;
})(typeof window !== 'undefined' ? window : this);
