'use strict';
/*
 * Makes src/bird-masks.js from the four Danieli bird pictures and the three heart pictures.
 *
 *   node tools/make-bird-masks.js            writes src/bird-masks.js
 *   node tools/make-bird-masks.js --report   prints size, transparency and edge facts for every picture
 *
 * Only Node's built-in zlib is used. PNG files must be 8-bit RGBA and not interlaced.
 * For each bird frame the tool keeps the bird itself (stray fragments from neighbouring sprites at
 * the picture edge are dropped), scales it to fit BIRD_W x BIRD_H keeping its shape, and writes one
 * row of '1' (visible) and '0' (transparent) characters for each pixel row.
 */
var fs = require('fs');
var path = require('path');
var zlib = require('zlib');

var ROOT = path.join(__dirname, '..');
var DIR = path.join(ROOT, 'assets', 'danieli_flappy');
var OUT = path.join(ROOT, 'src', 'bird-masks.js');
var CONFIG = require('../src/game.js').CONFIG;

var BIRD_W = CONFIG.BIRD_W;
var BIRD_H = CONFIG.BIRD_H;
var VISIBLE_ALPHA = 128;      // a pixel with at least this alpha (of 255) is visible
var KEEP_FRACTION = 0.05;     // a piece smaller than this share of the biggest piece is a stray fragment
var BIRDS = ['bird_flap_01', 'bird_flap_02', 'bird_flap_03', 'bird_flap_04'];
var HEARTS = ['heart_01', 'heart_02', 'heart_03'];

function paeth(a, b, c) {
  var p = a + b - c;
  var pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

// Decodes an 8-bit RGBA, non-interlaced PNG. Returns { width, height, data } with data as RGBA bytes.
function decodePng(buf) {
  var sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (var s = 0; s < 8; s++) if (buf[s] !== sig[s]) throw new Error('not a PNG file');
  var pos = 8, width = 0, height = 0, idat = [], seenEnd = false;
  while (pos + 8 <= buf.length && !seenEnd) {
    var len = buf.readUInt32BE(pos);
    var type = buf.toString('latin1', pos + 4, pos + 8);
    var body = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 6) throw new Error('PNG must be 8-bit RGBA (bit depth ' + body[8] + ', colour type ' + body[9] + ')');
      if (body[12] !== 0) throw new Error('interlaced PNG is not supported');
    } else if (type === 'IDAT') {
      idat.push(body);
    } else if (type === 'IEND') {
      seenEnd = true;
    }
    pos += 12 + len;
  }
  if (!width || !height || !idat.length) throw new Error('PNG has no image data');
  var raw = zlib.inflateSync(Buffer.concat(idat));
  var bpp = 4, stride = width * bpp;
  if (raw.length < (stride + 1) * height) throw new Error('PNG data is too short');
  var data = Buffer.alloc(stride * height);
  for (var y = 0; y < height; y++) {
    var filter = raw[y * (stride + 1)];
    var src = y * (stride + 1) + 1;
    var dst = y * stride;
    for (var x = 0; x < stride; x++) {
      var a = x >= bpp ? data[dst + x - bpp] : 0;
      var b = y > 0 ? data[dst - stride + x] : 0;
      var c = (x >= bpp && y > 0) ? data[dst - stride + x - bpp] : 0;
      var v = raw[src + x];
      switch (filter) {
        case 0: break;
        case 1: v += a; break;
        case 2: v += b; break;
        case 3: v += Math.floor((a + b) / 2); break;
        case 4: v += paeth(a, b, c); break;
        default: throw new Error('unknown PNG filter type ' + filter);
      }
      data[dst + x] = v & 255;
    }
  }
  return { width: width, height: height, data: data };
}

// Visible pixels, grouped into connected pieces (8 neighbours). Returns pieces sorted biggest first.
function findPieces(img) {
  var w = img.width, h = img.height;
  var seen = new Uint8Array(w * h);
  var pieces = [];
  for (var start = 0; start < w * h; start++) {
    if (seen[start] || img.data[start * 4 + 3] < VISIBLE_ALPHA) continue;
    var stack = [start], pixels = [];
    seen[start] = 1;
    while (stack.length) {
      var p = stack.pop();
      pixels.push(p);
      var px = p % w, py = (p - px) / w;
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          var nx = px + dx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          var q = ny * w + nx;
          if (seen[q] || img.data[q * 4 + 3] < VISIBLE_ALPHA) continue;
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    pieces.push(pixels);
  }
  pieces.sort(function (a, b) { return b.length - a.length; });
  return pieces;
}

// The picture's own visible pixels: the big pieces, without stray fragments.
function keepPieces(img) {
  var pieces = findPieces(img);
  var keep = new Uint8Array(img.width * img.height);
  if (!pieces.length) return { keep: keep, box: null, pieces: pieces };
  var minSize = pieces[0].length * KEEP_FRACTION;
  var x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  pieces.forEach(function (pixels) {
    if (pixels.length < minSize) return;
    pixels.forEach(function (p) {
      keep[p] = 1;
      var x = p % img.width, y = (p - x) / img.width;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    });
  });
  return { keep: keep, box: { sx: x0, sy: y0, sw: x1 - x0 + 1, sh: y1 - y0 + 1 }, pieces: pieces };
}

// One bird frame: where to cut it from the picture, where it goes in the BIRD_W x BIRD_H box, and its rows.
function buildFrame(img, boxW, boxH) {
  var kept = keepPieces(img);
  if (!kept.box) throw new Error('picture has no visible pixels');
  var box = kept.box;
  var scale = Math.min(boxW / box.sw, boxH / box.sh);
  var dw = Math.max(1, Math.round(box.sw * scale));
  var dh = Math.max(1, Math.round(box.sh * scale));
  var dx = Math.floor((boxW - dw) / 2);
  var dy = Math.floor((boxH - dh) / 2);
  var rows = [];
  for (var y = 0; y < boxH; y++) {
    var row = '';
    for (var x = 0; x < boxW; x++) {
      var ox = x - dx, oy = y - dy;
      var visible = false;
      if (ox >= 0 && oy >= 0 && ox < dw && oy < dh) {
        // share of kept source pixels under this drawn pixel
        var ax = Math.floor(ox * box.sw / dw), bx = Math.max(ax + 1, Math.ceil((ox + 1) * box.sw / dw));
        var ay = Math.floor(oy * box.sh / dh), by = Math.max(ay + 1, Math.ceil((oy + 1) * box.sh / dh));
        var fx0 = box.sx + ax, fx1 = box.sx + bx, fy0 = box.sy + ay, fy1 = box.sy + by;
        var count = 0, total = 0;
        for (var sy = fy0; sy < fy1 && sy < img.height; sy++) {
          for (var sx = fx0; sx < fx1 && sx < img.width; sx++) {
            total++;
            if (kept.keep[sy * img.width + sx]) count++;
          }
        }
        visible = total > 0 && count * 2 >= total;
      }
      row += visible ? '1' : '0';
    }
    rows.push(row);
  }
  return {
    crop: { sx: box.sx, sy: box.sy, sw: box.sw, sh: box.sh },
    draw: { dx: dx, dy: dy, dw: dw, dh: dh },
    rows: rows
  };
}

function readPng(name) {
  return decodePng(fs.readFileSync(path.join(DIR, name + '.png')));
}

function buildMasks() {
  var frames = BIRDS.map(function (n) { return buildFrame(readPng(n), BIRD_W, BIRD_H); });
  var hearts = HEARTS.map(function (n) {
    var kept = keepPieces(readPng(n));
    if (!kept.box) throw new Error(n + ' has no visible pixels');
    return kept.box;
  });
  return { width: BIRD_W, height: BIRD_H, frames: frames, hearts: hearts };
}

function render(masks) {
  var lines = [];
  lines.push('/* Made by tools/make-bird-masks.js from assets/danieli_flappy. Do not edit by hand; run the tool again. */');
  lines.push('/* Each frame: crop = the bird cut from its picture, draw = its place in the box, rows = visible pixels. */');
  lines.push('(function (root) {');
  lines.push("  'use strict';");
  lines.push('  var masks = ' + JSON.stringify(masks, null, 1).replace(/\n/g, '\n  ') + ';');
  lines.push('  if (typeof module !== \'undefined\' && module.exports) module.exports = masks;');
  lines.push('  else root.FlappyBirdMasks = masks;');
  lines.push("})(typeof window !== 'undefined' ? window : this);");
  return lines.join('\n') + '\n';
}

function report() {
  fs.readdirSync(DIR).filter(function (f) { return /\.png$/.test(f); }).sort().forEach(function (f) {
    var img = decodePng(fs.readFileSync(path.join(DIR, f)));
    var w = img.width, h = img.height, clear = 0, partial = 0, solid = 0;
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var i = 0; i < w * h; i++) {
      var a = img.data[i * 4 + 3];
      if (a === 0) clear++; else if (a < 255) partial++; else solid++;
      if (a >= VISIBLE_ALPHA) {
        var x = i % w, y = (i - x) / w;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    var pieces = findPieces(img).map(function (p) { return p.length; });
    console.log(f + ' ' + w + 'x' + h + ' clear=' + clear + ' partial=' + partial + ' solid=' + solid +
      ' visible-box=' + x0 + ',' + y0 + '..' + x1 + ',' + y1 +
      ' touches-edge=' + (x0 === 0 ? 'L' : '') + (y0 === 0 ? 'T' : '') + (x1 === w - 1 ? 'R' : '') + (y1 === h - 1 ? 'B' : '') +
      ' pieces=' + pieces.slice(0, 6).join('/') + (pieces.length > 6 ? '/+' + (pieces.length - 6) : ''));
  });
}

if (require.main === module) {
  if (process.argv.indexOf('--report') !== -1) {
    report();
  } else {
    var masks = buildMasks();
    fs.writeFileSync(OUT, render(masks));
    console.log('wrote ' + path.relative(ROOT, OUT) + ' (' + masks.frames.length + ' bird frames, ' + masks.hearts.length + ' hearts)');
  }
}

module.exports = { decodePng: decodePng, findPieces: findPieces, buildFrame: buildFrame, buildMasks: buildMasks };
