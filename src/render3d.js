/* Acciaieria in 3D. Builds a Three.js scene from the game state: it only looks at the game, it never changes it.
   The rules stay in game.js; the 3D picture is the same round seen with depth, light and shadow.
   World units are the game's pixels: x grows to the right, y grows UP (game y is flipped), the play area is the plane z = 0.
   Without a document (Node tests) textures are skipped and plain colours are used, so the scene can still be checked. */
(function (root) {
  'use strict';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function wrap(v, period) { return ((v % period) + period) % period; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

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

  function radialTexture(T, stops) {
    return makeTexture(T, 64, 64, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  }

  // A cube of six small pictures of a bright sky and a green ground: steel and helmets reflect it.
  function envCube(T) {
    if (typeof document === 'undefined') return null;
    var faces = [];
    function face(top, bottom) {
      var c = document.createElement('canvas');
      c.width = c.height = 64;
      var g = c.getContext('2d');
      var gr = g.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, top);
      gr.addColorStop(0.5, bottom);
      gr.addColorStop(0.52, '#5d7a45');
      gr.addColorStop(1, '#3b4a2b');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      // a bright sun patch so metal gets a highlight
      var sun = g.createRadialGradient(40, 18, 1, 40, 18, 16);
      sun.addColorStop(0, 'rgba(255,250,225,0.95)');
      sun.addColorStop(1, 'rgba(255,250,225,0)');
      g.fillStyle = sun;
      g.fillRect(0, 0, 64, 64);
      return c;
    }
    function flat(color) {
      var c = document.createElement('canvas');
      c.width = c.height = 64;
      var g = c.getContext('2d');
      g.fillStyle = color;
      g.fillRect(0, 0, 64, 64);
      return c;
    }
    // order of a cube: +x, -x, +y, -y, +z, -z
    faces = [face('#6fb2ea', '#d6ecf9'), face('#6fb2ea', '#d6ecf9'), flat('#9fd0f2'), flat('#46603a'), face('#6fb2ea', '#d6ecf9'), face('#6fb2ea', '#d6ecf9')];
    var cube = new T.CubeTexture(faces);
    cube.needsUpdate = true;
    return cube;
  }

  function addTo(group, mesh, x, y, z) {
    mesh.position.set(x || 0, y || 0, z || 0);
    group.add(mesh);
    return mesh;
  }

  function shadow(obj, cast, receive) {
    obj.traverse(function (o) {
      if (o.isMesh) { o.castShadow = !!cast; o.receiveShadow = !!receive; }
    });
    return obj;
  }

  function disposeTree(obj) {
    obj.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); });
  }

  // ---------------------------------------------------------------- look: sky, light and colours through the round

  // The day goes by as the score grows: noon, sunset, dusk. Each row is one moment.
  var MOMENTS = [
    { top: 0x1f6fd0, mid: 0x5fb4f0, bottom: 0xc4e6fa, fog: 0xb6dcf2, sun: 0xfff3d0, sunI: 1.9, hemiSky: 0xcfe8ff, hemiGround: 0x6a5a3a, hemiI: 0.6,
      cloud: 0xffffff, hillFar: 0x7f9fc8, hillNear: 0x5f9a50, glow: 0xfff3b0, window: 0x203040, windowI: 0 },
    { top: 0x2a3a8a, mid: 0xe8704a, bottom: 0xffc27a, fog: 0xe8a070, sun: 0xffa860, sunI: 1.4, hemiSky: 0xffc9a0, hemiGround: 0x55402e, hemiI: 0.55,
      cloud: 0xffc3a0, hillFar: 0xa57d8c, hillNear: 0x8c7a5a, glow: 0xffb070, window: 0xffa040, windowI: 0.5 },
    { top: 0x0a0c2e, mid: 0x4a2f72, bottom: 0xd4707a, fog: 0x5a3a70, sun: 0x8f9cff, sunI: 0.6, hemiSky: 0x7a7ac8, hemiGround: 0x1c1a2c, hemiI: 0.4,
      cloud: 0x9a7aa8, hillFar: 0x3d3c6c, hillNear: 0x2c3252, glow: 0xc8d0ff, window: 0xffb050, windowI: 1.0 }
  ];

  var SKY_VERTEX = 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  var SKY_FRAGMENT = 'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;' +
    'void main() { float h = clamp(vP.y * 2.4 + 0.3, 0.0, 1.0);' +
    ' vec3 c = mix(bottom, mid, smoothstep(0.0, 0.5, h)); c = mix(c, top, smoothstep(0.45, 1.0, h)); gl_FragColor = vec4(c, 1.0); }';

  // ---------------------------------------------------------------- the bird

  function featherShape(T) {
    var s = new T.Shape();
    s.moveTo(0, 3);
    s.quadraticCurveTo(-8, 8, -25, -1);
    s.lineTo(-21, -5);
    s.lineTo(-25, -8);
    s.lineTo(-18, -10);
    s.lineTo(-21, -14);
    s.lineTo(-8, -12);
    s.quadraticCurveTo(-2, -8, 0, 3);
    return s;
  }

  // The bird with the helmet, about 50 wide and 44 tall, looking to the right. Wings, tail and eyes are returned to be animated.
  function buildBird(T, env) {
    var group = new T.Group();
    var feather = new T.MeshStandardMaterial({ color: 0x3b4558, roughness: 0.65, metalness: 0.05, envMap: env, envMapIntensity: 0.35 });
    var featherLight = new T.MeshStandardMaterial({ color: 0x566178, roughness: 0.7, metalness: 0.05 });
    var belly = new T.MeshStandardMaterial({ color: 0xeaeef4, roughness: 0.8 });
    var white = new T.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.28, metalness: 0.08, envMap: env, envMapIntensity: 0.9 });
    var eyeWhite = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    var dark = new T.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.3 });
    var orange = new T.MeshStandardMaterial({ color: 0xf5a623, roughness: 0.45 });
    var lamp = new T.MeshStandardMaterial({ color: 0xfff1a0, emissive: 0xffd24a, emissiveIntensity: 1.2 });

    var body = new T.Mesh(new T.SphereGeometry(19, 28, 20), feather);
    body.scale.set(1.14, 1, 1);
    addTo(group, body, 0, -2, 0);
    var chest = new T.Mesh(new T.SphereGeometry(14, 22, 16), belly);
    chest.scale.set(1, 1.12, 0.9);
    addTo(group, chest, 5, -8, 7);
    // cheek feathers
    addTo(group, new T.Mesh(new T.SphereGeometry(7, 14, 10), featherLight), 6, 0, 14).scale.set(1.2, 0.9, 0.7);

    // eyes: near one is seen from the side; each is a group so it can blink
    var eyes = [];
    [1, -1].forEach(function (side) {
      var e = new T.Group();
      var white1 = new T.Mesh(new T.SphereGeometry(6, 16, 12), eyeWhite);
      white1.scale.set(1, 1.08, 0.6);
      e.add(white1);
      addTo(e, new T.Mesh(new T.SphereGeometry(3.2, 12, 10), dark), 2, 0, 3 * side);
      addTo(e, new T.Mesh(new T.SphereGeometry(1.1, 8, 6), eyeWhite), 3, 1.6, 4.6 * side);
      var brow = new T.Mesh(new T.BoxGeometry(11, 2.4, 2.4), dark); // grumpy brow, like the flat bird
      brow.rotation.z = -0.38;
      addTo(e, brow, 1.5, 7.2, 1.2 * side);
      e.position.set(10.5, 5, 14.2 * side);
      group.add(e);
      eyes.push(e);
    });

    // beak
    var upper = new T.Mesh(new T.ConeGeometry(5.5, 14, 16), orange);
    upper.rotation.z = -Math.PI / 2;
    upper.scale.set(1, 1, 0.85);
    addTo(group, upper, 24.5, 0.5, 0);
    var lower = new T.Mesh(new T.ConeGeometry(4, 9, 12), orange);
    lower.rotation.z = -Math.PI / 2;
    addTo(group, lower, 21.5, -3.2, 0);

    // helmet: a dome, a brim, a ridge, a lamp and a stripe
    addTo(group, new T.Mesh(new T.SphereGeometry(16.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), white), 0, 8.5, 0);
    addTo(group, new T.Mesh(new T.CylinderGeometry(20, 20, 2.4, 32), white), 0, 8.5, 0);
    addTo(group, new T.Mesh(new T.BoxGeometry(5, 2.6, 22), white), 0, 25, 0);
    addTo(group, new T.Mesh(new T.CylinderGeometry(3, 3.6, 3, 12), lamp), 14.5, 19, 0).rotation.z = -1.0;

    // legs tucked under the body
    [1, -1].forEach(function (side) {
      var leg = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 8, 6), orange);
      addTo(group, leg, 2, -21, 6 * side).rotation.z = 0.5;
      var toe = new T.Mesh(new T.BoxGeometry(6, 1.4, 1.8), orange);
      addTo(group, toe, 5, -24.5, 6 * side);
    });

    // tail: three feathers in a fan
    var tail = new T.Group();
    var tailShape = new T.Shape();
    tailShape.moveTo(0, 0);
    tailShape.quadraticCurveTo(-8, 4, -17, 3);
    tailShape.lineTo(-17, -3);
    tailShape.quadraticCurveTo(-8, -4, 0, 0);
    [-0.35, 0, 0.35].forEach(function (a) {
      var f = new T.Mesh(new T.ExtrudeGeometry(tailShape, { depth: 2.4, bevelEnabled: false }), feather);
      f.rotation.z = a;
      f.position.z = -1.2;
      tail.add(f);
    });
    tail.position.set(-20, -3, 0);
    group.add(tail);

    // wings: a feather shape on each side, hinged at the shoulder, swinging in the view plane
    var wings = [];
    var wingGeo = new T.ExtrudeGeometry(featherShape(T), { depth: 2.6, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 1 });
    [1, -1].forEach(function (side) {
      var pivot = new T.Group();
      var w = new T.Mesh(wingGeo, side === 1 ? feather : featherLight);
      w.position.z = -1.3;
      pivot.add(w);
      pivot.position.set(-4, 4, side * 18.5);
      group.add(pivot);
      wings.push({ pivot: pivot, side: side });
    });

    shadow(group, true, true);
    return { group: group, height: 44, width: 50, wings: wings, tail: tail, eyes: eyes, body: body };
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

  function buildStar(T, env, halo) {
    var g = new T.Group();
    var geo = new T.ExtrudeGeometry(starShape(T, 21, 9.5), { depth: 7, bevelEnabled: true, bevelSize: 2.2, bevelThickness: 2.2, bevelSegments: 3 });
    geo.center();
    var star = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xffc926, emissive: 0x7a5200, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.7, envMap: env }));
    star.castShadow = true;
    g.add(star);
    if (halo) {
      var h = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xffd860, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending }));
      h.scale.set(85, 85, 1);
      g.add(h);
      g.userData.halo = h;
    }
    g.userData.spin = star;
    return g;
  }

  function buildShieldItem(T, halo) {
    var g = new T.Group();
    var bubble = new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshPhongMaterial({
      color: 0x6ee0ff, emissive: 0x1a6a90, transparent: true, opacity: 0.4, depthWrite: false, shininess: 150
    }));
    g.add(bubble);
    var ring = new T.Mesh(new T.TorusGeometry(20, 1.3, 8, 32), new T.MeshStandardMaterial({ color: 0xdaf6ff, emissive: 0x3aa0c8, emissiveIntensity: 0.9 }));
    g.add(ring);
    var ring2 = new T.Mesh(new T.TorusGeometry(15, 0.9, 8, 28), new T.MeshStandardMaterial({ color: 0xbff0ff, emissive: 0x2a88b0, emissiveIntensity: 0.9 }));
    ring2.rotation.x = Math.PI / 2;
    g.add(ring2);
    var core = new T.Mesh(new T.OctahedronGeometry(8), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x4ab8e8, emissiveIntensity: 1, roughness: 0.2 }));
    g.add(core);
    if (halo) {
      var h = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0x7be6ff, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
      h.scale.set(95, 95, 1);
      g.add(h);
    }
    g.userData.core = core;
    g.userData.ring = ring;
    g.userData.ring2 = ring2;
    return g;
  }

  // A power-up orb: violet with an hourglass (slow motion) or gold with "x2" (double points).
  function buildPowerItem(T, halo, kind) {
    var g = new T.Group();
    var slow = kind === 'slow';
    var col = slow ? 0x8c78ff : 0xffbe28, em = slow ? 0x3a2a9a : 0x8a5a00;
    g.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshPhongMaterial({
      color: col, emissive: em, transparent: true, opacity: 0.45, depthWrite: false, shininess: 150
    })));
    var inner = new T.Group();
    var glyph = new T.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 0.8, roughness: 0.3 });
    if (slow) { // an hourglass: two cones tip to tip
      var a = new T.Mesh(new T.ConeGeometry(8, 12, 14), glyph);
      a.position.y = 6;
      a.rotation.z = Math.PI;
      var b = new T.Mesh(new T.ConeGeometry(8, 12, 14), glyph);
      b.position.y = -6;
      inner.add(a);
      inner.add(b);
    } else {
      var tex = makeTexture(T, 64, 64, function (c, w, h) {
        c.fillStyle = 'rgba(0,0,0,0)';
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#7a4a00';
        c.font = 'bold 44px Arial, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('x2', w / 2, h / 2 + 2);
      });
      var plane = new T.Mesh(new T.PlaneGeometry(28, 28), new T.MeshBasicMaterial({ map: tex, transparent: true, color: tex ? 0xffffff : 0x7a4a00 }));
      plane.position.z = 1;
      inner.add(plane);
      var coin = new T.Mesh(new T.CylinderGeometry(11, 11, 4, 20), glyph);
      coin.rotation.x = Math.PI / 2;
      coin.position.z = -1;
      inner.add(coin);
    }
    g.add(inner);
    g.add(new T.Mesh(new T.TorusGeometry(20, 1.3, 8, 32), new T.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 0.9 })));
    if (halo) {
      var h = new T.Sprite(new T.SpriteMaterial({ map: halo, color: col, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending }));
      h.scale.set(95, 95, 1);
      g.add(h);
    }
    g.userData.inner = inner;
    g.userData.slow = slow;
    return g;
  }

  // Lowers the quality when frames take too long, so weak devices stay playable.
  // feed(ms) is called with the time of each frame and returns the new level (0 best, 2 lowest) when it changes, else null.
  function createGovernor(opts) {
    opts = opts || {};
    var limit = opts.limitMs || 30, span = opts.frames || 90;
    var level = 0, sum = 0, n = 0;
    return {
      level: function () { return level; },
      feed: function (ms) {
        if (!(ms > 0) || ms > 250) return null; // a stalled tab says nothing about the speed
        sum += ms;
        n++;
        if (n < span) return null;
        var avg = sum / n;
        sum = 0;
        n = 0;
        if (avg > limit && level < 2) { level++; return level; }
        return null;
      }
    };
  }
  // ---------------------------------------------------------------- the world

  // T: the THREE namespace. cfg: game.js CONFIG. quality: { shadowSize } (0 turns the shadows off).
  function createWorld(T, cfg, quality) {
    quality = quality || {};
    var W = cfg.WIDTH, H = cfg.HEIGHT, G = cfg.GROUND_HEIGHT, WW = cfg.WALL_WIDTH;
    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(40, W / H, 10, 8000);
    var CAM = { x: 262, y: 348, z: 925 }, AIM = { x: 240, y: 320, z: 0 };
    var env = envCube(T);
    var glowTex = radialTexture(T, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']]);
    var smokeTex = radialTexture(T, [[0, 'rgba(255,255,255,0.85)'], [0.55, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    var moments = MOMENTS.map(function (m) {
      var o = {};
      for (var k in m) o[k] = typeof m[k] === 'number' && k !== 'sunI' && k !== 'hemiI' && k !== 'windowI' ? new T.Color(m[k]) : m[k];
      return o;
    });
    var tmpA = new T.Color(), tmpB = new T.Color();
    var groundTint = new T.Color(0x6f78b0);
    if (env) scene.environment = env;
    scene.fog = new T.Fog(0xcfe6f5, 1500, 5200);

    // ---- sky dome: a big ball around the camera with three colours from the horizon up
    var skyUniforms = { top: { value: new T.Color() }, mid: { value: new T.Color() }, bottom: { value: new T.Color() } };
    var sky = new T.Mesh(new T.SphereGeometry(4000, 24, 16), new T.ShaderMaterial({
      uniforms: skyUniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: T.BackSide, depthWrite: false, fog: false
    }));
    sky.renderOrder = -10;
    scene.add(sky);

    // ---- lights: hemisphere, the sun with shadows, a cool fill
    var hemi = new T.HemisphereLight(0xcfe8ff, 0x6a5a3a, 0.75);
    scene.add(hemi);
    var sun = new T.DirectionalLight(0xfff3d0, 1.9);
    sun.position.set(-260, 950, 700);
    sun.target.position.set(240, 150, 0);
    scene.add(sun);
    scene.add(sun.target);
    if (quality.shadowSize) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
      var sc = sun.shadow.camera;
      sc.left = -600; sc.right = 600; sc.top = 560; sc.bottom = -460; sc.near = 100; sc.far = 3200;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 1.2;
      sun.shadow.radius = 3;
      sc.updateProjectionMatrix();
    }
    var fill = new T.DirectionalLight(0x9fc4ff, 0.35);
    fill.position.set(600, 200, 800);
    scene.add(fill);
    var heroLight = new T.PointLight(0xffe9b0, 0.6, 220, 1.6);
    scene.add(heroLight);

    // ---- sun and stars
    var sunDisc = new T.Mesh(new T.SphereGeometry(58, 28, 18), new T.MeshBasicMaterial({ color: 0xfff3b0, fog: false, toneMapped: false }));
    scene.add(sunDisc);
    var sunGlow = null;
    if (glowTex) {
      sunGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xfff3b0, transparent: true, opacity: 0.32, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false }));
      sunGlow.scale.set(520, 520, 1);
      scene.add(sunGlow);
    }
    var starPts = [];
    var seed = 11;
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (var si = 0; si < 150; si++) starPts.push(-800 + rnd() * 1800, 220 + rnd() * 950, -1500 - rnd() * 400);
    var starGeo = new T.BufferGeometry();
    starGeo.setAttribute('position', new T.Float32BufferAttribute(starPts, 3));
    var starMat = new T.PointsMaterial({ color: 0xffffff, size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    var starField = new T.Points(starGeo, starMat);
    scene.add(starField);

    // ---- ground: a long block; grass and earth scroll with the distance run
    var groundTop = makeTexture(T, 128, 128, function (g, w, h) {
      g.fillStyle = '#6cc23a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#5eae30';
      g.fillRect(0, 0, w / 2, h);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      for (var i = 0; i < 40; i++) g.fillRect((i * 37) % w, (i * 53) % h, 2, 5);
    });
    var groundFront = makeTexture(T, 128, 128, function (g, w, h) {
      g.fillStyle = '#6b4a2b';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      [[18, 40, 9], [70, 28, 7], [100, 74, 10], [40, 98, 8], [12, 120, 6], [84, 114, 7]].forEach(function (d) {
        g.beginPath();
        g.arc(d[0], d[1], d[2], 0, 6.2832);
        g.fill();
      });
      g.fillStyle = '#6cc23a';
      g.fillRect(0, 0, w, 14);
      g.fillStyle = '#4a9a28';
      for (var x = 0; x < w; x += 8) g.fillRect(x, 10, 5, 8 + (x * 7) % 6);
    });
    var GW = 3200, GD = 900;
    [groundTop, groundFront].forEach(function (t) { if (t) t.wrapS = t.wrapT = T.RepeatWrapping; });
    if (groundTop) groundTop.repeat.set(GW / 128, GD / 128);
    if (groundFront) groundFront.repeat.set(GW / 128, 1);
    var earth = new T.MeshStandardMaterial({ color: groundFront ? 0xffffff : 0x6b4a2b, map: groundFront, roughness: 0.95 });
    var grass = new T.MeshStandardMaterial({ color: groundTop ? 0xffffff : 0x5eae30, map: groundTop, roughness: 0.9 });
    var ground = new T.Mesh(new T.BoxGeometry(GW, 320, GD), [earth, earth, grass, earth, earth, earth]);
    ground.position.set(240, G - 160, -330);
    ground.receiveShadow = true;
    scene.add(ground);

    // ---- things that scroll: placeAt(dist) gives the x of each; the farther away, the slower
    var parallax = [];
    var animators = []; // functions(now, phase) for smoke, glow, blinking lights
    function addParallax(obj, placeAt) {
      scene.add(obj);
      parallax.push({ obj: obj, placeAt: placeAt });
    }

    // far and near hills, in the colours of the hour
    var hillMats = [phongLike(T, 0x86a3c4), phongLike(T, 0x6f9a6a)];
    [{ z: -900, k: 0.05, n: 5, mat: 0, base: 170, spread: 110 }, { z: -560, k: 0.1, n: 6, mat: 1, base: 110, spread: 80 }].forEach(function (h, hi) {
      var group = new T.Group();
      for (var j = 0; j < h.n * 2; j++) {
        var r = h.base + (((j % h.n) * 53 + hi * 37) % h.spread);
        var hill = new T.Mesh(new T.SphereGeometry(1, 24, 14), hillMats[h.mat]);
        hill.scale.set(r * 2.1, r * 0.8, 150);
        hill.position.set(j * (1500 / h.n), G - r * 0.1, 0);
        group.add(hill);
      }
      group.position.z = h.z;
      addParallax(group, function (dist) { return -400 - wrap(dist * h.k, 1500); });
    });

    // clouds
    var cloudMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x444c55, emissiveIntensity: 0.6 });
    [[90, 480, -480, 1.2], [330, 575, -620, 1.5], [620, 440, -420, 0.95], [820, 540, -700, 1.3]].forEach(function (c) {
      var cl = new T.Group();
      [[0, 0, 26], [30, 6, 21], [-28, 4, 19], [10, 15, 21], [-8, 6, 22]].forEach(function (p) {
        var s = new T.Mesh(new T.SphereGeometry(p[2], 16, 12), cloudMat);
        s.scale.set(1, 0.72, 0.8);
        s.position.set(p[0], p[1], 0);
        cl.add(s);
      });
      cl.scale.setScalar(c[3]);
      cl.position.y = c[1];
      cl.position.z = c[2];
      addParallax(cl, function (dist) { return wrap(c[0] - dist * 0.25, 1100) - 300; });
    });

    // factory skyline: two kinds of unit repeat, so the scroll has no seam
    var hallMat = new T.MeshStandardMaterial({ color: 0x6f7882, roughness: 0.6, metalness: 0.3, envMap: env, envMapIntensity: 0.4 });
    var hallMat2 = new T.MeshStandardMaterial({ color: 0x8e979f, roughness: 0.6, metalness: 0.3, envMap: env, envMapIntensity: 0.4 });
    var roofMat = new T.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.7, metalness: 0.3 });
    var ribMat = new T.MeshStandardMaterial({ color: 0x5a636d, roughness: 0.7, metalness: 0.3 });
    var chimneyMat = new T.MeshStandardMaterial({ color: 0x5c646e, roughness: 0.55, metalness: 0.5, envMap: env, envMapIntensity: 0.5 });
    var stripeMat = new T.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.6 });
    var windowMat = new T.MeshStandardMaterial({ color: 0x2f4d6b, emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.2, metalness: 0.4 });
    var furnaceMat = new T.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff5a00, emissiveIntensity: 1.4 });
    var signTex = makeTexture(T, 256, 64, function (g, w, h) {
      g.fillStyle = '#d8dce0';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c23b2a';
      g.fillRect(0, h - 8, w, 8);
      g.fillStyle = '#232a37';
      g.font = 'bold 36px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('ACCIAIERIA', w / 2, h / 2 - 3);
    });
    var smokeSources = [];

    function chimney(u, x, z, height, r) {
      addTo(u, new T.Mesh(new T.CylinderGeometry(r * 0.78, r, height, 18), chimneyMat), x, G + height / 2, z);
      addTo(u, new T.Mesh(new T.CylinderGeometry(r * 0.9, r * 0.9, 9, 18), stripeMat), x, G + height - 12, z);
      addTo(u, new T.Mesh(new T.CylinderGeometry(r * 0.86, r * 0.86, 9, 18), stripeMat), x, G + height - 52, z);
      smokeSources.push({ group: u, x: x, y: G + height, z: z, size: r });
    }

    function buildUnit(variant) {
      var u = new T.Group();
      addTo(u, new T.Mesh(new T.BoxGeometry(300, 120, 140), variant ? hallMat2 : hallMat), 150, G + 60, 0);
      addTo(u, new T.Mesh(new T.BoxGeometry(312, 9, 152), roofMat), 150, G + 124, 0);
      for (var rb = 0; rb < 12; rb++) addTo(u, new T.Mesh(new T.BoxGeometry(5, 118, 3), ribMat), 20 + rb * 24.5, G + 60, 71.5);
      for (var w = 0; w < 6; w++) addTo(u, new T.Mesh(new T.BoxGeometry(24, 15, 2), windowMat), 38 + w * 45, G + 86, 73);
      // sawtooth roof
      for (var s = 0; s < 4; s++) {
        var saw = new T.Mesh(new T.BoxGeometry(66, 22, 4), roofMat);
        saw.rotation.z = -0.35;
        addTo(u, saw, 45 + s * 70, G + 138, 30);
      }
      if (variant) {
        chimney(u, 60, -20, 235, 15);
        chimney(u, 112, -32, 175, 11);
        addTo(u, new T.Mesh(new T.PlaneGeometry(132, 33), new T.MeshBasicMaterial({ color: signTex ? 0xffffff : 0xd8dce0, map: signTex })), 205, G + 102, 74);
      } else {
        chimney(u, 232, -22, 285, 17);
        // a round tank
        addTo(u, new T.Mesh(new T.CylinderGeometry(34, 34, 90, 24), hallMat2), 36, G + 45, 34);
        addTo(u, new T.Mesh(new T.SphereGeometry(34, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), roofMat), 36, G + 90, 34);
      }
      // the second hall with a glowing furnace door
      addTo(u, new T.Mesh(new T.BoxGeometry(260, 72, 112), variant ? hallMat : hallMat2), 470, G + 36, 10);
      addTo(u, new T.Mesh(new T.BoxGeometry(48, 40, 2), furnaceMat), 470 + (variant ? 0 : 40), G + 26, 67);
      // a pipe bridge between the halls
      var bridge = new T.Mesh(new T.CylinderGeometry(5, 5, 200, 12), chimneyMat);
      bridge.rotation.z = Math.PI / 2;
      addTo(u, bridge, 300, G + 98, 30);
      return u;
    }
    for (var uSlot = 0; uSlot < 5; uSlot++) {
      var unit = buildUnit(uSlot % 2);
      unit.position.z = -300;
      addParallax(unit, (function (slot) { return function (dist) { return -300 + slot * 700 - wrap(dist * 0.15, 1400); }; })(uSlot));
    }
    // smoke: a handful of soft puffs per chimney, rising, growing and fading
    var puffs = [];
    if (smokeTex) {
      smokeSources.forEach(function (src, si2) {
        for (var k = 0; k < 7; k++) {
          var sp = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: 0xdddddd, transparent: true, opacity: 0, depthWrite: false }));
          src.group.add(sp);
          puffs.push({ sprite: sp, src: src, phase: k / 7 + si2 * 0.13 });
        }
      });
    }
    animators.push(function (now, ph) {
      for (var i = 0; i < puffs.length; i++) {
        var p = puffs[i];
        var t = wrap(now / 5200 + p.phase, 1);
        p.sprite.position.set(p.src.x + t * 70 + Math.sin(t * 9 + i) * 4, p.src.y + t * 230, p.src.z + 6);
        var sz = (p.src.size * 2.2) + t * 90;
        p.sprite.scale.set(sz, sz, 1);
        p.sprite.material.opacity = Math.min(t * 8, 1) * (1 - t) * 0.5;
        p.sprite.material.color.copy(tmpA.set(0xe6e6e6).lerp(tmpB.set(0x8a8090), ph.p));
      }
      furnaceMat.emissiveIntensity = 1.2 + Math.sin(now / 130) * 0.25 + Math.sin(now / 53) * 0.12;
    });

    // bushes along the ground (locked to the ground, so they move with the walls)
    var bushMat = new T.MeshStandardMaterial({ color: 0x3a8a22, roughness: 0.95 });
    var bushMat2 = new T.MeshStandardMaterial({ color: 0x4a9e2c, roughness: 0.95 });
    for (var b = 0; b < 14; b++) {
      var bush = new T.Group();
      var br = 14 + (b * 7) % 14;
      [[0, 0, br], [br * 0.9, -br * 0.15, br * 0.75], [-br * 0.85, -br * 0.2, br * 0.7]].forEach(function (pp, pi) {
        addTo(bush, new T.Mesh(new T.SphereGeometry(pp[2], 14, 10), pi % 2 ? bushMat2 : bushMat), pp[0], pp[1] + br * 0.7, 0);
      });
      shadow(bush, true, true);
      bush.position.set(0, G, -75 - (b % 3) * 18);
      addParallax(bush, (function (bi) { return function (dist) { return wrap(bi * 83 - dist, 1160) - 140; }; })(b));
    }

    // a fence in front of the play area: fast, close things make the depth felt
    var woodMat = new T.MeshStandardMaterial({ color: 0x8a6a40, roughness: 0.9 });
    for (var f = 0; f < 10; f++) {
      var fence = new T.Group();
      addTo(fence, new T.Mesh(new T.BoxGeometry(7, 46, 7), woodMat), 0, G + 23, 0);
      addTo(fence, new T.Mesh(new T.BoxGeometry(120, 6, 3), woodMat), 60, G + 34, 0);
      addTo(fence, new T.Mesh(new T.BoxGeometry(120, 6, 3), woodMat), 60, G + 18, 0);
      shadow(fence, true, true);
      fence.position.z = 175;
      addParallax(fence, (function (fi) { return function (dist) { return wrap(fi * 120 - dist * 1.25, 1200) - 220; }; })(f));
    }

    // speed streaks, brighter as the walls go faster
    var streaks = [];
    var streakGeo = new T.PlaneGeometry(90, 1.6);
    for (var sk = 0; sk < 8; sk++) {
      var streak = new T.Mesh(streakGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      streak.position.set(0, 160 + (sk * 71) % 420, 120 + (sk % 3) * 30);
      scene.add(streak);
      streaks.push({ mesh: streak, k: 2.4 + (sk % 4) * 0.5, base: sk * 131 });
    }

    // ---- extras: sun rays and flare, flowers, a flock of birds, fireflies, a shooting star, the bird's trail
    var curDist = 0;
    var raysTex = makeTexture(T, 256, 256, function (g, w, h) {
      g.translate(w / 2, h / 2);
      for (var i = 0; i < 18; i++) {
        g.rotate(Math.PI * 2 / 18);
        var gr = g.createLinearGradient(0, 0, w / 2, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0.55)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(w / 2, -4 - (i % 3) * 3);
        g.lineTo(w / 2, 4 + (i % 3) * 3);
        g.closePath();
        g.fill();
      }
    });
    var sunRays = new T.Sprite(new T.SpriteMaterial({ map: raysTex, color: 0xfff3b0, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false }));
    sunRays.scale.set(1400, 1400, 1);
    scene.add(sunRays);
    animators.push(function (now, ph) {
      sunRays.position.copy(sunDisc.position);
      sunRays.position.z -= 5;
      sunRays.material.rotation = now / 12000;
      sunRays.material.opacity = 0.2 * (1 - ph.p * 0.5);
      sunRays.material.color.copy(sunDisc.material.color);
    });
    // lens flare: soft discs along the line from the sun through the middle of the picture
    var FLARE_SPEC = [{ t: 0.6, s: 70, c: 0xffd9a0, o: 0.5 }, { t: 0.25, s: 150, c: 0xa0d0ff, o: 0.25 }, { t: -0.3, s: 55, c: 0xffa0c8, o: 0.35 }, { t: -0.7, s: 110, c: 0xfff0b0, o: 0.22 }];
    var flares = FLARE_SPEC.map(function (f) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: f.c, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false }));
      s.scale.set(f.s, f.s, 1);
      s.renderOrder = 20;
      s.visible = false;
      scene.add(s);
      return { sprite: s, spec: f };
    });

    // flowers in front of the pipes, locked to the ground
    var stemMat = new T.MeshStandardMaterial({ color: 0x3f8f2a, roughness: 0.9 });
    var bloomMats = [0xff7aa8, 0xffd84a, 0xffffff, 0xc79bff, 0xff9a4a].map(function (c) { return new T.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: c, emissiveIntensity: 0.12 }); });
    for (var fl = 0; fl < 26; fl++) {
      var flower = new T.Group();
      addTo(flower, new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 10, 5), stemMat), 0, 5, 0);
      addTo(flower, new T.Mesh(new T.SphereGeometry(3.4, 8, 6), bloomMats[fl % 5]), 0, 11, 0);
      flower.position.set(0, G, 52 + (fl % 4) * 18);
      addParallax(flower, (function (fi) { return function (dist) { return wrap(fi * 47 - dist, 1250) - 120; }; })(fl));
    }

    // a flock of small birds far away, by day
    var flock = new T.Group();
    var flockBirds = [];
    var flockMat = new T.MeshBasicMaterial({ color: 0x2a3140 });
    for (var fb = 0; fb < 7; fb++) {
      var fbird = new T.Group();
      var lp = new T.Group(), rp = new T.Group();
      addTo(lp, new T.Mesh(new T.BoxGeometry(12, 1.8, 2), flockMat), -6, 0, 0);
      addTo(rp, new T.Mesh(new T.BoxGeometry(12, 1.8, 2), flockMat), 6, 0, 0);
      fbird.add(lp);
      fbird.add(rp);
      var rank = Math.ceil(fb / 2);
      fbird.position.set((fb % 2 ? 1 : -1) * rank * 26, -rank * 9, 0);
      flock.add(fbird);
      flockBirds.push({ l: lp, r: rp });
    }
    flock.position.z = -760;
    scene.add(flock);
    animators.push(function (now, ph) {
      flock.visible = ph.p < 0.7;
      flock.position.x = wrap(900 - now * 0.03 - curDist * 0.04, 1500) - 350;
      flock.position.y = 470 + Math.sin(now / 3200) * 22;
      flockBirds.forEach(function (b, i) {
        var a = 0.25 + Math.sin(now / 140 + i * 0.8) * 0.55;
        b.l.rotation.z = -a;
        b.r.rotation.z = a;
      });
    });

    // fireflies over the grass, as the evening comes
    var FF = 44;
    var ffBase = [];
    var ffPos = new Float32Array(FF * 3);
    for (var ff = 0; ff < FF; ff++) ffBase.push({ x: rnd() * 560, y: G + 12 + rnd() * 150, z: -90 + rnd() * 170 });
    var ffGeo = new T.BufferGeometry();
    ffGeo.setAttribute('position', new T.BufferAttribute(ffPos, 3));
    var ffMat = new T.PointsMaterial({ color: 0xd8ff7a, size: 16, map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    var fireflies = new T.Points(ffGeo, ffMat);
    fireflies.frustumCulled = false;
    fireflies.visible = false;
    scene.add(fireflies);
    animators.push(function (now, ph) {
      for (var i = 0; i < FF; i++) {
        var b = ffBase[i];
        ffPos[i * 3] = wrap(b.x - curDist * 0.6 + Math.sin(now / 1100 + i) * 14, 560) - 40;
        ffPos[i * 3 + 1] = b.y + Math.sin(now / 700 + i * 1.7) * 9;
        ffPos[i * 3 + 2] = b.z + Math.cos(now / 1300 + i) * 10;
      }
      ffGeo.attributes.position.needsUpdate = true;
      ffMat.opacity = clamp((ph.p - 0.45) * 2.2, 0, 1) * (0.75 + 0.25 * Math.sin(now / 260));
      fireflies.visible = ffMat.opacity > 0.01;
    });

    // a shooting star now and then, at dusk
    var shoot = new T.Mesh(new T.PlaneGeometry(160, 2.2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false }));
    shoot.rotation.z = 0.44;
    shoot.visible = false;
    scene.add(shoot);
    animators.push(function (now, ph) {
      var cyc = wrap(now / 1000, 7);
      var show = ph.p > 0.75 && cyc < 0.9;
      shoot.visible = show;
      if (show) {
        var t = cyc / 0.9;
        shoot.position.set(800 - t * 900, 900 - t * 420, -1400);
        shoot.material.opacity = Math.sin(t * Math.PI) * 0.9;
      }
    });

    // the trail of the bird: soft lights that stay behind as it flies
    var trail = [];
    for (var tr = 0; tr < 28; tr++) {
      var tsp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffe9a8, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
      tsp.visible = false;
      scene.add(tsp);
      trail.push({ sprite: tsp, life: 0, max: 0.65, vx: 0 });
    }
    var trailT = 0, trailIdx = 0;
    var trailDay = new T.Color(0xffe9a8), trailDusk = new T.Color(0xb9a8ff);
    var parts = { trail: trail, fireflies: fireflies, flock: flock, flares: flares, shooting: shoot, rays: sunRays };

    // ---- sparks: from hot pipes, a burst for a star, a shield or a power-up, and when the bird is hit
    var SPARKS = 180;
    var spPos = new Float32Array(SPARKS * 3), spCol = new Float32Array(SPARKS * 3);
    var sparkList = [];
    for (var spi = 0; spi < SPARKS; spi++) sparkList.push({ life: 0, max: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, c: [1, 1, 1], grav: 0 });
    var spGeo = new T.BufferGeometry();
    spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
    spGeo.setAttribute('color', new T.BufferAttribute(spCol, 3));
    var sparkPoints = new T.Points(spGeo, new T.PointsMaterial({ size: 9, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    sparkPoints.frustumCulled = false;
    scene.add(sparkPoints);
    var sparkIdx = 0;
    var SPARK_HOT = [1, 0.6, 0.16], SPARK_GOLD = [1, 0.84, 0.3], SPARK_CYAN = [0.45, 0.9, 1], SPARK_VIOLET = [0.66, 0.55, 1], SPARK_WHITE = [1, 0.95, 0.9];
    function emitSpark(x, y, z, vx, vy, vz, life, color, grav) {
      var s = sparkList[sparkIdx++ % SPARKS];
      s.x = x; s.y = y; s.z = z; s.vx = vx; s.vy = vy; s.vz = vz;
      s.life = s.max = life; s.c = color; s.grav = grav;
    }
    function sparkBurst(x, y, n, speed, color, grav, life) {
      for (var k = 0; k < n; k++) {
        var a = rnd() * 6.2832, e = (rnd() - 0.5) * 2.4, v = speed * (0.4 + rnd() * 0.6);
        emitSpark(x, y, 4, Math.cos(a) * Math.cos(e) * v, Math.sin(a) * Math.cos(e) * v, Math.sin(e) * v, life * (0.6 + rnd() * 0.5), color, grav);
      }
    }
    function updateSparks(dt, scroll) {
      for (var k = 0; k < SPARKS; k++) {
        var s = sparkList[k];
        if (s.life > 0) {
          s.life -= dt;
          s.vy -= s.grav * dt;
          s.vx *= Math.exp(-dt * 0.8);
          s.x += (s.vx - scroll) * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
          var f = Math.max(0, s.life / s.max);
          spPos[k * 3] = s.x; spPos[k * 3 + 1] = s.y; spPos[k * 3 + 2] = s.z;
          spCol[k * 3] = s.c[0] * f; spCol[k * 3 + 1] = s.c[1] * f; spCol[k * 3 + 2] = s.c[2] * f;
        } else {
          spPos[k * 3 + 1] = -999;
          spCol[k * 3] = spCol[k * 3 + 1] = spCol[k * 3 + 2] = 0;
        }
      }
      spGeo.attributes.position.needsUpdate = true;
      spGeo.attributes.color.needsUpdate = true;
    }

    // ---- feathers that fly off when the bird is hit, and flutter down
    var leaf = new T.Shape();
    leaf.moveTo(0, -6);
    leaf.quadraticCurveTo(3.6, 0, 0, 7);
    leaf.quadraticCurveTo(-3.6, 0, 0, -6);
    var leafGeo = new T.ShapeGeometry(leaf);
    var feathers = [];
    for (var fe = 0; fe < 28; fe++) {
      var fm = new T.Mesh(leafGeo, new T.MeshStandardMaterial({ color: fe % 4 === 0 ? 0xeaeef4 : 0x3b4558, roughness: 0.7, side: T.DoubleSide, transparent: true, opacity: 0 }));
      fm.visible = false;
      scene.add(fm);
      feathers.push({ mesh: fm, life: 0, vx: 0, vy: 0, vz: 0, spin: 0, wob: 0 });
    }
    var featherIdx = 0;
    function featherBurst(x, y, n) {
      for (var k = 0; k < n; k++) {
        var f = feathers[featherIdx++ % feathers.length];
        var a = rnd() * 6.2832, v = 90 + rnd() * 170;
        f.life = 1.4 + rnd() * 0.8;
        f.vx = Math.cos(a) * v; f.vy = Math.sin(a) * v + 60; f.vz = (rnd() - 0.5) * 120;
        f.spin = (rnd() - 0.5) * 14; f.wob = rnd() * 6;
        f.mesh.position.set(x, y, 0);
        f.mesh.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
        f.mesh.scale.setScalar(0.8 + rnd() * 0.6);
        f.mesh.visible = true;
      }
    }
    function updateFeathers(dt, scroll, now) {
      feathers.forEach(function (f) {
        if (f.life <= 0) { f.mesh.visible = false; return; }
        f.life -= dt;
        f.vy = Math.max(f.vy - 300 * dt, -60); // they float: a slow fall once the push is spent
        f.vx *= Math.exp(-dt * 2.2);
        f.vz *= Math.exp(-dt * 2.2);
        f.mesh.position.x += (f.vx - scroll + Math.sin(now / 180 + f.wob) * 30) * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.mesh.rotation.x += f.spin * dt;
        f.mesh.rotation.z += f.spin * 0.6 * dt;
        f.mesh.material.opacity = clamp(f.life / 0.5, 0, 1);
        if (f.life <= 0) f.mesh.visible = false;
      });
    }

    // ---- a conveyor of glowing steel bars in front of the halls
    var ingotMat = new T.MeshStandardMaterial({ color: 0xd8400c, emissive: 0xff3a00, emissiveIntensity: 1.0, roughness: 0.4 });
    var beltMat = new T.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.8, metalness: 0.4 });
    var legMat = new T.MeshStandardMaterial({ color: 0x4a515a, roughness: 0.6, metalness: 0.6 });
    var belts = [];
    for (var bc = 0; bc < 3; bc++) {
      var belt = new T.Group();
      addTo(belt, new T.Mesh(new T.BoxGeometry(420, 7, 34), beltMat), 0, G + 34, 0);
      for (var bl = -200; bl <= 200; bl += 80) addTo(belt, new T.Mesh(new T.BoxGeometry(6, 34, 6), legMat), bl, G + 17, 12);
      var bars = [];
      for (var ig = 0; ig < 5; ig++) {
        var bar = new T.Mesh(new T.BoxGeometry(34, 9, 20), ingotMat);
        bar.position.set(-200 + ig * 84, G + 42, 0);
        belt.add(bar);
        bars.push({ mesh: bar, base: ig * 84 });
      }
      shadow(belt, true, true);
      belt.position.z = -190;
      addParallax(belt, (function (bi) { return function (dist) { return wrap(bi * 760 - dist * 0.5, 2280) - 520; }; })(bc));
      belts.push({ group: belt, bars: bars });
    }
    animators.push(function (now) {
      belts.forEach(function (b) {
        b.bars.forEach(function (br) {
          var x = wrap(br.base + now * 0.05, 420) - 210; // they ride along the belt
          br.mesh.position.x = x;
          br.mesh.scale.x = smooth((210 - Math.abs(x)) / 24); // and grow in and out at the ends
        });
      });
      ingotMat.emissiveIntensity = 1.0 + Math.sin(now / 300) * 0.15;
    });

    // ---- a gantry crane far away, its trolley carrying a ladle of molten steel back and forth
    var gantryMat = new T.MeshStandardMaterial({ color: 0xd9a21a, roughness: 0.55, metalness: 0.4 });
    var moltenMat = new T.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff6a00, emissiveIntensity: 2.2 });
    var gantries = [];
    for (var gc = 0; gc < 2; gc++) {
      var gan = new T.Group();
      [-180, 180].forEach(function (x) { addTo(gan, new T.Mesh(new T.BoxGeometry(14, 290, 14), gantryMat), x, G + 145, 0); });
      addTo(gan, new T.Mesh(new T.BoxGeometry(400, 20, 22), gantryMat), 0, G + 296, 0);
      var trolley = new T.Group();
      addTo(trolley, new T.Mesh(new T.BoxGeometry(44, 18, 34), legMat), 0, G + 278, 0);
      addTo(trolley, new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 90, 6), legMat), 0, G + 225, 0);
      addTo(trolley, new T.Mesh(new T.CylinderGeometry(22, 15, 32, 16), legMat), 0, G + 166, 0);
      addTo(trolley, new T.Mesh(new T.CylinderGeometry(20, 20, 3, 16), moltenMat), 0, G + 182, 0);
      gan.add(trolley);
      gan.position.z = -560;
      addParallax(gan, (function (gi) { return function (dist) { return wrap(gi * 900 + 300 - dist * 0.09, 1800) - 500; }; })(gc));
      gantries.push({ group: gan, trolley: trolley, phase: gc * 2.1 });
    }
    animators.push(function (now) {
      gantries.forEach(function (g) { g.trolley.position.x = Math.sin(now / 4200 + g.phase) * 140; });
      moltenMat.emissiveIntensity = 2.1 + Math.sin(now / 170) * 0.3;
    });
    parts.sparks = { points: sparkPoints, list: sparkList };
    parts.feathers = feathers;
    parts.belts = belts;
    parts.gantries = gantries;
    // ---- the bird and its light
    var hero = buildBird(T, env);
    scene.add(hero.group);
    var heroGlow = null;
    if (glowTex) {
      heroGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffeeaa, transparent: true, opacity: 0.1, depthWrite: false, blending: T.AdditiveBlending }));
      heroGlow.scale.set(105, 105, 1);
      scene.add(heroGlow);
    }
    var aura = new T.Mesh(new T.SphereGeometry(1, 28, 18), new T.MeshPhongMaterial({
      color: 0x6ee0ff, emissive: 0x1a6a90, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending
    }));
    aura.visible = false;
    scene.add(aura);

    // ---- walls: pipes with bands, hot pipes that glow, cranes with warning lights
    var steel = new T.MeshStandardMaterial({ color: 0x9aa3ae, roughness: 0.32, metalness: 0.85, envMap: env, envMapIntensity: 1.0 });
    var steelDark = new T.MeshStandardMaterial({ color: 0x59616b, roughness: 0.4, metalness: 0.8, envMap: env, envMapIntensity: 0.8 });
    var hotBody = new T.MeshStandardMaterial({ color: 0xe0661c, emissive: 0x8a2c00, emissiveIntensity: 0.7, roughness: 0.45, metalness: 0.4, envMap: env, envMapIntensity: 0.5 });
    var hotSeam = new T.MeshStandardMaterial({ color: 0xffb04a, emissive: 0xff7a1a, emissiveIntensity: 1.2, roughness: 0.3 });
    var craneMat = new T.MeshStandardMaterial({ color: 0x3d434c, roughness: 0.5, metalness: 0.7, envMap: env, envMapIntensity: 0.6 });
    var yellow = new T.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.45, metalness: 0.2 });
    var black = new T.MeshStandardMaterial({ color: 0x14161a, roughness: 0.6 });
    var warnLights = [];
    animators.push(function (now) {
      hotBody.emissiveIntensity = 0.65 + Math.sin(now / 420) * 0.2;
      hotSeam.emissiveIntensity = 1.1 + Math.sin(now / 210) * 0.35;
      warnLights.forEach(function (wl, i) { wl.material.emissiveIntensity = Math.sin(now / 260 + i) > 0.2 ? 1.6 : 0.1; });
    });
    var walls = new Map();
    var pickupsRoot = new T.Group();
    scene.add(pickupsRoot);

    // A pipe from y0 to y1 (world y); the collar is at the end next to the gap.
    function pipe(group, look, y0, y1, atTop) {
      var len = y1 - y0;
      if (len <= 0) return;
      var hot = look === 'hot';
      addTo(group, new T.Mesh(new T.CylinderGeometry(WW / 2, WW / 2, len, 28), hot ? hotBody : steel), 0, (y0 + y1) / 2, 0);
      var collarY = atTop ? y0 + 13 : y1 - 13;
      addTo(group, new T.Mesh(new T.CylinderGeometry(WW / 2 + 5, WW / 2 + 5, 26, 28), steelDark), 0, collarY, 0);
      addTo(group, new T.Mesh(new T.TorusGeometry(WW / 2 + 5, 1.6, 8, 28), steel), 0, atTop ? y0 + 26 : y1 - 26, 0).rotation.x = Math.PI / 2;
      // bands along the pipe, away from the collar
      var step = 95, from = atTop ? y0 + 70 : y1 - 70, dir = atTop ? 1 : -1;
      for (var y = from, n = 0; n < 9 && (dir > 0 ? y < y1 - 20 : y > y0 + 20); y += dir * step, n++) {
        addTo(group, new T.Mesh(new T.CylinderGeometry(WW / 2 + 2.2, WW / 2 + 2.2, 9, 28), hot ? steelDark : steelDark), 0, y, 0);
      }
      if (hot) {
        // a glowing seam down the side that faces the camera
        addTo(group, new T.Mesh(new T.BoxGeometry(3.2, len, 3), hotSeam), 11, (y0 + y1) / 2, WW / 2 - 1.5);
        addTo(group, new T.Mesh(new T.BoxGeometry(3.2, len, 3), hotSeam), -15, (y0 + y1) / 2, WW / 2 - 4);
      } else {
        // a bright strip of highlight
        addTo(group, new T.Mesh(new T.BoxGeometry(2, len, 2), steelDark), -9, (y0 + y1) / 2, WW / 2 - 0.3);
      }
    }

    function crane(group, y0, y1, atTop) {
      var len = y1 - y0;
      if (len <= 0) return;
      [-1, 1].forEach(function (s) { addTo(group, new T.Mesh(new T.BoxGeometry(12, len, 14), craneMat), s * (WW / 2 - 4), (y0 + y1) / 2, 0); });
      // cross braces
      var segs = Math.max(1, Math.min(6, Math.floor(len / 90)));
      var segH = len / segs;
      for (var i = 0; i < segs; i++) {
        var brace = new T.Mesh(new T.BoxGeometry(4, Math.sqrt(segH * segH + (WW - 8) * (WW - 8)), 5), craneMat);
        brace.rotation.z = Math.atan2(WW - 8, segH) * (i % 2 ? 1 : -1);
        addTo(group, brace, 0, y0 + segH * (i + 0.5), 0);
      }
      var by = atTop ? y0 + 15 : y1 - 15;
      addTo(group, new T.Mesh(new T.BoxGeometry(WW + 28, 30, 36), craneMat), 0, by, 0);
      var bw = (WW + 28) / 6;
      for (var j = 0; j < 6; j++) {
        addTo(group, new T.Mesh(new T.BoxGeometry(bw, 30.4, 36.6), j % 2 ? black : yellow), -((WW + 28) / 2) + bw / 2 + j * bw, by, 0);
      }
      var lampM = new T.Mesh(new T.SphereGeometry(4, 10, 8), new T.MeshStandardMaterial({ color: 0xff3b2e, emissive: 0xff2010, emissiveIntensity: 1 }));
      addTo(group, lampM, 0, by, 19);
      warnLights.push(lampM);
    }

    function buildWall(wall) {
      var g = new T.Group();
      var look = wall.look || 'steel';
      var gapTop = H - wall.gapY;
      var gapBottom = H - (wall.gapY + wall.gapSize);
      if (look === 'crane') {
        crane(g, gapTop, H + 500, true);
        crane(g, G - 100, gapBottom, false);
      } else {
        pipe(g, look, gapTop, H + 500, true);
        pipe(g, look, G - 100, gapBottom, false);
      }
      shadow(g, true, true);
      var pickups = {};
      if (wall.star) { pickups.star = buildStar(T, env, glowTex); pickupsRoot.add(pickups.star); }
      if (wall.shield) { pickups.shield = buildShieldItem(T, glowTex); pickupsRoot.add(pickups.shield); }
      if (wall.power) { pickups.power = buildPowerItem(T, glowTex, wall.power.kind); pickupsRoot.add(pickups.power); }
      var steam = [];
      if (look === 'hot') { // steam rises from the collar of the lower pipe
        for (var sk = 0; sk < 3; sk++) {
          var sp = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
          sp.position.set(0, gapBottom + 10, 8);
          g.add(sp);
          steam.push({ sprite: sp, phase: sk / 3 });
        }
      }
      scene.add(g);
      return { group: g, pickups: pickups, builtGap: wall.gapY, steam: steam, steamY: gapBottom, topY: gapTop, look: look, sparkT: 0 };
    }

    function removeWall(entry) {
      scene.remove(entry.group);
      disposeTree(entry.group);
      ['star', 'shield', 'power'].forEach(function (k) {
        if (entry.pickups[k]) { pickupsRoot.remove(entry.pickups[k]); disposeTree(entry.pickups[k]); }
      });
    }

    var world = { scene: scene, camera: camera, hero: hero, walls: walls, parts: parts, transform: [1, 0, 0, 1, 0, 0], phase: 0 };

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

    // The light, sky and colours for a moment of the day, p from 0 (noon) to 1 (dusk).
    function applyMoment(p) {
      var idx = p < 0.5 ? 0 : 1;
      var t = smooth((p - idx * 0.5) / 0.5);
      var a = moments[idx], b = moments[idx + 1];
      function mix(target, key) { target.copy(a[key]).lerp(b[key], t); }
      mix(skyUniforms.top.value, 'top');
      mix(skyUniforms.mid.value, 'mid');
      mix(skyUniforms.bottom.value, 'bottom');
      mix(scene.fog.color, 'fog');
      mix(sun.color, 'sun');
      sun.intensity = a.sunI + (b.sunI - a.sunI) * t;
      mix(hemi.color, 'hemiSky');
      mix(hemi.groundColor, 'hemiGround');
      hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * t;
      mix(cloudMat.color, 'cloud');
      mix(hillMats[0].color, 'hillFar');
      mix(hillMats[1].color, 'hillNear');
      mix(sunDisc.material.color, 'glow');
      if (sunGlow) mix(sunGlow.material.color, 'glow');
      // the grass and the earth take the colour of the evening
      grass.color.setHex(0xffffff).lerp(groundTint, p * 0.7);
      earth.color.setHex(0xffffff).lerp(groundTint, p * 0.6);
      mix(windowMat.emissive, 'window');
      windowMat.emissiveIntensity = a.windowI + (b.windowI - a.windowI) * t;
      starMat.opacity = clamp((p - 0.6) * 2.5, 0, 1);
      // the sun goes down and the shadows get long
      sun.position.set(-260 + p * 160, 950 - p * 560, 700);
      sunDisc.position.set(400 + p * 40, 560 - p * 380, -1500);
      if (sunGlow) sunGlow.position.set(400 + p * 40, 560 - p * 380, -1510);
    }

    var lastNow = 0, kick = 0, overT = 0, deadAngle = 0, blinkAt = 2500, readyT = 0, starKick = 0, lastStars = 0, lastEvents = null;
    var ph = { p: 0 };

    // game may be null (nothing is running). opts: { shake: { x, y } }
    world.update = function (game, now, opts) {
      now = now || 0;
      var dt = clamp((now - lastNow) / 1000, 0, 0.1);
      lastNow = now;
      var dist = game ? game.distance : now * 0.07;
      curDist = dist;
      var gh = game && game.ghost;
      var state = game ? game.state : 'ready';
      var i;

      // the hour follows the score
      var target = game ? clamp(game.score / 60, 0, 1) : 0;
      ph.p += (target - ph.p) * Math.min(1, dt * 1.2);
      world.phase = ph.p;
      applyMoment(ph.p);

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
          entry.group.position.y = entry.builtGap - wall.gapY; // a swinging wall: the whole thing slides
          entry.steam.forEach(function (s) {
            var u = wrap(now / 1700 + s.phase, 1);
            s.sprite.position.y = entry.steamY + 6 + u * 55;
            s.sprite.scale.setScalar(16 + u * 34);
            s.sprite.material.opacity = (1 - u) * Math.min(u * 6, 1) * 0.4;
          });
          if (entry.look === 'hot' && state !== 'over' && cx > -60 && cx < W + 60) {
            entry.sparkT += dt * 14;
            while (entry.sparkT >= 1) {
              entry.sparkT -= 1;
              var side = rnd() < 0.5 ? -1 : 1;
              var fromTop = rnd() < 0.4;
              emitSpark(cx + side * (WW / 2 + 4) * (0.4 + rnd() * 0.6), (fromTop ? entry.topY : entry.steamY) + entry.group.position.y, WW / 2 - 2,
                side * (20 + rnd() * 60), fromTop ? -(10 + rnd() * 40) : 60 + rnd() * 120, 10 + rnd() * 30, 0.7 + rnd() * 0.6, SPARK_HOT, 520);
            }
          }
          var py = H - (wall.gapY + wall.gapSize / 2);
          if (entry.pickups.star) {
            var st = entry.pickups.star;
            st.visible = !wall.star.taken;
            st.position.set(cx, py + Math.sin(now / 300 + cx * 0.02) * 4, 0);
            st.userData.spin.rotation.y = now / 420;
            st.userData.spin.rotation.z = Math.sin(now / 500) * 0.18;
            if (st.userData.halo) st.userData.halo.material.opacity = 0.45 + Math.sin(now / 220) * 0.18;
          }
          if (entry.pickups.shield) {
            var sh = entry.pickups.shield;
            sh.visible = !wall.shield.taken;
            sh.position.set(cx, py + Math.sin(now / 260) * 4, 0);
            sh.userData.core.rotation.x = now / 350;
            sh.userData.core.rotation.y = now / 270;
            sh.userData.ring.rotation.y = now / 600;
            sh.userData.ring2.rotation.z = now / 450;
          }
          if (entry.pickups.power) {
            var pw = entry.pickups.power;
            pw.visible = !wall.power.taken;
            pw.position.set(cx, py + Math.sin(now / 240) * 4, 0);
            if (pw.userData.slow) pw.userData.inner.rotation.z = now / 700; else pw.userData.inner.rotation.y = Math.sin(now / 420) * 0.6;
          }
        });
      }

      // ground and everything that scrolls with the distance run
      if (groundTop) groundTop.offset.x = dist / 128;
      if (groundFront) groundFront.offset.x = dist / 128;
      for (i = 0; i < parallax.length; i++) parallax[i].obj.position.x = parallax[i].placeAt(dist);
      for (i = 0; i < animators.length; i++) animators[i](now, ph);
      var speedK = game ? clamp((game.speed - 190) / 130, 0, 1) : 0;
      streaks.forEach(function (s) {
        s.mesh.position.x = 600 - wrap(dist * s.k + s.base * 3, 1000) + 100;
        s.mesh.material.opacity = 0.22 * speedK * (state === 'playing' ? 1 : 0.3);
      });

      // the bird
      var cxh, cyh, w = hero.width, h = hero.height;
      if (gh) {
        cxh = gh.x + gh.w / 2;
        cyh = H - (gh.y + gh.h / 2);
        w = gh.w; h = gh.h;
      } else {
        cxh = 135;
        cyh = H - 215;
      }
      if (state === 'ready') cyh += Math.sin(now / 260) * 5;
      var s = Math.min(w / hero.width, h / hero.height);
      var vy = gh ? gh.vy : 0;
      var squash = state === 'playing' ? clamp(-vy / 2200, -0.1, 0.12) : 0; // stretches when rising
      var big = 1.2; // drawn a little bigger than the hit area, so the bird reads well from the camera
      hero.group.scale.set(s * big * (1 - squash * 0.6), s * big * (1 + squash), s * big);
      hero.group.position.set(cxh, cyh, 0);
      var tilt = state === 'ready' ? 0 : -clamp(vy / 900, -0.4, 0.7);
      if (state === 'over') { deadAngle += (-1.15 - deadAngle) * Math.min(1, dt * 5); tilt = deadAngle; } else { deadAngle = 0; }
      hero.group.rotation.z = tilt;
      hero.group.visible = !(game && game.blinkHidden && game.blinkHidden());
      // wings beat fast on a flap, slowly when gliding, and fold when the round is over
      var rising = state === 'playing' && vy < -80;
      var beat = state === 'over' ? 0 : Math.sin(now / (rising ? 55 : 120)) * (rising ? 1 : 0.45);
      hero.wings.forEach(function (wg) {
        wg.pivot.rotation.z = state === 'over' ? -1.3 : -0.35 + beat * 0.85;
        wg.pivot.rotation.y = wg.side === 1 ? -0.12 : 0.12;
      });
      hero.tail.rotation.z = Math.sin(now / 160) * 0.12 - clamp(vy / 3000, -0.15, 0.2);
      // blink now and then; squint when the round is over
      var blink = (now > blinkAt && now < blinkAt + 120) ? 0.1 : (state === 'over' ? 0.25 : 1);
      if (now > blinkAt + 120) blinkAt = now + 1800 + (Math.floor(now) % 2200);
      hero.eyes.forEach(function (e) { e.scale.y = blink; });
      if (heroGlow) heroGlow.position.set(cxh, cyh, 0);
      heroLight.position.set(cxh + 20, cyh + 30, 90);
      // events of the round: bursts of sparks for pickups and hits, feathers when the bird is hurt
      if (game) {
        var ev = { stars: game.starsTaken || 0, shields: game.shieldsTaken || 0, powers: game.powersTaken || 0, breaks: game.shieldBreaks || 0, lives: game.lives, state: state };
        var pv = lastEvents;
        if (pv && pv.game === game) {
          var lastOf = function (list) { return list && list.length ? list[list.length - 1] : null; };
          var at = function (p) { return p ? [p.x, H - p.y] : [cxh, cyh]; };
          var q;
          if (ev.stars > pv.stars) { q = at(lastOf(game.pickups)); sparkBurst(q[0], q[1], 34, 240, SPARK_GOLD, 120, 0.8); }
          if (ev.shields > pv.shields) { q = at(lastOf(game.shieldPickups)); sparkBurst(q[0], q[1], 26, 200, SPARK_CYAN, 60, 0.8); }
          if (ev.powers > pv.powers) { var lp = lastOf(game.powerPickups); q = at(lp); sparkBurst(q[0], q[1], 30, 220, lp && lp.kind === 'slow' ? SPARK_VIOLET : SPARK_GOLD, 60, 0.8); }
          if (ev.breaks > pv.breaks) sparkBurst(cxh, cyh, 44, 300, SPARK_CYAN, 160, 0.9);
          if (ev.lives < pv.lives && ev.state === 'playing') { featherBurst(cxh, cyh, 16); sparkBurst(cxh, cyh, 24, 260, SPARK_WHITE, 300, 0.6); }
          if (ev.state === 'over' && pv.state !== 'over') { featherBurst(cxh, cyh, 28); sparkBurst(cxh, cyh, 40, 320, SPARK_HOT, 380, 0.9); }
        }
        ev.game = game;
        lastEvents = ev;
      }
      var scroll = state === 'playing' && game ? game.speed * (game.slowLeft > 0 ? cfg.SLOW_FACTOR : 1) : 0;
      updateSparks(dt, scroll);
      updateFeathers(dt, scroll, now);
      // the trail: a new light behind the bird now and then, each drifting back with the world and fading
      trailT += dt;
      if (state === 'playing' && trailT > 0.035) {
        trailT = 0;
        var tr = trail[trailIdx++ % trail.length];
        tr.life = tr.max;
        tr.vx = -(game ? game.speed : 150);
        tr.sprite.position.set(cxh - 20, cyh - 2, -2);
      }
      for (i = 0; i < trail.length; i++) {
        var tp = trail[i];
        if (tp.life > 0) {
          tp.life -= dt;
          var tk = Math.max(0, tp.life / tp.max);
          tp.sprite.visible = tk > 0;
          tp.sprite.position.x += tp.vx * dt;
          tp.sprite.scale.setScalar(8 + 24 * tk);
          tp.sprite.material.opacity = 0.5 * tk;
          tp.sprite.material.color.copy(trailDay).lerp(trailDusk, ph.p);
        } else {
          tp.sprite.visible = false;
        }
      }
      var hasShield = !!(game && game.shield);
      aura.visible = hasShield;
      if (hasShield) {
        var ar = Math.max(w, h) * 0.8 + Math.sin(now / 180) * 2;
        aura.scale.setScalar(ar);
        aura.position.set(cxh, cyh, 0);
      }

      // camera: gentle sway, follows the bird a little, kicks on a flap, closes in when the round is over
      if (state === 'playing' && vy < -380) kick = 1;
      kick *= Math.exp(-dt * 7);
      overT += ((state === 'over' ? 1 : 0) - overT) * Math.min(1, dt * 1.6);
      var follow = clamp((cyh - AIM.y) * 0.1, -30, 30);
      var sx = opts && opts.shake ? opts.shake.x : 0, sy = opts && opts.shake ? opts.shake.y : 0;
      var starsNow = game ? game.starsTaken : 0;
      if (starsNow > lastStars) starKick = 1;
      lastStars = starsNow;
      starKick *= Math.exp(-dt * 5);
      readyT += ((state === 'ready' ? 1 : 0) - readyT) * Math.min(1, dt * 2.2);
      camera.fov = 40 + kick * 1.6 + speedK * 4.5 + readyT * 4 - starKick * 2 - overT * 3;
      camera.updateProjectionMatrix();
      var orbit = readyT * Math.sin(now / 2600) * 90; // before the start the camera swings slowly around the bird
      camera.position.set(CAM.x + Math.sin(now / 2300) * 6 + sx - overT * 25 + orbit, CAM.y + Math.sin(now / 1900) * 3 + follow * 0.6 + sy - overT * 10 + readyT * 24, CAM.z + readyT * 110 - overT * 70);
      camera.lookAt(AIM.x + sx * 0.5 + overT * (cxh - AIM.x) * 0.25 + readyT * (cxh - AIM.x) * 0.35, AIM.y + follow + sy * 0.5 + overT * (cyh - AIM.y) * 0.25, AIM.z);
      camera.rotation.z += -tilt * 0.015;
      sky.position.copy(camera.position);
      computeTransform();
      // flare: discs on the line from the sun through the middle of the picture, when the sun is in view
      var dir = new T.Vector3();
      camera.getWorldDirection(dir);
      var mid = camera.position.clone().add(dir.clone().multiplyScalar(900));
      var toSun = sunDisc.position.clone().sub(camera.position).normalize();
      var sunPt = camera.position.clone().add(toSun.multiplyScalar(900));
      var ndc = sunPt.clone().project(camera);
      var strength = clamp(1 - Math.hypot(ndc.x, ndc.y) / 1.6, 0, 1) * (ndc.z < 1 ? 1 : 0) * (1 - ph.p * 0.6);
      flares.forEach(function (f) {
        f.sprite.visible = strength > 0.02;
        f.sprite.position.copy(mid).add(sunPt.clone().sub(mid).multiplyScalar(f.spec.t));
        f.sprite.material.opacity = f.spec.o * strength;
      });
    };

    // level 0: everything; 1: lower resolution; 2: and no shadows (set by the renderer's governor)
    world.setQuality = function (level) {
      sun.castShadow = level < 2 && !!quality.shadowSize;
      scene.traverse(function (o) { if (o.material) { var ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(function (m) { m.needsUpdate = true; }); } });
    };

    world.dispose = function () {
      walls.forEach(removeWall);
      walls.clear();
    };

    return world;
  }

  function phongLike(T, color) {
    return new T.MeshStandardMaterial({ color: color, roughness: 1, metalness: 0 });
  }

  // ---------------------------------------------------------------- glow (bloom)

  var QUAD_VS = 'varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}';
  // Keeps what is bright, and more of it when it is colourful: hot steel and the sun glow, a pale sky barely does.
  var BRIGHT_FS = 'uniform sampler2D tex;\nuniform float threshold;\nvarying vec2 vUv;\nvoid main() {\n' +
    '  vec3 c = texture2D(tex, vUv).rgb;\n  float hi = max(c.r, max(c.g, c.b));\n  float lo = min(c.r, min(c.g, c.b));\n' +
    '  float sat = hi > 0.0 ? (hi - lo) / hi : 0.0;\n  float w = smoothstep(threshold, threshold + 0.15, hi) * (0.1 + 0.9 * sat);\n' +
    '  gl_FragColor = vec4(c * w, 1.0);\n}';
  // One direction of a blur, nine samples read through five.
  var BLUR_FS = 'uniform sampler2D tex;\nuniform vec2 dir;\nvarying vec2 vUv;\nvoid main() {\n' +
    '  vec3 s = texture2D(tex, vUv).rgb * 0.227;\n' +
    '  s += (texture2D(tex, vUv + dir * 1.385).rgb + texture2D(tex, vUv - dir * 1.385).rgb) * 0.316;\n' +
    '  s += (texture2D(tex, vUv + dir * 3.231).rgb + texture2D(tex, vUv - dir * 3.231).rgb) * 0.070;\n' +
    '  gl_FragColor = vec4(s, 1.0);\n}';
  // The picture with the glow laid over it, less on what is already bright, so hot steel keeps its colour.
  var COMP_FS = 'uniform sampler2D base;\nuniform sampler2D glow;\nuniform float strength;\nvarying vec2 vUv;\nvoid main() {\n' +
    '  vec3 a = texture2D(base, vUv).rgb;\n  vec3 g = clamp(texture2D(glow, vUv).rgb * strength, 0.0, 1.0);\n' +
    '  gl_FragColor = vec4(a + g * (1.0 - a * 0.75), 1.0);\n}';

  // Draws the scene off screen, blurs its bright parts at half size and lays the blur back over it.
  // Returns null when the renderer cannot draw off screen; the scene is then drawn plainly.
  function createBloom(T, renderer) {
    try {
      if (!renderer || !renderer.capabilities || typeof renderer.setRenderTarget !== 'function' || typeof renderer.getDrawingBufferSize !== 'function') return null;
      var gl2 = !!renderer.capabilities.isWebGL2;
      var base = new T.WebGLRenderTarget(1, 1, { samples: gl2 ? 4 : 0 });
      var a = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
      var b = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
      function pass(fs, uniforms) {
        return new T.ShaderMaterial({ uniforms: uniforms, vertexShader: QUAD_VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
      }
      var bright = pass(BRIGHT_FS, { tex: { value: null }, threshold: { value: 0.8 } });
      var blur = pass(BLUR_FS, { tex: { value: null }, dir: { value: new T.Vector2() } });
      var comp = pass(COMP_FS, { base: { value: null }, glow: { value: null }, strength: { value: 0.9 } });
      var quad = new T.Mesh(new T.PlaneGeometry(2, 2), bright);
      quad.frustumCulled = false;
      var quadScene = new T.Scene();
      quadScene.add(quad);
      var quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      var size = new T.Vector2(), w = 0, h = 0;
      function draw(material, target) {
        quad.material = material;
        renderer.setRenderTarget(target);
        renderer.render(quadScene, quadCam);
      }
      return {
        render: function (scene, camera, strength) {
          renderer.getDrawingBufferSize(size);
          if (size.x !== w || size.y !== h) {
            w = size.x;
            h = size.y;
            base.setSize(w, h);
            a.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
            b.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
          }
          renderer.setRenderTarget(base);
          renderer.render(scene, camera);
          bright.uniforms.tex.value = base.texture;
          draw(bright, a);
          [1, 2.4].forEach(function (k) { // two rounds, the second wider
            blur.uniforms.tex.value = a.texture;
            blur.uniforms.dir.value.set(k / a.width, 0);
            draw(blur, b);
            blur.uniforms.tex.value = b.texture;
            blur.uniforms.dir.value.set(0, k / a.height);
            draw(blur, a);
          });
          comp.uniforms.base.value = base.texture;
          comp.uniforms.glow.value = a.texture;
          comp.uniforms.strength.value = strength;
          draw(comp, null);
        }
      };
    } catch (e) {
      return null;
    }
  }
  // ---------------------------------------------------------------- the page renderer

  // Wraps a WebGL canvas. Returns null when this browser cannot make a WebGL context.
  function createRenderer(T, canvas, cfg) {
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return null; }
    if (!renderer || !renderer.getContext || !renderer.getContext()) return null;
    var touch = typeof window !== 'undefined' && ('ontouchstart' in window || (window.navigator && window.navigator.maxTouchPoints > 0));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    var world = null;
    var size = { w: 0, h: 0 };
    var governor = createGovernor();
    var lastNow = null;
    var bloom = createBloom(T, renderer);

    function fit() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || (w === size.w && h === size.h)) return;
      size.w = w;
      size.h = h;
      renderer.setPixelRatio(governor.level() >= 1 ? 1 : Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, touch ? 1.6 : 2));
      renderer.setSize(w, h, false);
    }

    return {
      renderer: renderer,
      // game may be null.
      render: function (game, now, opts) {
        if (!world) world = createWorld(T, cfg, { shadowSize: touch ? 1024 : 2048 });
        var lvl = lastNow === null ? null : governor.feed(now - lastNow);
        lastNow = now;
        if (lvl !== null) {
          size.w = 0; // the resolution is set again below
          if (lvl >= 2) renderer.shadowMap.enabled = false;
          world.setQuality(lvl);
        }
        world.update(game, now, opts);
        renderer.toneMappingExposure = 1.1 - 0.25 * world.phase; // the evening is darker
        fit();
        if (bloom && governor.level() < 1) bloom.render(world.scene, world.camera, 0.5 + 0.5 * world.phase); // the evening glows more
        else renderer.render(world.scene, world.camera);
      },
      transform: function () { return world ? world.transform : [1, 0, 0, 1, 0, 0]; }
    };
  }

  var api = { createWorld: createWorld, createRenderer: createRenderer, createGovernor: createGovernor, createBloom: createBloom, MOMENTS: MOMENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyRender3d = api;
})(typeof window !== 'undefined' ? window : this);
