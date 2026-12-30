/* Flappy Kiro in 3D. Builds a Three.js scene from the game state: it only looks at the game, it never changes it.
   The game rules stay in game.js; a 3D picture is the same round seen with depth.
   World units are the game's pixels: x grows to the right, y grows UP (game y is flipped), the play area is the plane z = 0.
   Without a document (Node tests) textures are skipped and plain colours are used, so the scene can still be checked. */
(function (root) {
  'use strict';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function wrap(v, period) { return ((v % period) + period) % period; }

  // Draws on a small canvas and makes a texture of it; null when there is no document or no 2D canvas.
  function makeTexture(T, w, h, draw) {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var g = c.getContext('2d');
    if (!g) return null;
    draw(g, w, h);
    return new T.CanvasTexture(c);
  }

  function gradientTexture(T, stops) {
    return makeTexture(T, 4, 256, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  }

  function glowTexture(T) {
    return makeTexture(T, 64, 64, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  }

  function glowSprite(T, tex, color, size, opacity) {
    if (!tex) return null;
    var s = new T.Sprite(new T.SpriteMaterial({
      map: tex, color: color, transparent: true, opacity: opacity, depthWrite: false, blending: T.AdditiveBlending
    }));
    s.scale.set(size, size, 1);
    return s;
  }

  function phong(T, color, extra) {
    var o = { color: color, shininess: 40 };
    if (extra) for (var k in extra) o[k] = extra[k];
    return new T.MeshPhongMaterial(o);
  }

  function addTo(group, mesh, x, y, z) {
    mesh.position.set(x || 0, y || 0, z || 0);
    group.add(mesh);
    return mesh;
  }

  function disposeTree(obj) {
    obj.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); });
  }

  // ---------------------------------------------------------------- characters

  // The Kiro ghost, about 34 units tall, looking to the right.
  function buildGhost(T) {
    var group = new T.Group();
    var body = phong(T, 0xffffff, { emissive: 0x2a2a44, shininess: 60 });
    var dark = new T.MeshPhongMaterial({ color: 0x15151f });
    var head = new T.Mesh(new T.SphereGeometry(17, 24, 16), body);
    head.scale.set(1, 1.05, 1);
    addTo(group, head, 0, 3, 0);
    addTo(group, new T.Mesh(new T.CylinderGeometry(17, 17, 14, 24), body), 0, -6, 0);
    var tails = [];
    [-10, 0, 10].forEach(function (x) {
      var t = new T.Mesh(new T.ConeGeometry(6.5, 12, 12), body);
      t.rotation.z = Math.PI; // point down
      addTo(group, t, x, -17, 0);
      tails.push(t);
    });
    addTo(group, new T.Mesh(new T.SphereGeometry(2.6, 10, 8), dark), 7, 7, 14.5);
    addTo(group, new T.Mesh(new T.SphereGeometry(2.6, 10, 8), dark), 14, 7, 10);
    return { group: group, height: 34, width: 34, tails: tails, wings: [] };
  }

  // The bird with the helmet, about 50 wide and 44 tall, looking to the right.
  function buildBird(T) {
    var group = new T.Group();
    var feather = phong(T, 0x3b4455, { shininess: 25 });
    var belly = phong(T, 0xe8ecf2);
    var white = phong(T, 0xf4f1ec, { shininess: 70 });
    var dark = new T.MeshPhongMaterial({ color: 0x10131a });
    var orange = phong(T, 0xf5a623);
    var body = new T.Mesh(new T.SphereGeometry(19, 24, 16), feather);
    body.scale.set(1.15, 1, 1);
    addTo(group, body, 0, -2, 0);
    var chest = new T.Mesh(new T.SphereGeometry(14, 20, 14), belly);
    chest.scale.set(1, 1.1, 0.9);
    addTo(group, chest, 4, -8, 6);
    addTo(group, new T.Mesh(new T.SphereGeometry(5.5, 14, 10), white), 10, 5, 14);
    addTo(group, new T.Mesh(new T.SphereGeometry(2.8, 10, 8), dark), 12, 5, 18.5);
    addTo(group, new T.Mesh(new T.SphereGeometry(5.5, 14, 10), white), 10, 5, -14);
    addTo(group, new T.Mesh(new T.SphereGeometry(2.8, 10, 8), dark), 12, 5, -18.5);
    var beak = new T.Mesh(new T.ConeGeometry(5.5, 13, 14), orange);
    beak.rotation.z = -Math.PI / 2;
    addTo(group, beak, 24, -1, 0);
    var tail = new T.Mesh(new T.ConeGeometry(5, 13, 10), feather);
    tail.rotation.z = Math.PI / 2;
    addTo(group, tail, -24, -3, 0);
    // helmet: half a ball, a brim and a ridge
    addTo(group, new T.Mesh(new T.SphereGeometry(16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), white), 0, 8, 0);
    addTo(group, new T.Mesh(new T.CylinderGeometry(19, 19, 2.2, 28), white), 0, 8, 0);
    addTo(group, new T.Mesh(new T.BoxGeometry(5, 2.4, 20), phong(T, 0xd9d4cc)), 0, 24, 0);
    // wings
    var wings = [];
    [1, -1].forEach(function (side) {
      var pivot = new T.Group();
      var wing = new T.Mesh(new T.BoxGeometry(22, 4, 14), feather);
      wing.position.set(-8, 0, 0);
      pivot.add(wing);
      pivot.position.set(-2, -3, side * 17);
      group.add(pivot);
      wings.push({ pivot: pivot, side: side });
    });
    return { group: group, height: 44, width: 50, tails: [], wings: wings };
  }

  // ---------------------------------------------------------------- pickups

  function starShape(T, outer, inner) {
    var s = new T.Shape();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? outer : inner;
      var a = Math.PI / 2 + i * Math.PI / 5;
      var x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  function buildStar(T) {
    var geo = new T.ExtrudeGeometry(starShape(T, 21, 9.5), { depth: 7, bevelEnabled: true, bevelSize: 2.2, bevelThickness: 2.2, bevelSegments: 2 });
    geo.center();
    return new T.Mesh(geo, phong(T, 0xffc926, { emissive: 0x6b4a00, shininess: 110 }));
  }

  function buildShieldItem(T) {
    var g = new T.Group();
    var bubble = new T.Mesh(new T.SphereGeometry(20, 20, 14), new T.MeshPhongMaterial({
      color: 0x6ee0ff, emissive: 0x1a6a90, transparent: true, opacity: 0.45, depthWrite: false, shininess: 120
    }));
    g.add(bubble);
    var ring = new T.Mesh(new T.TorusGeometry(20, 1.4, 8, 28), phong(T, 0xdaf6ff, { emissive: 0x3aa0c8 }));
    g.add(ring);
    var core = new T.Mesh(new T.OctahedronGeometry(8), phong(T, 0xffffff, { emissive: 0x4ab8e8 }));
    g.add(core);
    g.userData.core = core;
    return g;
  }

  // ---------------------------------------------------------------- themes

  var THEMES = {
    kiro: {
      sky: [[0, '#0b0a2a'], [0.45, '#2b1f5e'], [0.8, '#8a4a80'], [1, '#f0906c']],
      fallbackSky: 0x1c1747,
      fog: 0x2b1f5e,
      ambient: [0x8f8fc4, 0.85],
      sun: [0xffffff, 0.8],
      groundTop: ['#3fa860', '#35935a'], groundFront: '#5a3f26',
      hills: [{ color: 0x2c2358, z: -380, k: 0.12, n: 6 }, { color: 0x1d1745, z: -240, k: 0.25, n: 5 }]
    },
    acciaieria: {
      sky: [[0, '#4f9fe0'], [0.6, '#9ad2f2'], [1, '#e9f4fb']],
      fallbackSky: 0x8fd0f2,
      fog: 0xbfe0f3,
      ambient: [0xdbe8f5, 0.9],
      sun: [0xfff3d6, 1.0],
      groundTop: ['#6cc23a', '#5aab2e'], groundFront: '#6b4a2b'
    }
  };

  // ---------------------------------------------------------------- the world

  // T: the THREE namespace. version: 'kiro' or 'acciaieria'. cfg: game.js CONFIG.
  function createWorld(T, version, cfg) {
    var acc = version === 'acciaieria';
    var theme = THEMES[acc ? 'acciaieria' : 'kiro'];
    var W = cfg.WIDTH, H = cfg.HEIGHT, G = cfg.GROUND_HEIGHT, WW = cfg.WALL_WIDTH;
    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(40, W / H, 10, 7000);
    var camBase = new T.Vector3(262, 348, 925);
    var camTarget = new T.Vector3(240, 320, 0);
    var glowTex = glowTexture(T);

    var sky = gradientTexture(T, theme.sky);
    scene.background = sky || new T.Color(theme.fallbackSky);
    scene.fog = new T.Fog(theme.fog, 1500, 4200);

    scene.add(new T.AmbientLight(theme.ambient[0], theme.ambient[1]));
    var sun = new T.DirectionalLight(theme.sun[0], theme.sun[1]);
    sun.position.set(-260, 700, 600);
    scene.add(sun);
    var glowLight = new T.PointLight(acc ? 0xffe9b0 : 0xb9a8ff, 0.9, 260, 1.5);
    scene.add(glowLight);

    // ground: a long block, the grass and the earth scroll with the distance run
    var groundTop = makeTexture(T, 128, 128, function (g, w, h) {
      g.fillStyle = theme.groundTop[0];
      g.fillRect(0, 0, w, h);
      g.fillStyle = theme.groundTop[1];
      g.fillRect(0, 0, w / 2, h);
    });
    var groundFront = makeTexture(T, 128, 128, function (g, w, h) {
      g.fillStyle = theme.groundFront;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      [[18, 40, 9], [70, 22, 7], [100, 70, 10], [40, 96, 8], [12, 120, 6], [84, 112, 7]].forEach(function (d) {
        g.beginPath();
        g.arc(d[0], d[1], d[2], 0, 6.2832);
        g.fill();
      });
      g.fillStyle = theme.groundTop[0];
      g.fillRect(0, 0, w, 14);
    });
    var GW = 2800, GD = 800;
    [groundTop, groundFront].forEach(function (t) {
      if (!t) return;
      t.wrapS = t.wrapT = T.RepeatWrapping;
    });
    if (groundTop) groundTop.repeat.set(GW / 128, GD / 128);
    if (groundFront) groundFront.repeat.set(GW / 128, 1);
    var earth = phong(T, groundFront ? 0xffffff : 0x6b4a2b, { map: groundFront, shininess: 5 });
    var grass = phong(T, groundTop ? 0xffffff : 0x4caf50, { map: groundTop, shininess: 5 });
    var ground = new T.Mesh(new T.BoxGeometry(GW, 300, GD), [earth, earth, grass, earth, earth, earth]);
    ground.position.set(240, G - 150, -300);
    scene.add(ground);

    // parallax things: placeAt(dist) gives the x of each; they move left slower than the walls the farther away they are
    var parallax = [];
    function addParallax(obj, placeAt) {
      scene.add(obj);
      parallax.push({ obj: obj, placeAt: placeAt });
    }

    var twinkle = null;
    var stars = null;
    if (!acc) {
      var pts = [];
      var seed = 7;
      var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (var i = 0; i < 160; i++) pts.push(-700 + rnd() * 1700, 160 + rnd() * 900, -900 - rnd() * 400);
      var sg = new T.BufferGeometry();
      sg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      twinkle = new T.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false });
      stars = new T.Points(sg, twinkle);
      scene.add(stars);
      var moon = new T.Mesh(new T.SphereGeometry(70, 24, 16), new T.MeshBasicMaterial({ color: 0xfff1c4, fog: false }));
      moon.position.set(420, 560, -900);
      scene.add(moon);
      var mg = glowSprite(T, glowTex, 0xfff1c4, 520, 0.35);
      if (mg) { mg.position.set(420, 560, -910); scene.add(mg); }
      theme.hills.forEach(function (h, hi) {
        var group = new T.Group();
        var mat = phong(T, h.color, { shininess: 4 });
        for (var j = 0; j < h.n * 2; j++) { // two periods side by side, so the scroll has no seam
          var r = 90 + (((j % h.n) * 53 + hi * 37) % 80);
          var hill = new T.Mesh(new T.SphereGeometry(1, 20, 12), mat);
          hill.scale.set(r * 1.9, r * 0.75, 120);
          hill.position.set(j * (1300 / h.n), G - r * 0.12, 0);
          group.add(hill);
        }
        group.position.z = h.z;
        addParallax(group, function (dist) { return -300 - wrap(dist * h.k, 1300); });
      });
    } else {
      var sunBall = new T.Mesh(new T.SphereGeometry(55, 24, 16), new T.MeshBasicMaterial({ color: 0xfff3b0, fog: false }));
      sunBall.position.set(400, 540, -900);
      scene.add(sunBall);
      var sg2 = glowSprite(T, glowTex, 0xfff3b0, 700, 0.5);
      if (sg2) { sg2.position.set(400, 540, -910); scene.add(sg2); }
      // clouds
      var cloudMat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555e66 });
      [[90, 470, -420, 1], [330, 560, -520, 1.3], [620, 430, -380, 0.8]].forEach(function (c) {
        var cl = new T.Group();
        [[0, 0, 26], [28, 6, 20], [-26, 4, 18], [10, 14, 20]].forEach(function (p) {
          var s = new T.Mesh(new T.SphereGeometry(p[2], 14, 10), cloudMat);
          s.scale.set(1, 0.7, 0.8);
          s.position.set(p[0], p[1], 0);
          cl.add(s);
        });
        cl.scale.setScalar(c[3] * 1.2);
        cl.position.y = c[1];
        cl.position.z = c[2];
        addParallax(cl, function (dist) { return wrap(c[0] - dist * 0.3, 1000) - 250; });
      });
      // factory skyline: the same two units repeat, so the scroll has no seam
      var hallMat = phong(T, 0x6b747e, { shininess: 10 });
      var hallMat2 = phong(T, 0x8a939c, { shininess: 10 });
      var roofMat = phong(T, 0x4b535c, { shininess: 10 });
      var glassMat = phong(T, 0x2f4d6b, { emissive: 0x10202f, shininess: 60 });
      var chimney = phong(T, 0x59616b, { shininess: 20 });
      var signTex = makeTexture(T, 256, 64, function (g, w, h) {
        g.fillStyle = '#d4d8dc';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#232a37';
        g.font = 'bold 34px Arial, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('ACCIAIERIA', w / 2, h / 2 + 2);
      });
      var buildUnit = function (variant) {
        var u = new T.Group();
        var hall = new T.Mesh(new T.BoxGeometry(300, 120, 140), variant ? hallMat2 : hallMat);
        addTo(u, hall, 150, G + 60, 0);
        addTo(u, new T.Mesh(new T.BoxGeometry(310, 10, 150), roofMat), 150, G + 125, 0);
        for (var w = 0; w < 6; w++) addTo(u, new T.Mesh(new T.BoxGeometry(26, 14, 2), glassMat), 40 + w * 44, G + 82, 71);
        if (variant) {
          addTo(u, new T.Mesh(new T.CylinderGeometry(14, 18, 230, 14), chimney), 60, G + 235, -20);
          addTo(u, new T.Mesh(new T.CylinderGeometry(11, 14, 170, 14), chimney), 110, G + 205, -30);
          var sign = new T.Mesh(new T.PlaneGeometry(130, 32), new T.MeshBasicMaterial({ color: signTex ? 0xffffff : 0xd4d8dc, map: signTex }));
          addTo(u, sign, 200, G + 100, 71.5);
        } else {
          addTo(u, new T.Mesh(new T.CylinderGeometry(16, 20, 280, 14), chimney), 230, G + 260, -20);
        }
        addTo(u, new T.Mesh(new T.BoxGeometry(260, 70, 110), variant ? hallMat : hallMat2), 470, G + 35, 10);
        return u;
      };
      for (var u = 0; u < 5; u++) {
        var unit = buildUnit(u % 2);
        unit.position.z = -260;
        addParallax(unit, (function (slot) { return function (dist) { return -250 + slot * 700 - wrap(dist * 0.15, 1400); }; })(u));
      }
    }

    // ---- the character
    var hero = acc ? buildBird(T) : buildGhost(T);
    scene.add(hero.group);
    var heroGlow = glowSprite(T, glowTex, acc ? 0xffeeaa : 0xb9a8ff, 120, acc ? 0.3 : 0.5);
    if (heroGlow) scene.add(heroGlow);
    var aura = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshPhongMaterial({
      color: 0x6ee0ff, emissive: 0x1a6a90, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending
    }));
    aura.visible = false;
    scene.add(aura);

    // ---- walls
    var mats = {
      kiro: [phong(T, 0x4caf7a, { shininess: 50 }), phong(T, 0x3b9a69, { shininess: 50 })],
      steel: [phong(T, 0x8f98a3, { shininess: 90, specular: 0xbbbbbb }), phong(T, 0x59616b, { shininess: 60 })],
      hot: [phong(T, 0xe0661c, { emissive: 0x8a2c00, shininess: 40 }), phong(T, 0x464b53, { shininess: 60 })],
      craneBody: phong(T, 0x3d434c, { shininess: 40 }),
      yellow: phong(T, 0xf2b705, { shininess: 30 }),
      black: phong(T, 0x14161a, { shininess: 10 })
    };
    var walls = new Map();
    var pickupsRoot = new T.Group();
    scene.add(pickupsRoot);

    // A pipe from y0 up to y1 (world y) with its collar at the end next to the gap (atTop: the collar is at y0).
    function pipe(group, look, y0, y1, atTop) {
      var len = y1 - y0;
      if (len <= 0) return;
      var m = mats[look];
      var body = new T.Mesh(new T.CylinderGeometry(WW / 2, WW / 2, len, 22), m[0]);
      addTo(group, body, 0, (y0 + y1) / 2, 0);
      var collar = new T.Mesh(new T.CylinderGeometry(WW / 2 + 5, WW / 2 + 5, 24, 22), m[1]);
      addTo(group, collar, 0, atTop ? y0 + 12 : y1 - 12, 0);
    }

    function crane(group, y0, y1, atTop) {
      var len = y1 - y0;
      if (len <= 0) return;
      [-1, 1].forEach(function (s) { addTo(group, new T.Mesh(new T.BoxGeometry(12, len, 14), mats.craneBody), s * (WW / 2 - 4), (y0 + y1) / 2, 0); });
      var by = atTop ? y0 + 14 : y1 - 14;
      addTo(group, new T.Mesh(new T.BoxGeometry(WW + 26, 28, 34), mats.craneBody), 0, by, 0);
      for (var i = 0; i < 5; i++) {
        addTo(group, new T.Mesh(new T.BoxGeometry((WW + 26) / 5, 28.4, 34.6), i % 2 ? mats.black : mats.yellow), -((WW + 26) / 2) + (WW + 26) / 10 + i * (WW + 26) / 5, by, 0);
      }
    }

    function buildWall(wall) {
      var g = new T.Group();
      var look = acc ? (wall.look || 'steel') : 'kiro';
      var gapTop = H - wall.gapY;                  // world y of the top edge of the gap
      var gapBottom = H - (wall.gapY + wall.gapSize);
      if (look === 'crane') {
        crane(g, gapTop, H + 500, true);
        crane(g, G - 20, gapBottom, false);
      } else {
        pipe(g, look, gapTop, H + 500, true);
        pipe(g, look, G - 20, gapBottom, false);
      }
      var pickups = {};
      if (wall.star) { pickups.star = buildStar(T); pickupsRoot.add(pickups.star); }
      if (wall.shield) { pickups.shield = buildShieldItem(T); pickupsRoot.add(pickups.shield); }
      scene.add(g);
      return { group: g, pickups: pickups };
    }

    function removeWall(entry) {
      scene.remove(entry.group);
      disposeTree(entry.group);
      ['star', 'shield'].forEach(function (k) {
        if (entry.pickups[k]) { pickupsRoot.remove(entry.pickups[k]); disposeTree(entry.pickups[k]); }
      });
    }

    var world = { scene: scene, camera: camera, version: version, hero: hero, walls: walls, transform: [1, 0, 0, 1, 0, 0] };

    // Where the play plane z = 0 lands on the 480 x 640 picture, as a canvas transform [a, b, c, d, e, f]:
    // lets 2D effects drawn in game pixels sit on the 3D scene.
    function project(x, y) {
      var v = new T.Vector3(x, H - y, 0).project(camera);
      return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
    }
    function computeTransform() {
      camera.updateMatrixWorld(true);
      var p00 = project(0, 0), p10 = project(W, 0), p01 = project(0, H);
      world.transform = [(p10.x - p00.x) / W, (p10.y - p00.y) / W, (p01.x - p00.x) / H, (p01.y - p00.y) / H, p00.x, p00.y];
    }

    // game may be null (the start screen shows the scene without a round). opts: { shake: { x, y } }
    world.update = function (game, now, opts) {
      now = now || 0;
      var dist = game ? game.distance : now * 0.07;
      var i, gh = game && game.ghost;

      // walls
      var live = new Set(game ? game.walls : []);
      walls.forEach(function (entry, wall) {
        if (!live.has(wall)) { removeWall(entry); walls.delete(wall); }
      });
      if (game) {
        game.walls.forEach(function (wall) {
          var entry = walls.get(wall);
          if (!entry) { entry = buildWall(wall); walls.set(wall, entry); }
          var cx = wall.x + WW / 2;
          entry.group.position.x = cx;
          var py = H - (wall.gapY + wall.gapSize / 2);
          if (entry.pickups.star) {
            var st = entry.pickups.star;
            st.visible = !wall.star.taken;
            st.position.set(cx, py + Math.sin(now / 300 + cx * 0.02) * 4, 0);
            st.rotation.y = now / 420;
          }
          if (entry.pickups.shield) {
            var sh = entry.pickups.shield;
            sh.visible = !wall.shield.taken;
            sh.position.set(cx, py + Math.sin(now / 260) * 4, 0);
            sh.rotation.y = now / 600;
            if (sh.userData.core) sh.userData.core.rotation.x = now / 350;
          }
        });
      }

      // ground and parallax things scroll with the distance run
      if (groundTop) groundTop.offset.x = dist / 128;
      if (groundFront) groundFront.offset.x = dist / 128;
      for (i = 0; i < parallax.length; i++) parallax[i].obj.position.x = parallax[i].placeAt(dist);
      if (twinkle) twinkle.opacity = 0.7 + Math.sin(now / 500) * 0.25;

      // the character
      var cxh, cyh, w = hero.width, h = hero.height;
      var state = game ? game.state : 'ready';
      if (gh) {
        cxh = gh.x + gh.w / 2;
        cyh = H - (gh.y + gh.h / 2);
        w = gh.w; h = gh.h;
      } else {
        cxh = 110 + 17;
        cyh = H - 215; // above the menu entries of the start screen
      }
      if (state === 'ready') cyh += Math.sin(now / 260) * 5;
      var s = Math.min(w / hero.width, h / hero.height);
      hero.group.scale.setScalar(s);
      hero.group.position.set(cxh, cyh, 0);
      var vy = gh ? gh.vy : 0;
      hero.group.rotation.z = state === 'ready' ? 0 : -clamp(vy / 900, -0.4, 0.7);
      hero.group.visible = !(game && game.blinkHidden && game.blinkHidden());
      var flap = state === 'playing' ? Math.sin(now / 80) : Math.sin(now / 240) * 0.5;
      hero.wings.forEach(function (wg) { wg.pivot.rotation.x = wg.side * (0.15 + flap * 0.65); });
      hero.tails.forEach(function (t, k) { t.rotation.x = Math.sin(now / 200 + k) * 0.25; });
      if (heroGlow) heroGlow.position.set(cxh, cyh, 0);
      glowLight.position.set(cxh, cyh, 60);
      var hasShield = !!(game && game.shield);
      aura.visible = hasShield;
      if (hasShield) {
        var ar = Math.max(w, h) * 0.78 + Math.sin(now / 180) * 2;
        aura.scale.setScalar(ar);
        aura.position.set(cxh, cyh, 0);
      }

      // camera: a little sway, plus the shake of a crash
      var sx = opts && opts.shake ? opts.shake.x : 0, sy = opts && opts.shake ? opts.shake.y : 0;
      camera.position.set(camBase.x + Math.sin(now / 2300) * 6 + sx, camBase.y + Math.sin(now / 1900) * 3 + sy, camBase.z);
      camera.lookAt(camTarget.x + sx * 0.5, camTarget.y + sy * 0.5, camTarget.z);
      computeTransform();
    };

    world.dispose = function () {
      walls.forEach(removeWall);
      walls.clear();
    };

    return world;
  }

  // ---------------------------------------------------------------- the page renderer

  // Wraps a WebGL canvas. Returns null when this browser cannot make a WebGL context.
  function createRenderer(T, canvas, cfg) {
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return null; }
    if (!renderer || !renderer.getContext || !renderer.getContext()) return null;
    var worlds = {};
    var last = null;
    var size = { w: 0, h: 0 };

    function fit() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || (w === size.w && h === size.h)) return;
      size.w = w;
      size.h = h;
      renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.75));
      renderer.setSize(w, h, false);
    }

    return {
      renderer: renderer,
      // game may be null for the start screen.
      render: function (version, game, now, opts) {
        var v = version === 'acciaieria' ? 'acciaieria' : 'kiro';
        var world = worlds[v] || (worlds[v] = createWorld(T, v, cfg));
        if (last && last !== world) last.update(null, now); // an unused scene drops its walls
        world.update(game, now, opts);
        fit();
        renderer.render(world.scene, world.camera);
        last = world;
      },
      transform: function () { return last ? last.transform : [1, 0, 0, 1, 0, 0]; }
    };
  }

  var api = { createWorld: createWorld, createRenderer: createRenderer, THEMES: THEMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyRender3d = api;
})(typeof window !== 'undefined' ? window : this);
