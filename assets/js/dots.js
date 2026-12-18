/* Dot-only electrical components — every mark is a dot.
   Structure dots use the theme ink, flow and hot nodes use the accent.
   Diagrams assemble dot by dot when they enter the viewport and repaint on theme change. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = reduceQuery.matches;
  var TAU = Math.PI * 2;
  var canvases = Array.prototype.slice.call(document.querySelectorAll('[data-dot-component]'));
  if (!canvases.length) return;

  var INK = '20, 20, 22';
  var ACCENT = '154, 80, 6';
  var DARK = false;

  function readPalette() {
    var cs = window.getComputedStyle(root);
    var ink = cs.getPropertyValue('--ink-rgb').trim();
    var accent = cs.getPropertyValue('--accent-rgb').trim();
    if (ink) INK = ink;
    if (accent) ACCENT = accent;
    DARK = root.getAttribute('data-theme') === 'dark';
  }
  readPalette();

  /* ---------- 5x7 dot font (labels are dots too) ---------- */
  var GLYPHS = {
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
    J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.']
  };

  function make() { return { dots: [], flows: [] }; }

  function pt(o, x, y, r, ph, accent, label) {
    o.dots.push({ x: x, y: y, r: r || 1.05, ph: ph || 0, accent: !!accent, label: !!label });
  }

  function line(o, x1, y1, x2, y2, step, ph, r, accent) {
    step = step || 8;
    var dx = x2 - x1, dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    var n = Math.max(1, Math.round(len / step));
    for (var i = 0; i <= n; i++) {
      var p = i / n;
      pt(o, x1 + dx * p, y1 + dy * p, r || 1.05, (ph || 0) + p * 2, accent);
    }
  }

  function vline(o, x, y1, y2, step, ph, r, accent) { line(o, x, y1, x, y2, step, ph, r, accent); }

  function poly(o, pts, step, ph, r) {
    for (var i = 1; i < pts.length; i++) {
      line(o, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], step, (ph || 0) + i * 0.4, r);
    }
  }

  function dashLine(o, x1, y1, x2, y2, on, off, step, ph, r) {
    var dx = x2 - x1, dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / len, uy = dy / len;
    var pos = 0, k;
    while (pos <= len) {
      for (k = 0; k < on && pos + k * step <= len; k++) {
        var d = pos + k * step;
        pt(o, x1 + ux * d, y1 + uy * d, r || 1.05, (ph || 0) + d * 0.02);
      }
      pos += on * step + off;
    }
  }

  function ring(o, cx, cy, rad, count, ph, r, accent) {
    for (var i = 0; i < count; i++) {
      var a = (i / count) * TAU;
      pt(o, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, r || 1.05, (ph || 0) + i * 0.18, accent);
    }
  }

  function arc(o, cx, cy, rad, a1, a2, count, ph, r, accent) {
    for (var i = 0; i <= count; i++) {
      var a = a1 + (a2 - a1) * (i / count);
      pt(o, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, r || 1.05, (ph || 0) + i * 0.22, accent);
    }
  }

  function grid(o, x1, y1, x2, y2, sx, sy, ph, r, accent) {
    for (var x = x1; x <= x2; x += sx) {
      for (var y = y1; y <= y2; y += sy) pt(o, x, y, r || 1.05, (ph || 0) + (x + y) * 0.03, accent);
    }
  }

  function rect(o, x1, y1, x2, y2, step, ph, r) {
    line(o, x1, y1, x2, y1, step, ph, r);
    line(o, x2, y1, x2, y2, step, ph + 1, r);
    line(o, x2, y2, x1, y2, step, ph + 2, r);
    line(o, x1, y2, x1, y1, step, ph + 3, r);
  }

  function label(o, str, x, y, pitch, ph) {
    var p = pitch || 2.1;
    var cursor = x;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      var g = GLYPHS[ch];
      if (g) {
        for (var r = 0; r < 7; r++) {
          for (var c = 0; c < 5; c++) {
            if (g[r].charAt(c) === '#') {
              pt(o, cursor + c * p, y + r * p, 0.82, (ph || 0) + (r + c) * 0.08, false, true);
            }
          }
        }
      }
      cursor += p * 6;
    }
  }

  function flow(o, points, speed, count, ph, r) {
    var lens = [], total = 0;
    for (var i = 1; i < points.length; i++) {
      var dx = points[i][0] - points[i - 1][0];
      var dy = points[i][1] - points[i - 1][1];
      var l = Math.sqrt(dx * dx + dy * dy);
      lens.push(l);
      total += l;
    }
    o.flows.push({ pts: points, lens: lens, total: total, speed: speed || 0.0002, count: count || 7, ph: ph || 0, r: r || 1.8 });
  }

  /* 01 — Piezoelectric footstep tile → bridge → capacitor → storage → output */
  function piezo() {
    var o = make();

    label(o, 'PIEZO TILE', 26, 12, 2.1, 0);
    label(o, 'BRIDGE', 196, 12, 2.1, 0.4);
    label(o, 'STORE', 320, 12, 2.1, 0.8);

    [62, 100, 138].forEach(function (x, i) {
      line(o, x, 44, x, 119, 7, i * 1.4);
      line(o, x - 6, 111, x, 120, 4, i * 1.4, 1.25);
      line(o, x + 6, 111, x, 120, 4, i * 1.4, 1.25);
      flow(o, [[x, 40], [x, 124]], 0.00042, 4, i * 0.33, 1.9);
    });

    line(o, 24, 132, 176, 132, 6, 0, 1.2);
    line(o, 24, 137, 176, 137, 6, 0.5, 1.2);
    vline(o, 24, 139, 171, 6, 0.2);
    vline(o, 176, 139, 171, 6, 0.2);

    [[62, 12], [100, 14], [138, 12]].forEach(function (d, i) {
      ring(o, d[0], 158, d[1], 22, i * 0.5, 1.05);
      ring(o, d[0], 158, d[1] - 5, 12, i * 0.5 + 0.3, 0.95);
      pt(o, d[0], 158, 2.4, i * 0.8, true);
    });

    line(o, 20, 172, 180, 172, 6, 0, 1.2);
    line(o, 20, 177, 180, 177, 6, 0.5, 1.2);
    grid(o, 26, 186, 174, 192, 8, 6, 0.3, 0.95);

    poly(o, [[176, 158], [190, 158], [190, 116], [196, 116]], 6, 0.2);

    var bx = 228, by = 116, br = 32;
    line(o, bx - br, by, bx, by - br, 6, 0, 1.15);
    line(o, bx, by - br, bx + br, by, 6, 0.5, 1.15);
    line(o, bx + br, by, bx, by + br, 6, 1, 1.15);
    line(o, bx, by + br, bx - br, by, 6, 1.5, 1.15);
    vline(o, bx, by - br + 5, by - 22, 6, 0.2);
    vline(o, bx, by + 22, by + br - 5, 6, 0.6);
    [[-16, -16], [16, -16], [16, 16], [-16, 16]].forEach(function (p, i) {
      ring(o, bx + p[0], by + p[1], 5, 12, i * 0.6, 1);
      pt(o, bx + p[0], by + p[1], 1.9, i * 0.6, true);
    });

    line(o, bx + br, by, 284, by, 6, 0.2);
    vline(o, 286, 98, 134, 5, 0.1, 1.3);
    vline(o, 295, 98, 134, 5, 0.5, 1.3);
    pt(o, 247, 92, 1.1); pt(o, 251, 92, 1.1); pt(o, 249, 89, 1.1); pt(o, 249, 95, 1.1);
    line(o, 295, by, 318, by, 6, 0.2);

    rect(o, 318, 98, 374, 134, 6, 0.3, 1.15);
    poly(o, [[374, 108], [381, 108], [381, 124], [374, 124]], 5, 0.4, 1.15);
    [330, 342, 354, 366].forEach(function (x, i) {
      for (var y = 108; y <= 124; y += 5) pt(o, x, y, 1.55, i * 0.4 + (y - 108) * 0.06, true);
    });

    for (var x = 40; x <= 190; x += 6) pt(o, x, 212 + Math.sin((x - 40) * 0.089) * 11, 1.05, x * 0.02);
    for (x = 210; x <= 374; x += 6) pt(o, x, 204 + Math.sin((x - 210) * 0.2) * 2.2, 1.05, x * 0.02);
    label(o, 'AC', 104, 236, 2, 0.2);
    label(o, 'DC', 280, 236, 2, 0.5);

    flow(o, [[176, 158], [190, 158], [190, 116], [196, 116], [228, 84], [260, 116], [286, 116]], 0.00026, 8, 0, 1.9);
    flow(o, [[295, 116], [318, 116]], 0.00034, 4, 0.2, 1.9);
    flow(o, [[210, 204], [374, 204]], 0.00016, 9, 0.2, 1.6);
    return o;
  }

  /* 02 — Air quality sensor can → ESP32 → wireless → readout bars */
  function gas() {
    var o = make();

    label(o, 'SENSOR', 42, 12, 2.1, 0);
    label(o, 'ESP32', 192, 84, 2.2, 0.3);

    var cx = 88, cy = 104, gx, gy;
    ring(o, cx, cy, 43, 58, 0, 1.2);
    ring(o, cx, cy, 35, 42, 0.5, 1.0);
    for (gx = cx - 32; gx <= cx + 32; gx += 8) {
      for (gy = cy - 32; gy <= cy + 32; gy += 8) {
        var ddx = gx - cx, ddy = gy - cy;
        if (ddx * ddx + ddy * ddy <= 31 * 31) pt(o, gx, gy, 1.0, (gx + gy) * 0.04);
      }
    }
    ring(o, cx, cy, 12, 16, 0.6, 1.1);
    ring(o, cx, cy, 6, 8, 1.0, 1.2);
    pt(o, cx, cy, 2.6, 0, true);

    var p, px, py;
    for (p = 0; p < 6; p++) {
      px = cx - 27.5 + p * 11;
      vline(o, px, 148, 170, 5, p * 0.3, 1.25);
      pt(o, px, 174, 1.6, p * 0.3);
    }

    rect(o, 176, 62, 272, 136, 7, 0.2, 1.15);
    for (p = 0; p < 7; p++) {
      py = 72 + p * 9;
      line(o, 166, py, 176, py, 5, p * 0.2, 1.15);
      line(o, 272, py, 282, py, 5, p * 0.2, 1.15);
    }

    poly(o, [[71.5, 176], [71.5, 194], [150, 194], [150, 108], [166, 108]], 6, 0.1, 1.05);
    poly(o, [[93.5, 176], [93.5, 204], [138, 204], [138, 90], [166, 90]], 6, 0.5, 1.05);
    flow(o, [[71.5, 174], [71.5, 194], [150, 194], [150, 108], [166, 108]], 0.00026, 7, 0, 1.8);
    flow(o, [[93.5, 174], [93.5, 204], [138, 204], [138, 90], [166, 90]], 0.00024, 8, 0.3, 1.8);

    arc(o, 290, 100, 13, -0.62, 0.62, 12, 0.2);
    arc(o, 290, 100, 23, -0.62, 0.62, 18, 0.5);
    arc(o, 290, 100, 33, -0.62, 0.62, 24, 0.8);
    pt(o, 288, 100, 2.3, 0, true);

    label(o, 'AQI', 236, 146, 2.1, 0.2);
    label(o, 'CO2', 236, 162, 2.1, 0.4);
    label(o, 'TEMP', 222, 178, 2.1, 0.6);
    [[153, 0.34], [169, 0.3], [185, 0.28]].forEach(function (bar, i) {
      var len = [84, 66, 48][i];
      var n = Math.round(len / 6);
      for (var k = 0; k <= n; k++) {
        pt(o, 300 + k * 6, bar[0], 1.7, i * 0.5 + k * 0.09, k >= n * (1 - bar[1]) * 0.9);
      }
    });
    return o;
  }

  /* 03 — Control input → driver → relay coil + armature + contacts → lamp */
  function relay() {
    var o = make();

    label(o, 'CTRL', 12, 108, 2.1, 0);
    label(o, 'COIL', 122, 178, 2.1, 0.3);
    label(o, 'LOAD', 318, 22, 2.1, 0.6);

    line(o, 10, 142, 60, 142, 6, 0, 1.1);
    flow(o, [[10, 142], [60, 142]], 0.00042, 5, 0, 1.9);

    rect(o, 60, 124, 94, 160, 6, 0.2, 1.15);
    vline(o, 68, 134, 150, 5, 0.3, 1.2);
    line(o, 68, 142, 84, 130, 4, 0.4, 1.2);
    line(o, 68, 142, 84, 154, 4, 0.7, 1.2);
    pt(o, 68, 142, 1.9, 0, true);
    pt(o, 84, 130, 1.7, 0.5);
    pt(o, 84, 154, 1.7, 0.9);
    line(o, 94, 142, 112, 142, 6, 0.4, 1.1);

    line(o, 112, 122, 192, 122, 6, 0.2, 1.1);
    line(o, 112, 162, 192, 162, 6, 0.2, 1.1);
    for (var i = 0; i < 8; i++) vline(o, 116 + i * 10.4, 122, 162, 6, i * 0.35, 1.1);
    pt(o, 109, 142, 1.9, 0, true);
    pt(o, 195, 142, 1.9, 0.5, true);

    arc(o, 152, 122, 14, -2.55, -0.6, 10, 0.2);
    arc(o, 152, 122, 22, -2.55, -0.6, 14, 0.5);
    arc(o, 152, 122, 30, -2.55, -0.6, 18, 0.8);
    pt(o, 152, 92, 1.8, 0.3, true);

    ring(o, 110, 100, 5, 10, 0, 1.1);
    pt(o, 110, 100, 1.8, 0, true);
    line(o, 110, 100, 248, 86, 6, 0.3, 1.2);

    var k, zz = [];
    for (k = 0; k <= 8; k++) zz.push([182 + ((k % 2) ? 7 : -7), 92 - k * 3.75]);
    zz[0] = [182, 92];
    for (k = 1; k < zz.length; k++) line(o, zz[k - 1][0], zz[k - 1][1], zz[k][0], zz[k][1], 4, 0.2, 1.1);
    line(o, 172, 62, 192, 62, 5, 0.4, 1.25);

    ring(o, 262, 86, 5.5, 12, 0.3, 1.1);
    pt(o, 262, 86, 2.2, 0, true);
    ring(o, 262, 108, 5.5, 12, 0.6, 1.1);
    pt(o, 262, 108, 1.7, 0.5);
    line(o, 262, 108, 262, 124, 6, 0.3, 1.1);
    line(o, 262, 108, 276, 122, 6, 0.5, 1.0);

    line(o, 268, 86, 314, 86, 6, 0.2, 1.1);
    flow(o, [[268, 86], [314, 86]], 0.00034, 6, 0.1, 1.9);

    var lx = 336, ly = 86, a, rr, ang;
    ring(o, lx, ly, 20, 30, 0.2, 1.2);
    ring(o, lx, ly, 13, 20, 0.5, 1.0);
    var fil = [[lx - 7, ly + 5], [lx - 5, ly - 5], [lx - 1, ly + 4], [lx + 3, ly - 5], [lx + 7, ly + 5]];
    for (k = 1; k < fil.length; k++) line(o, fil[k - 1][0], fil[k - 1][1], fil[k][0], fil[k][1], 4, 0.3, 1.15);
    pt(o, lx, ly, 2.8, 0, true);
    [-150, -115, -90, -65, -30, 0].forEach(function (deg, idx) {
      ang = deg * Math.PI / 180;
      for (rr = 27; rr <= 39; rr += 6) {
        pt(o, lx + Math.cos(ang) * rr, ly + Math.sin(ang) * rr, 1.2, idx * 0.4 + rr * 0.03, rr > 30);
      }
    });
    line(o, 326, 107, 346, 107, 5, 0.2, 1.15);
    line(o, 328, 113, 344, 113, 5, 0.5, 1.15);

    line(o, 20, 232, 380, 232, 8, 0.2, 1.0);
    return o;
  }

  /* 04 — AC source → transformer → bridge → capacitor → regulator → output */
  function bridge() {
    var o = make();

    label(o, 'AC', 20, 92, 2.1, 0);
    label(o, 'BRIDGE', 168, 182, 2.1, 0.3);
    label(o, 'OUT', 338, 88, 2.1, 0.6);

    var x, i;
    ring(o, 36, 130, 17, 22, 0, 1.15);
    for (x = -10; x <= 10; x += 3) pt(o, 36 + x, 130 + Math.sin(x * 0.33) * 6, 1.2, x * 0.1, true);
    line(o, 53, 130, 74, 130, 6, 0.2, 1.1);

    vline(o, 84, 84, 180, 5, 0, 1.25);
    vline(o, 90, 84, 180, 5, 0.4, 1.25);
    [98, 114, 130, 146, 162].forEach(function (wy, idx) {
      arc(o, 82, wy, 8, Math.PI * 0.5, Math.PI * 1.5, 8, idx * 0.3, 1.1);
      arc(o, 92, wy, 8, -Math.PI * 0.5, Math.PI * 0.5, 8, idx * 0.3, 1.1);
    });

    poly(o, [[100, 90], [138, 90], [138, 118], [164, 118]], 6, 0.1);
    poly(o, [[100, 170], [122, 170], [122, 150], [196, 150]], 6, 0.4);

    var bx = 196, by = 118, br = 32;
    line(o, bx - br, by, bx, by - br, 6, 0, 1.15);
    line(o, bx, by - br, bx + br, by, 6, 0.5, 1.15);
    line(o, bx + br, by, bx, by + br, 6, 1, 1.15);
    line(o, bx, by + br, bx - br, by, 6, 1.5, 1.15);
    vline(o, bx, by - br + 5, by - 22, 6, 0.2);
    vline(o, bx, by + 22, by + br - 5, 6, 0.6);
    [[-16, -16], [16, -16], [16, 16], [-16, 16]].forEach(function (p, idx) {
      ring(o, bx + p[0], by + p[1], 5, 12, idx * 0.6, 1);
      pt(o, bx + p[0], by + p[1], 1.9, idx * 0.6, true);
    });

    line(o, bx + br, by, 250, by, 6, 0.2);
    vline(o, 252, 100, 136, 5, 0.1, 1.3);
    vline(o, 261, 100, 136, 5, 0.5, 1.3);
    pt(o, 248, 91, 1.1); pt(o, 248, 94, 1.1); pt(o, 248, 97, 1.1);
    pt(o, 245, 94, 1.1); pt(o, 251, 94, 1.1);
    line(o, 261, by, 286, by, 6, 0.2);

    rect(o, 286, 102, 334, 134, 6, 0.2, 1.15);
    label(o, 'REG', 296, 112, 1.9, 0.3);
    vline(o, 310, 135, 146, 5, 0.4, 1.2);
    line(o, 302, 146, 318, 146, 5, 0.6, 1.2);

    line(o, 334, by, 348, by, 6, 0.2, 1.1);
    ring(o, 356, 118, 8, 16, 0.3, 1.15);
    pt(o, 356, 118, 2.4, 0, true);

    for (x = 36; x <= 160; x += 5) pt(o, x, 216 + Math.sin((x - 36) * 0.12) * 10, 1.05, x * 0.02);
    for (x = 186; x <= 372; x += 5) pt(o, x, 210 + Math.sin((x - 186) * 0.24) * 2.4, 1.05, x * 0.02);
    label(o, 'AC', 86, 236, 2, 0.2);
    label(o, 'DC', 266, 236, 2, 0.5);

    flow(o, [[53, 130], [74, 130]], 0.0004, 4, 0, 1.8);
    flow(o, [[100, 170], [122, 170], [122, 150], [196, 150], [196, 86], [228, 118], [252, 118]], 0.00024, 9, 0.2, 1.9);
    flow(o, [[261, 118], [286, 118]], 0.00034, 3, 0.1, 1.9);
    flow(o, [[334, 118], [356, 118]], 0.00036, 4, 0.2, 1.9);
    flow(o, [[186, 210], [372, 210]], 0.00016, 9, 0.3, 1.6);
    return o;
  }

  /* 05 — PEM hydrogen fuel cell stack with H2 / O2 inlets, load circuit and H2O outlet */
  function fuelcell() {
    var o = make();

    label(o, 'H2', 30, 82, 2.1, 0);
    label(o, 'O2', 346, 82, 2.1, 0.3);
    label(o, 'LOAD', 172, 12, 2.1, 0.6);
    label(o, 'H2O', 214, 216, 2.1, 0.9);

    poly(o, [[109, 84], [109, 52], [177, 52]], 6, 0.1);
    poly(o, [[203, 52], [283, 52], [283, 84]], 6, 0.3);
    var lx = 190, ly = 52;
    ring(o, lx, ly, 13, 20, 0.3, 1.15);
    line(o, lx - 6, ly - 3, lx - 3, ly + 4, 4, 0.2, 1.15);
    line(o, lx - 3, ly + 4, lx + 1, ly - 4, 4, 0.4, 1.15);
    line(o, lx + 1, ly - 4, lx + 5, ly + 3, 4, 0.6, 1.15);
    pt(o, lx, ly, 2.5, 0, true);
    [-150, -115, -90, -65, -30].forEach(function (deg, idx) {
      var a = deg * Math.PI / 180;
      for (var rr = 18; rr <= 21; rr += 3) pt(o, lx + Math.cos(a) * rr, ly + Math.sin(a) * rr, 1.15, idx * 0.3, true);
    });

    var plates = [106, 164, 222, 280];
    plates.forEach(function (px, idx) {
      vline(o, px, 84, 192, 5, idx * 0.4, 1.25);
      vline(o, px + 6, 84, 192, 5, idx * 0.4 + 0.2, 1.15);
    });

    [138, 196, 254].forEach(function (cc, idx) {
      vline(o, cc, 90, 186, 6, idx * 0.3, 1.05);
      for (var y = 94; y <= 182; y += 8) {
        pt(o, cc - 9, y, 1.5, idx * 0.5 + y * 0.02, true);
        pt(o, cc + 9, y, 1.5, idx * 0.5 + 0.4 + y * 0.02, true);
      }
      for (var hy = 94; hy <= 102; hy += 8) {
        for (var hx = cc - 21; hx <= cc + 21; hx += 7) {
          if (Math.abs(hx - cc) > 10) pt(o, hx, hy, 0.95, hx * 0.03);
        }
      }
      for (var by2 = 174; by2 <= 182; by2 += 8) {
        for (var bx2 = cc - 21; bx2 <= cc + 21; bx2 += 7) {
          if (Math.abs(bx2 - cc) > 10) pt(o, bx2, by2, 0.95, bx2 * 0.03);
        }
      }
      flow(o, [[cc - 9, 182], [cc - 9, 94]], 0.0003, 5, idx * 0.3, 1.6);
      flow(o, [[cc + 9, 94], [cc + 9, 182]], 0.0003, 5, idx * 0.3 + 0.5, 1.6);
    });

    line(o, 22, 112, 106, 112, 6, 0.2, 1.15);
    line(o, 92, 106, 102, 112, 4, 0.2, 1.25);
    line(o, 92, 118, 102, 112, 4, 0.2, 1.25);
    line(o, 378, 112, 286, 112, 6, 0.2, 1.15);
    line(o, 292, 106, 282, 112, 4, 0.2, 1.25);
    line(o, 292, 118, 282, 112, 4, 0.2, 1.25);

    line(o, 118, 200, 274, 200, 6, 0.2, 1.15);
    vline(o, 196, 200, 234, 6, 0.2, 1.15);

    flow(o, [[109, 84], [109, 52], [172, 52]], 0.0003, 6, 0, 1.8);
    flow(o, [[208, 52], [283, 52], [283, 84]], 0.0003, 6, 0.3, 1.8);
    flow(o, [[22, 112], [100, 112]], 0.0004, 5, 0, 1.9);
    flow(o, [[378, 112], [290, 112]], 0.0004, 5, 0.2, 1.9);
    flow(o, [[196, 200], [196, 236]], 0.00032, 4, 0.1, 1.8);
    return o;
  }

  /* 06 — Top-down junction with queued cars, IR beam, controller and signal head */
  function traffic() {
    var o = make();

    label(o, 'IR', 186, 194, 2.1, 0.1);
    label(o, 'CTRL', 294, 160, 2.1, 0.3);
    label(o, 'SIGNAL', 284, 18, 2.1, 0.6);

    /* road edges */
    line(o, 16, 96, 112, 96, 5, 0.1, 1.15);
    line(o, 176, 96, 250, 96, 5, 0.3, 1.15);
    line(o, 16, 164, 112, 164, 5, 0.5, 1.15);
    line(o, 176, 164, 250, 164, 5, 0.7, 1.15);
    line(o, 112, 34, 112, 96, 5, 0.2, 1.15);
    line(o, 112, 164, 112, 236, 5, 0.4, 1.15);
    line(o, 176, 34, 176, 96, 5, 0.6, 1.15);
    line(o, 176, 164, 176, 236, 5, 0.8, 1.15);

    /* lane dividers (dashed) */
    dashLine(o, 16, 130, 104, 130, 3, 9, 5, 0.1, 1.0);
    dashLine(o, 186, 130, 250, 130, 3, 9, 5, 0.3, 1.0);
    dashLine(o, 144, 34, 144, 88, 3, 9, 5, 0.2, 1.0);
    dashLine(o, 144, 172, 144, 236, 3, 9, 5, 0.4, 1.0);

    /* cars: compact dot grids with two accent headlights */
    function car(x1, y1, x2, y2, lights, ph) {
      grid(o, x1, y1, x2, y2, 4.4, 4.2, ph, 1.3);
      lights.forEach(function (l) { pt(o, l[0], l[1], 1.9, ph + 0.4, true); });
    }
    car(28, 101, 59, 122, [[59, 104], [59, 120]], 0);
    car(33, 138, 64, 159, [[33, 141], [33, 157]], 0.5);
    car(150, 180, 170, 205, [[153, 180], [167, 180]], 1.0);
    car(206, 101, 237, 122, [[206, 104], [206, 120]], 1.5);

    /* IR sensor beam across the bottom-right lane */
    ring(o, 146, 220, 3.5, 8, 0.2, 1.2);
    ring(o, 176, 220, 3.5, 8, 0.4, 1.2);
    line(o, 151, 220, 171, 220, 3.4, 0.2, 1.75, true);
    flow(o, [[152, 220], [170, 220]], 0.0005, 3, 0, 1.8);
    poly(o, [[180, 220], [268, 220]], 5, 0.3, 1.1);
    flow(o, [[180, 220], [268, 220]], 0.00032, 6, 0.1, 1.8);

    /* controller board */
    rect(o, 268, 150, 372, 228, 6, 0.2, 1.15);
    [286, 304, 322, 340, 358].forEach(function (px, idx) {
      pt(o, px, 196, 2.6, idx * 0.4, idx === 1);
    });
    for (var vx = 288; vx <= 352; vx += 6) pt(o, vx, 212, 0.95, vx * 0.04);
    for (var k = 0; k < 5; k++) {
      line(o, 282 + k * 14, 146, 282 + k * 14, 150, 5, k * 0.3, 1.1);
    }

    /* signal head + pole */
    line(o, 322, 122, 322, 150, 5, 0.2, 1.2);
    flow(o, [[322, 150], [322, 124]], 0.0004, 4, 0.1, 1.8);
    rect(o, 304, 44, 340, 122, 5, 0.3, 1.15);
    [58, 83, 108].forEach(function (ly, idx) {
      ring(o, 322, ly, 8.5, 16, idx * 0.6, 1.1);
      pt(o, 322, ly, idx === 1 ? 2.6 : 1.8, idx * 0.7, idx === 1);
    });
    for (var rr = 13; rr <= 19; rr += 6) {
      [-150, -90, -30].forEach(function (deg, idx) {
        var a = deg * Math.PI / 180;
        pt(o, 322 + Math.cos(a) * rr, 83 + Math.sin(a) * rr, 1.15, idx * 0.4, true);
      });
    }
    line(o, 302, 46, 302, 120, 5, 0.1, 1.0);
    line(o, 342, 46, 342, 120, 5, 0.4, 1.0);
    return o;
  }

  var builders = {
    piezo: piezo, gas: gas, relay: relay, bridge: bridge, fuelcell: fuelcell, traffic: traffic
  };

  function pointOn(f, p) {
    var target = p * f.total;
    for (var i = 0; i < f.lens.length; i++) {
      if (target <= f.lens[i] || i === f.lens.length - 1) {
        var t = f.lens[i] ? target / f.lens[i] : 0;
        return [
          f.pts[i][0] + (f.pts[i + 1][0] - f.pts[i][0]) * t,
          f.pts[i][1] + (f.pts[i + 1][1] - f.pts[i][1]) * t
        ];
      }
      target -= f.lens[i];
    }
    return f.pts[f.pts.length - 1];
  }

  function visibleNow(s) {
    var item = s.canvas.closest ? s.canvas.closest('.pole-item') : null;
    if (!item) return true;
    if (item.style.visibility === 'hidden') return false;
    var op = parseFloat(item.style.opacity || '1');
    return !(op <= 0.02);
  }

  /* Static dots (structure + labels) are painted once per theme into an
     offscreen layer. Each frame only copies that layer and animates the
     accent dots and flow dots, so the loop stays cheap while scrolling. */
  function paintLayer(state, shown) {
    var layer = state.layer, lctx = state.lctx, model = state.model;
    if (!layer) {
      layer = state.layer = document.createElement('canvas');
      layer.width = 800;
      layer.height = 520;
      lctx = state.lctx = layer.getContext('2d');
      lctx.setTransform(2, 0, 0, 2, 0, 0);
    }
    lctx.clearRect(0, 0, 400, 260);
    var total = model.dots.length, i, d, edge, local, alpha, r;
    var baseA = DARK ? 0.42 : 0.56;
    var labelA = DARK ? 0.66 : 0.78;
    for (i = 0; i < total; i++) {
      d = model.dots[i];
      if (d.accent) continue;
      edge = (i / total) * 0.7;
      local = (shown - edge) / 0.3;
      if (local <= 0) continue;
      if (local > 1) local = 1;
      alpha = (d.label ? labelA : baseA) * local;
      r = d.r * (0.68 + 0.32 * local);
      lctx.fillStyle = 'rgba(' + INK + ',' + Math.max(0.1, alpha).toFixed(3) + ')';
      lctx.beginPath();
      lctx.arc(d.x, d.y, r, 0, TAU);
      lctx.fill();
    }
    state.layerShown = shown >= 1 ? 1 : shown;
  }

  function drawState(state, t) {
    var ctx = state.ctx, model = state.model, shown = state.shown;
    ctx.clearRect(0, 0, 400, 260);

    var layerShown = state.layerShown === undefined ? -1 : state.layerShown;
    if (shown >= 1) {
      if (layerShown !== 1) paintLayer(state, 1);
    } else if (Math.abs(shown - layerShown) > 0.004) {
      paintLayer(state, shown);
    }
    ctx.drawImage(state.layer, 0, 0, 800, 520, 0, 0, 400, 260);

    var total = model.dots.length, i, d, edge, local, alpha, r;
    for (i = 0; i < total; i++) {
      d = model.dots[i];
      if (!d.accent) continue;
      edge = (i / total) * 0.7;
      local = (shown - edge) / 0.3;
      if (local <= 0) continue;
      if (local > 1) local = 1;
      alpha = (0.84 + Math.sin(t * 0.003 + d.ph) * 0.14) * local;
      ctx.fillStyle = 'rgba(' + ACCENT + ',' + Math.max(0.12, Math.min(1, alpha)).toFixed(3) + ')';
      r = d.r * (0.62 + 0.38 * local) + Math.sin(t * 0.004 + d.ph) * 0.32;
      if (r < 0.2) r = 0.2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, TAU);
      ctx.fill();
    }

    var flowLocal = Math.max(0, Math.min(1, (shown - 0.55) / 0.45));
    if (flowLocal > 0) {
      var f, k, p, pos;
      for (i = 0; i < model.flows.length; i++) {
        f = model.flows[i];
        for (k = 0; k < f.count; k++) {
          p = ((t * f.speed) + (k / f.count) + f.ph) % 1;
          pos = pointOn(f, p);
          alpha = (Math.sin(p * Math.PI) * 0.78 + 0.18) * flowLocal;
          ctx.fillStyle = 'rgba(' + ACCENT + ',' + Math.min(1, alpha).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(pos[0], pos[1], f.r * (0.55 + 0.45 * flowLocal), 0, TAU);
          ctx.fill();
        }
      }
    }
  }

  var states = [];
  canvases.forEach(function (canvas) {
    var builder = builders[canvas.getAttribute('data-dot-component')];
    if (!builder || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    canvas.width = 800;
    canvas.height = 520;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    var state = {
      canvas: canvas,
      ctx: ctx,
      model: builder(),
      active: reduce,
      shown: reduce ? 1 : 0,
      layer: null,
      layerShown: undefined
    };
    canvas._dot = state;
    states.push(state);
    if (reduce) drawState(state, 0);
  });

  var running = 0;
  var lastT = 0;

  function loop(t) {
    running = 0;
    lastT = t;
    var any = false, i, s;
    for (i = 0; i < states.length; i++) {
      s = states[i];
      if (!s.active || !visibleNow(s)) continue;
      any = true;
      if (s.shown < 1) s.shown = Math.min(1, s.shown + (1 - s.shown) * 0.07 + 0.006);
      drawState(s, t);
    }
    if (any) running = window.requestAnimationFrame(loop);
  }

  function wake() {
    if (reduce) return;
    if (!running) {
      var any = false;
      for (var i = 0; i < states.length; i++) if (states[i].active) { any = true; break; }
      if (any) running = window.requestAnimationFrame(loop);
    }
  }

  if (!reduce && states.length && 'IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var s = entry.target._dot;
        if (!s) return;
        s.active = entry.isIntersecting;
      });
      wake();
    }, { rootMargin: '80px 0px', threshold: 0.04 });
    states.forEach(function (s) { observer.observe(s.canvas); });
  } else if (!reduce) {
    states.forEach(function (s) { s.active = true; });
    wake();
  }

  /* The pole reveals items by toggling visibility without changing layout,
     so wake the loop on scroll as well as on intersection changes. */
  window.addEventListener('scroll', wake, { passive: true });

  window.addEventListener('themechange', function () {
    readPalette();
    for (var i = 0; i < states.length; i++) {
      states[i].layerShown = undefined;
      drawState(states[i], lastT);
    }
    wake();
  });

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', function (e) {
      reduce = e.matches;
      for (var i = 0; i < states.length; i++) {
        if (reduce) {
          states[i].active = true;
          states[i].shown = 1;
        } else {
          states[i].active = states[i].canvas.getBoundingClientRect().top < (window.innerHeight || 0) + 80;
        }
        drawState(states[i], lastT);
      }
      wake();
    });
  }
})();
