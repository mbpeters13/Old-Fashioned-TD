// Original artwork, drawn in code: no image files or outside assets.
// A classic high-fantasy look: grass, dirt roads, stone towers, little warriors.
(function (TD) {
  'use strict';
  const { SIDE_W, H, PATHS, RULES } = TD;
  const TAU = Math.PI * 2;

  // ---- helpers ----------------------------------------------------------
  function rng(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }

  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }

  function ellipse(ctx, x, y, rx, ry, fill, stroke, lw) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }

  function poly(ctx, pts, fill, stroke, lw) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }

  function rect(ctx, x, y, w, h, fill, stroke, lw) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  }

  function line(ctx, x1, y1, x2, y2, col, w) {
    ctx.strokeStyle = col; ctx.lineWidth = w || 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function grad(ctx, x0, y0, x1, y1, a, b) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a); g.addColorStop(1, b);
    return g;
  }

  // ---- the board: painted once per side, then copied every frame -------
  function pathDist(x, y) {
    let min = Infinity;
    for (const pts of PATHS) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const dx = bx - ax, dy = by - ay;
        let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
        t = Math.max(0, Math.min(1, t));
        min = Math.min(min, Math.hypot(ax + t * dx - x, ay + t * dy - y));
      }
    }
    return min;
  }
  const nearPath = (x, y, pad) => pathDist(x, y) < RULES.pathWidth / 2 + pad;

  function tree(g, x, y, s, r) {
    ellipse(g, x + 4 * s, y + 2, 12 * s, 5 * s, 'rgba(0,0,0,0.28)');
    rect(g, x - 2.5 * s, y - 8 * s, 5 * s, 9 * s, '#5d4037');
    const tones = ['#2b5a2e', '#33703a', '#3f8a45'];
    for (let k = 0; k < 3; k++) {
      const yy = y - 8 * s - k * 8 * s, w = (13 - k * 3) * s;
      poly(g, [[x, yy - 14 * s], [x - w, yy], [x + w, yy]], tones[k], '#1f3f22', 0.8);
      poly(g, [[x, yy - 14 * s], [x + w, yy], [x + w * 0.2, yy]], 'rgba(0,0,0,0.15)');
    }
    if (r() < 0.3) circle(g, x - 4 * s, y - 14 * s, 1.2 * s, '#e53935');
  }

  function oak(g, x, y, s) {
    ellipse(g, x + 4 * s, y + 2, 14 * s, 5 * s, 'rgba(0,0,0,0.28)');
    rect(g, x - 3 * s, y - 10 * s, 6 * s, 11 * s, '#6d4c41', '#3e2723', 0.6);
    for (const [dx, dy, rr, c] of [[-7, -16, 8, '#2f6b33'], [7, -16, 8, '#2f6b33'], [0, -22, 10, '#3d8a43'], [-3, -25, 5, '#55a85a']]) circle(g, x + dx * s, y + dy * s, rr * s, c);
  }

  function rock(g, x, y, s) {
    ellipse(g, x + 2, y + 3 * s, 8 * s, 3 * s, 'rgba(0,0,0,0.25)');
    poly(g, [[x - 7 * s, y + 3 * s], [x - 5 * s, y - 4 * s], [x + 1 * s, y - 6 * s], [x + 7 * s, y - 2 * s], [x + 6 * s, y + 4 * s]], '#7d7d7d', '#4a4a4a');
    poly(g, [[x - 5 * s, y - 4 * s], [x + 1 * s, y - 6 * s], [x + 2 * s, y - 1 * s], [x - 3 * s, y]], '#a0a0a0');
    circle(g, x + 3 * s, y + 1 * s, 1.2 * s, '#5f8f3a');
  }

  function bush(g, x, y, s, r) {
    ellipse(g, x + 2, y + 3, 9 * s, 3 * s, 'rgba(0,0,0,0.22)');
    for (const [dx, dy, rr] of [[-5, 0, 5], [5, 0, 5], [0, -3, 6]]) circle(g, x + dx * s, y + dy * s, rr * s, '#356f2c', '#244d1e', 0.7);
    circle(g, x - 1 * s, y - 5 * s, 2.5 * s, '#4f9440');
    if (r() < 0.5) for (let k = 0; k < 3; k++) circle(g, x + (r() - 0.5) * 10 * s, y - r() * 6 * s, 1.1 * s, r() < 0.5 ? '#e53935' : '#7e57c2');
  }

  function stump(g, x, y, s) {
    ellipse(g, x + 2, y + 3, 7 * s, 3 * s, 'rgba(0,0,0,0.25)');
    rect(g, x - 5 * s, y - 4 * s, 10 * s, 7 * s, '#6d4c41', '#3e2723', 0.6);
    ellipse(g, x, y - 4 * s, 5 * s, 2 * s, '#bcaaa4', '#6d4c41', 0.6);
    ellipse(g, x, y - 4 * s, 2.5 * s, 1 * s, null, '#8d6e63', 0.5);
  }

  function paintSide(mine) {
    const c = document.createElement('canvas');
    c.width = SIDE_W; c.height = H;
    const g = c.getContext('2d');
    const r = rng(mine ? 7 : 11);

    // Grass: base colour, soft patches, then thousands of little blades.
    g.fillStyle = '#3f6b2c';
    g.fillRect(0, 0, SIDE_W, H);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(110,160,70,0.16)' : 'rgba(25,55,18,0.18)';
      g.beginPath(); g.ellipse(r() * SIDE_W, r() * H, 20 + r() * 60, 12 + r() * 34, r() * 3, 0, TAU); g.fill();
    }
    for (let i = 0; i < 2600; i++) {
      const x = r() * SIDE_W, y = r() * H;
      const tone = r();
      g.strokeStyle = tone < 0.4 ? '#5d9a40' : tone < 0.8 ? '#2f5420' : '#76b04f';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 4); g.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * SIDE_W, y = r() * H;
      if (nearPath(x, y, 6)) continue;
      const col = ['#fff59d', '#f48fb1', '#e1f5fe', '#ffcc80', '#ce93d8'][Math.floor(r() * 5)];
      for (let k = 0; k < 5; k++) circle(g, x + (r() - 0.5) * 14, y + (r() - 0.5) * 8, 1.5, col);
    }

    // Dirt roads: dark edge, dirt, worn middle, wheel ruts, pebbles and edge stones.
    g.lineJoin = 'round';
    const road = (w, col) => {
      for (const pts of PATHS) {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.strokeStyle = col; g.lineWidth = w; g.stroke();
      }
    };
    road(RULES.pathWidth + 8, '#2f2416');
    road(RULES.pathWidth + 2, '#6e5434');
    road(RULES.pathWidth - 4, '#8a6b45');
    road(RULES.pathWidth - 16, '#9c7b52');
    // Two worn wheel ruts.
    road(RULES.pathWidth - 20, '#8a6b45');
    road(RULES.pathWidth - 23, '#9c7b52');
    for (let i = 0; i < 1500; i++) {
      const x = r() * SIDE_W, y = r() * H;
      if (pathDist(x, y) > RULES.pathWidth / 2 - 3) continue;
      circle(g, x, y, 0.7 + r() * 1.3, r() < 0.5 ? '#6d5434' : '#b39368');
    }
    for (let i = 0; i < 500; i++) {
      const x = r() * SIDE_W, y = r() * H;
      if (Math.abs(pathDist(x, y) - (RULES.pathWidth / 2 + 3)) > 1.5) continue;
      ellipse(g, x, y, 2.5 + r() * 2, 1.8 + r(), r() < 0.5 ? '#8f8f8f' : '#6f6f6f', '#3d3d3d', 0.5);
    }

    // Scenery at the edges, never on build spots.
    const spots = [];
    for (let i = 0; i < 46; i++) spots.push([r() < 0.5 ? 6 + r() * 14 : SIDE_W - 6 - r() * 14, 40 + r() * (H - 80)]);
    for (let i = 0; i < 12; i++) spots.push([r() * SIDE_W, H - 4 - r() * 8]);
    spots.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of spots) {
      if (nearPath(x, y, 12)) continue;
      const k = r();
      if (k < 0.5) tree(g, x, y, 0.7 + r() * 0.35, r);
      else if (k < 0.65) oak(g, x, y, 0.7 + r() * 0.3);
      else if (k < 0.8) bush(g, x, y, 0.8 + r() * 0.3, r);
      else if (k < 0.9) rock(g, x, y, 0.8 + r() * 0.5);
      else stump(g, x, y, 0.9);
    }

    // Monsters enter through a dark portal and leave through a castle gate.
    for (const pts of PATHS) {
      const [sx] = pts[0];
      const pg = g.createRadialGradient(sx, 0, 2, sx, 0, 30);
      pg.addColorStop(0, '#b388ff'); pg.addColorStop(0.4, '#4a148c'); pg.addColorStop(1, '#120a1f');
      g.fillStyle = pg;
      g.beginPath(); g.ellipse(sx, 2, 28, 16, 0, 0, Math.PI); g.fill();
      g.strokeStyle = '#7e57c2'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(sx, 2, 28, 16, 0, 0, Math.PI); g.stroke();
      for (const d of [-1, 1]) {
        rect(g, sx + d * 30 - 5, 0, 10, 22, '#5f5f5f', '#2e2e2e');
        poly(g, [[sx + d * 30 - 6, 22], [sx + d * 30, 28], [sx + d * 30 + 6, 22]], '#4a4a4a');
        circle(g, sx + d * 30, 9, 2, '#b388ff');
      }
      const [gx] = pts[pts.length - 1];
      rect(g, gx - 40, H - 24, 80, 24, grad(g, 0, H - 24, 0, H, '#9e9e9e', '#6e6e6e'), '#3d3d3d');
      for (let yy = H - 19; yy < H; yy += 6) line(g, gx - 40, yy, gx + 40, yy, 'rgba(0,0,0,0.2)', 1);
      for (let k = 0; k < 7; k++) rect(g, gx - 40 + k * 12, H - 30, 8, 6, '#9e9e9e', '#3d3d3d');
      for (const d of [-1, 1]) { rect(g, gx + d * 34 - 7, H - 38, 14, 38, '#8d8d8d', '#3d3d3d'); poly(g, [[gx + d * 34 - 9, H - 38], [gx + d * 34, H - 50], [gx + d * 34 + 9, H - 38]], '#8e2a2a', '#4a1010'); }
      g.fillStyle = '#2b2118';
      g.beginPath(); g.moveTo(gx - 14, H); g.lineTo(gx - 14, H - 12); g.arc(gx, H - 12, 14, Math.PI, 0); g.lineTo(gx + 14, H); g.fill();
      for (let k = -9; k <= 9; k += 6) line(g, gx + k, H, gx + k, H - 22, '#5d4037', 1.5);
    }

    // Soft light: a gentle vignette around the edges.
    const v = g.createRadialGradient(SIDE_W / 2, H / 2, H * 0.35, SIDE_W / 2, H / 2, H * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = v; g.fillRect(0, 0, SIDE_W, H);
    if (!mine) { g.fillStyle = 'rgba(40,10,10,0.12)'; g.fillRect(0, 0, SIDE_W, H); }
    return c;
  }

  const boards = {};
  function board(mine) { return boards[mine] || (boards[mine] = paintSide(mine)); }

  // ---- towers -----------------------------------------------------------
  function platform(ctx, x, y) {
    ellipse(ctx, x + 3, y + 14, 18, 6, 'rgba(0,0,0,0.32)');
    ellipse(ctx, x, y + 12, 17, 6.5, '#6f6a61', '#3f3b35');
    for (let k = -2; k <= 2; k++) line(ctx, x + k * 6, y + 7, x + k * 6.6, y + 18, 'rgba(0,0,0,0.25)', 1);
    ellipse(ctx, x, y + 10, 15, 5, '#8a857b');
  }

  // Stone wall with brick courses, light on the left, shadow on the right.
  function stoneWall(ctx, x, y0, w, h, base) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x - w / 2, y0, w, h); ctx.clip();
    ctx.fillStyle = grad(ctx, x - w / 2, 0, x + w / 2, 0, base[0], base[1]);
    ctx.fillRect(x - w / 2, y0, w, h);
    let row = 0;
    for (let yy = y0 + 4.5; yy < y0 + h; yy += 4.5, row++) {
      line(ctx, x - w / 2, yy, x + w / 2, yy, 'rgba(0,0,0,0.28)', 0.8);
      for (let xx = x - w / 2 + (row % 2 ? 3 : 6); xx < x + w / 2; xx += 6) line(ctx, xx, yy - 4.5, xx, yy, 'rgba(0,0,0,0.22)', 0.7);
    }
    ctx.restore();
    ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1;
    ctx.strokeRect(x - w / 2 + 0.5, y0 + 0.5, w - 1, h - 1);
  }

  function battlements(ctx, x, y, w, col) {
    rect(ctx, x - w / 2 - 2, y, w + 4, 4, col, '#2b2b2b');
    const n = 4, bw = (w + 4) / n;
    for (let i = 0; i < n; i++) rect(ctx, x - w / 2 - 2 + i * bw + 0.5, y - 4, bw - 2, 4, col, '#2b2b2b');
  }

  function windowSlit(ctx, x, y, h, lit) {
    ctx.fillStyle = lit ? '#ffcf60' : '#1b1510';
    ctx.beginPath(); ctx.moveTo(x - 1.6, y + h); ctx.lineTo(x - 1.6, y + 1.6); ctx.arc(x, y + 1.6, 1.6, Math.PI, 0); ctx.lineTo(x + 1.6, y + h); ctx.fill();
  }

  function goldTrim(ctx, x, y, w) { rect(ctx, x - w / 2, y, w, 2, '#ffd54f', '#8a6d00', 0.5); }

  function aimAt(game, t, def) {
    let best = null, bd = Infinity;
    for (const m of game.monsters) {
      if (m.side !== t.side) continue;
      const d = Math.hypot(m.x - t.x, m.y - t.y);
      if (d < bd && d <= game.range(t) && (!def.airOnly || TD.MONSTERS[m.type].flying)) { bd = d; best = m; }
    }
    if (best) t.aim = Math.atan2(best.y - t.y, best.x - t.x);
    return t.aim === undefined ? Math.PI / 2 : t.aim;
  }

  function pennant(ctx, x, y, col, game, seed, len) {
    line(ctx, x, y, x, y - 12, '#5d4037', 1.4);
    const w = Math.sin(game.t * 5 + seed) * 1.5;
    poly(ctx, [[x + 0.5, y - 12], [x + (len || 9), y - 9.5 + w], [x + 0.5, y - 7]], col, 'rgba(0,0,0,0.4)', 0.5);
  }

  const DRAW_TOWER = {
    archer(ctx, x, y, t, game) {
      stoneWall(ctx, x, y - 16, 18, 26, ['#b3a794', '#7d7262']);
      windowSlit(ctx, x - 4, y - 10, 6, false);
      windowSlit(ctx, x + 4, y - 10, 6, false);
      rect(ctx, x - 3, y + 2, 6, 8, '#4e342e', '#2b1d14');
      battlements(ctx, x, y - 20, 18, '#a89c89');
      if (t.level >= 2) goldTrim(ctx, x, y - 16, 18);
      pennant(ctx, x + 6, y - 24, '#1e88e5', game, t.id);
      if (t.level >= 3) pennant(ctx, x - 7, y - 24, '#ffd54f', game, t.id + 2, 7);
      // An archer peeks over the wall.
      circle(ctx, x - 1, y - 25, 2.4, '#ffccbc', '#5d4037', 0.6);
      ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.arc(x - 1, y - 25.5, 2.6, Math.PI, 0); ctx.fill();
    },
    cannon(ctx, x, y, t, game, def) {
      stoneWall(ctx, x, y - 6, 28, 16, ['#948e83', '#5f5a52']);
      battlements(ctx, x, y - 10, 28, '#8a857b');
      if (t.level >= 2) goldTrim(ctx, x, y - 6, 28);
      const a = aimAt(game, t, def);
      ctx.save(); ctx.translate(x, y - 10); ctx.rotate(a);
      rect(ctx, 0, -4, 17, 8, grad(ctx, 0, -4, 0, 4, '#5a5a5a', '#1f1f1f'), '#111');
      rect(ctx, 14, -5, 4, 10, '#3d3d3d', '#111');
      if (t.level >= 3) rect(ctx, 6, -4, 2, 8, '#ffd54f');
      ctx.restore();
      circle(ctx, x, y - 10, 6, '#5d4037', '#2b1d14');
      circle(ctx, x, y - 10, 2, '#8d6e63');
      for (const [dx, dy] of [[-10, 6], [-6, 7], [-8, 3]]) circle(ctx, x + dx, y + dy, 2, '#212121');
    },
    mage(ctx, x, y, t, game, def) {
      // A slim spire with gold bands; the crystal shows the school.
      poly(ctx, [[x - 9, y + 9], [x - 6, y - 20], [x + 6, y - 20], [x + 9, y + 9]], grad(ctx, x - 9, 0, x + 9, 0, '#7a63ad', '#3d2d63'), '#1d1530');
      for (const yy of [y - 2, y - 14]) line(ctx, x - 7.5 + (y - yy) * 0.1, yy, x + 7.5 - (y - yy) * 0.1, yy, '#ffd54f', 1.2);
      windowSlit(ctx, x, y - 10, 6, true);
      rect(ctx, x - 2.5, y + 2, 5, 7, '#2a1d3d');
      poly(ctx, [[x - 9, y - 19], [x, y - 36], [x + 9, y - 19]], grad(ctx, x - 9, 0, x + 9, 0, '#55409a', '#251a40'), '#120c20');
      for (const k of [-1, 1]) line(ctx, x, y - 36, x + k * 9, y - 19, 'rgba(255,255,255,0.15)', 0.8);
      const pulse = 0.6 + 0.4 * Math.sin(game.t * 4 + t.id);
      ctx.save(); ctx.globalAlpha *= 0.4 * pulse; circle(ctx, x, y - 41, 10, def.color); ctx.restore();
      if (t.school === 'fire') {
        const f = Math.sin(game.t * 12 + t.id) * 1.5;
        poly(ctx, [[x, y - 50 + f], [x - 6, y - 40], [x, y - 35], [x + 6, y - 40]], '#ff5722');
        poly(ctx, [[x, y - 46 + f], [x - 3, y - 39], [x + 3, y - 39]], '#ffeb3b');
      } else if (t.school === 'frost') {
        poly(ctx, [[x, y - 50], [x - 5, y - 41], [x, y - 34], [x + 5, y - 41]], '#b2ebf2', '#26c6da');
        line(ctx, x, y - 50, x, y - 34, 'rgba(255,255,255,0.6)', 0.8);
        for (const d of [-1, 1]) poly(ctx, [[x + d * 5, y - 41], [x + d * 9, y - 44], [x + d * 6, y - 38]], '#e0f7fa', '#26c6da', 0.6);
      } else if (t.school === 'arcane') {
        circle(ctx, x, y - 41, 5, def.color, '#ffffff', 1);
        ctx.save(); ctx.translate(x, y - 41); ctx.rotate(game.t * 2);
        ctx.strokeStyle = 'rgba(234,128,252,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, 9, 3, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      } else {
        circle(ctx, x, y - 41, 4.5, def.color, '#ffffff', 1);
        circle(ctx, x - 1.5, y - 42.5, 1.3, 'rgba(255,255,255,0.8)');
      }
      if (t.level >= 3) for (const d of [-1, 1]) circle(ctx, x + d * 9, y - 19, 1.8, '#ffd54f');
    },
    sky(ctx, x, y, t, game, def) {
      // Timber platform with a turning ballista.
      rect(ctx, x - 14, y - 2, 28, 11, grad(ctx, 0, y - 2, 0, y + 9, '#8d6e63', '#5d4037'), '#3e2723');
      for (const k of [-7, 0, 7]) line(ctx, x + k, y - 2, x + k, y + 9, 'rgba(0,0,0,0.3)', 0.8);
      for (const k of [-12, 12]) line(ctx, x + k, y + 9, x + k * 0.8, y - 2, '#4e342e', 2);
      if (t.level >= 2) goldTrim(ctx, x, y - 3, 28);
      const a = aimAt(game, t, def);
      ctx.save(); ctx.translate(x, y - 6); ctx.rotate(a);
      rect(ctx, -7, -2.5, 22, 5, '#a1887f', '#4e342e');
      ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(3, 0, 12, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(3, 0, 12, -1.25, 1.25); ctx.stroke();
      line(ctx, 3 + 12 * Math.cos(-1.25), 12 * Math.sin(-1.25), -6, 0, '#eeeeee', 0.8);
      line(ctx, 3 + 12 * Math.cos(1.25), 12 * Math.sin(1.25), -6, 0, '#eeeeee', 0.8);
      line(ctx, -6, 0, 15, 0, '#cfd8dc', 1.4);
      poly(ctx, [[18, 0], [13, -3], [13, 3]], t.level >= 3 ? '#ffd54f' : '#b0bec5', '#455a64', 0.5);
      ctx.restore();
    },
    lightning(ctx, x, y, t, game) {
      poly(ctx, [[x - 8, y + 9], [x - 5, y - 26], [x + 5, y - 26], [x + 8, y + 9]], grad(ctx, x - 8, 0, x + 8, 0, '#78909c', '#37474f'), '#1c2529');
      poly(ctx, [[x - 5, y - 26], [x, y - 34], [x + 5, y - 26]], '#90a4ae', '#1c2529');
      // Glowing runes up the face.
      const glow = 0.5 + 0.5 * Math.sin(game.t * 6 + t.id);
      ctx.save(); ctx.globalAlpha *= 0.5 + 0.5 * glow;
      ctx.strokeStyle = '#fff176'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - 1, y + 2); ctx.lineTo(x + 2, y - 6); ctx.lineTo(x - 2, y - 10); ctx.lineTo(x + 1, y - 20); ctx.stroke();
      ctx.restore();
      for (const d of [-1, 1]) { line(ctx, x + d * 7, y - 6, x + d * 12, y - 14, '#b0bec5', 1.5); circle(ctx, x + d * 12, y - 15, 1.8, '#fff59d'); }
      if (t.level >= 2) goldTrim(ctx, x, y + 2, 15);
      if (Math.sin(game.t * 9 + t.id * 3) > 0.2) {
        const j = (k) => Math.sin(game.t * 31 + k + t.id) * 4;
        ctx.strokeStyle = 'rgba(255,241,118,0.9)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x + j(1), y - 39); ctx.lineTo(x - j(2), y - 44); ctx.stroke();
      }
      if (t.level >= 3) circle(ctx, x, y - 35, 2.5, '#ffffff', '#fff176', 1);
    },
    banner(ctx, x, y, t, game) {
      rect(ctx, x - 10, y + 2, 20, 8, grad(ctx, 0, y + 2, 0, y + 10, '#8d6e63', '#4e342e'), '#3e2723');
      for (const d of [-1, 1]) line(ctx, x - 4, y + 2, x - 4 + d * 8, y + 9, '#3e2723', 1.5);
      line(ctx, x - 4, y + 4, x - 4, y - 38, '#4e342e', 2.8);
      line(ctx, x - 4.6, y + 4, x - 4.6, y - 38, '#795548', 1);
      line(ctx, x - 9, y - 33, x + 1, y - 33, '#5d4037', 1.8);
      circle(ctx, x - 4, y - 39, 2.4, '#ffd54f', '#8a6d00', 0.6);
      // The flag ripples in the wind.
      const w = (k) => Math.sin(game.t * 5 + t.id + k) * 2;
      poly(ctx, [[x - 3, y - 35], [x + 8, y - 34 + w(0)], [x + 17, y - 33 + w(1)], [x + 14, y - 24 + w(2)], [x + 17, y - 15 + w(3)], [x + 7, y - 16 + w(1)], [x - 3, y - 17]], '#c62828', '#7f0000');
      line(ctx, x - 3, y - 33, x - 3, y - 18, 'rgba(255,255,255,0.15)', 2);
      poly(ctx, [[x + 2, y - 31 + w(0) * 0.5], [x + 9, y - 26 + w(1) * 0.5], [x + 2, y - 21 + w(0) * 0.5]], '#ffd54f', '#8a6d00', 0.5);
      if (t.level >= 2) line(ctx, x - 3, y - 17, x + 17, y - 15 + w(3), '#ffd54f', 1.2);
      if (t.level >= 3) for (const d of [-1, 1]) pennant(ctx, x - 4 + d * 10, y + 3, '#ffd54f', game, t.id + d, 6);
    },
    slayer(ctx, x, y, t, game) {
      // A dark timber hunting lodge with a trophy skull and crossed blades.
      const prey = t.prey ? TD.PREY_COLORS[t.prey] : '#9e9e9e';
      stoneWall(ctx, x, y - 4, 22, 14, ['#6d5f52', '#433a31']);
      poly(ctx, [[x - 14, y - 4], [x, y - 22], [x + 14, y - 4]], grad(ctx, 0, y - 22, 0, y - 4, '#5d4037', '#3e2723'), '#1b120d');
      for (const k of [-6, 0, 6]) line(ctx, x + k * 0.9, y - 5, x + k * 0.3, y - 18, 'rgba(0,0,0,0.3)', 0.8);
      rect(ctx, x - 3, y + 2, 6, 8, '#2b1d14', '#120c08');
      // Crossed blades over the door.
      line(ctx, x - 9, y - 1, x + 9, y - 15, '#cfd8dc', 1.6);
      line(ctx, x + 9, y - 1, x - 9, y - 15, '#cfd8dc', 1.6);
      circle(ctx, x - 9, y - 1, 1.4, '#6d4c41'); circle(ctx, x + 9, y - 1, 1.4, '#6d4c41');
      // Trophy skull with horns at the peak.
      ellipse(ctx, x, y - 21, 3.6, 3, '#eeeeee', '#616161', 0.6);
      circle(ctx, x - 1.3, y - 21.4, 0.8, '#212121'); circle(ctx, x + 1.3, y - 21.4, 0.8, '#212121');
      for (const d of [-1, 1]) {
        ctx.strokeStyle = '#d7ccc8'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x + d * 3, y - 22); ctx.quadraticCurveTo(x + d * 9, y - 25, x + d * 8, y - 31); ctx.stroke();
      }
      // Its eyes glow in the colour of its prey once one is chosen.
      if (t.prey) {
        const pulse = 0.5 + 0.5 * Math.sin(game.t * 5 + t.id);
        ctx.save(); ctx.globalAlpha *= 0.4 + 0.4 * pulse; circle(ctx, x, y - 21, 6, prey); ctx.restore();
        circle(ctx, x - 1.3, y - 21.4, 0.8, prey); circle(ctx, x + 1.3, y - 21.4, 0.8, prey);
      }
      if (t.level >= 2) goldTrim(ctx, x, y - 5, 22);
      pennant(ctx, x + 11, y - 8, prey, game, t.id);
      if (t.level >= 3) pennant(ctx, x - 11, y - 8, '#ffd54f', game, t.id + 2, 7);
    },
    mine(ctx, x, y, t) {
      poly(ctx, [[x - 17, y + 10], [x - 10, y - 12], [x + 2, y - 16], [x + 10, y - 12], [x + 17, y + 10]], grad(ctx, 0, y - 16, 0, y + 10, '#9a8b74', '#5e523f'), '#3e3528');
      for (const [dx, dy] of [[-8, -4], [6, -8], [10, 2], [-12, 4]]) ellipse(ctx, x + dx, y + dy, 2.5, 1.5, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = '#140f0b';
      ctx.beginPath(); ctx.moveTo(x - 6, y + 10); ctx.lineTo(x - 6, y); ctx.arc(x, y, 6, Math.PI, 0); ctx.lineTo(x + 6, y + 10); ctx.fill();
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x - 7.5, y + 10); ctx.lineTo(x - 7.5, y - 5); ctx.lineTo(x + 7.5, y - 5); ctx.lineTo(x + 7.5, y + 10); ctx.stroke();
      circle(ctx, x - 9, y - 7, 1.6, '#ffb300');
      ctx.save(); ctx.globalAlpha *= 0.4; circle(ctx, x - 9, y - 7, 4, '#ffcc80'); ctx.restore();
      // Rails and a cart full of gold.
      line(ctx, x - 2, y + 10, x + 10, y + 14, '#5d4037', 1);
      line(ctx, x + 2, y + 10, x + 14, y + 13, '#5d4037', 1);
      poly(ctx, [[x + 8, y + 3], [x + 18, y + 3], [x + 16, y + 10], [x + 10, y + 10]], '#6d4c41', '#3e2723');
      for (const [dx, dy, c] of [[11, 2, '#ffd54f'], [14, 1, '#ffca28'], [16.5, 2.2, '#ffe082'], [12.5, -0.5, '#fff176']]) circle(ctx, x + dx, y + dy, 2, c, '#8a6d00', 0.4);
      circle(ctx, x + 11, y + 10.5, 1.4, '#333'); circle(ctx, x + 15.5, y + 10.5, 1.4, '#333');
      if (t.level >= 2) circle(ctx, x - 13, y + 7, 2, '#ffd54f', '#8a6d00', 0.4);
      if (t.level >= 3) { circle(ctx, x - 10, y + 8, 2, '#ffca28', '#8a6d00', 0.4); circle(ctx, x - 15, y + 9, 1.6, '#fff176'); }
    },
  };

  function star(ctx, sx, sy) {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 1.5 : 3.6;
      pts.push([sx + rr * Math.cos(a), sy + rr * Math.sin(a)]);
    }
    poly(ctx, pts, '#ffd54f', '#7a5c00', 0.6);
  }

  function tower(ctx, game, t, def) {
    platform(ctx, t.x, t.y);
    (DRAW_TOWER[t.type] || DRAW_TOWER.archer)(ctx, t.x, t.y, t, game, def);
    for (let i = 0; i < t.level; i++) star(ctx, t.x - (t.level - 1) * 5 + i * 10, t.y + 17);
    // A small spark circles towers boosted by a War Banner.
    if (t.haste > 1 && t.type !== 'banner') {
      const a = game.t * 3 + t.id;
      circle(ctx, t.x + Math.cos(a) * 12, t.y - 8 + Math.sin(a) * 4, 1.4, '#ff8a80');
    }
  }

  // ---- monsters ---------------------------------------------------------
  function shadow(ctx, x, y, r, high) {
    ellipse(ctx, x, y + (high ? 15 : r * 0.85), r, r * 0.35, 'rgba(0,0,0,0.3)');
  }

  // A small person: legs, body with shading, arm, head with an eye, then gear.
  function humanoid(ctx, x, y, s, o, step, face) {
    const lg = Math.sin(step) * 2.2 * s;
    const sw = Math.sin(step) * 1.5 * s;
    line(ctx, x - 2 * s, y + 3 * s, x - 2 * s + lg, y + 8.5 * s, o.legs || '#3e2723', 2.2 * s);
    line(ctx, x + 2 * s, y + 3 * s, x + 2 * s - lg, y + 8.5 * s, o.legs || '#3e2723', 2.2 * s);
    ellipse(ctx, x - 2 * s + lg, y + 9 * s, 1.6 * s, 0.9 * s, '#2b1d14');
    ellipse(ctx, x + 2 * s - lg, y + 9 * s, 1.6 * s, 0.9 * s, '#2b1d14');
    line(ctx, x - face * 3.5 * s, y - 1.5 * s, x - face * 5 * s - sw, y + 3 * s, o.skin, 1.8 * s);
    ellipse(ctx, x, y, 4.7 * s, 5.7 * s, grad(ctx, x - 4 * s, 0, x + 4 * s, 0, o.body[0], o.body[1]), 'rgba(0,0,0,0.6)', 0.8);
    if (o.belt) line(ctx, x - 4.5 * s, y + 1.5 * s, x + 4.5 * s, y + 1.5 * s, o.belt, 1.2 * s);
    if (o.chest) o.chest(ctx, x, y, s, face);
    circle(ctx, x, y - 7.8 * s, 3.3 * s, o.skin, 'rgba(0,0,0,0.6)', 0.8);
    circle(ctx, x + face * 1.7 * s, y - 8 * s, 0.6 * s, o.eye || '#1a1a1a');
    if (o.tusk) poly(ctx, [[x + face * 1.8 * s, y - 6.2 * s], [x + face * 2.6 * s, y - 7.6 * s], [x + face * 2.8 * s, y - 6 * s]], '#fffde7');
    if (o.head) o.head(ctx, x, y - 7.8 * s, s, face);
    if (o.weapon) o.weapon(ctx, x + face * 5 * s, y, s, face);
  }

  const helmet = (col, plume) => (ctx, x, y, s, f) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - 0.5 * s, 3.6 * s, Math.PI, 0); ctx.fill();
    line(ctx, x - 3.6 * s, y - 0.4 * s, x + 3.6 * s, y - 0.4 * s, 'rgba(0,0,0,0.5)', 0.8);
    if (plume) poly(ctx, [[x, y - 4 * s], [x - f * 4 * s, y - 6 * s], [x - f * 2 * s, y - 2.5 * s]], plume);
  };
  const hood = (col) => (ctx, x, y, s) => poly(ctx, [[x - 3.9 * s, y + 1.2 * s], [x, y - 6.5 * s], [x + 3.9 * s, y + 1.2 * s]], col, 'rgba(0,0,0,0.4)', 0.6);
  const strawHat = (ctx, x, y, s) => { ellipse(ctx, x, y - 2 * s, 5 * s, 1.4 * s, '#e6c96e', '#8d6e1d', 0.5); ctx.fillStyle = '#e6c96e'; ctx.beginPath(); ctx.arc(x, y - 2 * s, 2.6 * s, Math.PI, 0); ctx.fill(); };
  const stick = (col, len, tip) => (ctx, x, y, s, f) => {
    line(ctx, x, y + 4 * s, x + f * 1 * s, y - len * s, col, 1.6 * s);
    if (tip) tip(ctx, x + f * 1 * s, y - len * s, s, f);
  };
  const fork = (ctx, x, y, s) => { ctx.strokeStyle = '#9e9e9e'; ctx.lineWidth = 0.9 * s; ctx.beginPath(); for (const d of [-1.6, 0, 1.6]) { ctx.moveTo(x + d * s, y); ctx.lineTo(x + d * s, y - 3.5 * s); } ctx.moveTo(x - 1.6 * s, y); ctx.lineTo(x + 1.6 * s, y); ctx.stroke(); };
  const axe = (ctx, x, y, s, f) => { poly(ctx, [[x, y - 1 * s], [x + f * 4.5 * s, y - 3 * s], [x + f * 5 * s, y + 1 * s], [x + f * 4.5 * s, y + 3.5 * s], [x, y + 1.5 * s]], grad(ctx, x, y - 3 * s, x, y + 3 * s, '#eceff1', '#78909c'), '#37474f', 0.6); };
  const sword = (ctx, x, y, s, f) => { line(ctx, x, y + 2 * s, x + f * 2 * s, y - 7 * s, '#cfd8dc', 1.3 * s); line(ctx, x - 1.5 * s, y + 1.5 * s, x + 1.5 * s, y + 1.8 * s, '#8d6e63', 1 * s); };
  const shieldOn = (col, emblem) => (ctx, x, y, s, f) => {
    const sx = x + f * 3.5 * s;
    poly(ctx, [[sx - 2.6 * s, y - 3 * s], [sx + 2.6 * s, y - 3 * s], [sx + 2.6 * s, y + 2 * s], [sx, y + 4.5 * s], [sx - 2.6 * s, y + 2 * s]], col, '#263238', 0.7);
    if (emblem) poly(ctx, [[sx, y - 2 * s], [sx + 1.3 * s, y], [sx, y + 2.5 * s], [sx - 1.3 * s, y]], emblem);
  };
  const bow = (ctx, x, y, s, f) => {
    ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.arc(x - f * 2 * s, y - 1 * s, 5.5 * s, f > 0 ? -1.2 : Math.PI - 1.2, f > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke();
    const ex = x - f * 2 * s + f * 5.5 * s * Math.cos(1.2), ey = 5.5 * s * Math.sin(1.2);
    line(ctx, ex, y - 1 * s - ey, ex, y - 1 * s + ey, '#eeeeee', 0.5);
  };
  const quiver = (ctx, x, y, s, f) => { rect(ctx, x - f * 4 * s - 1.2 * s, y - 5 * s, 2.4 * s, 7 * s, '#5d4037'); for (const k of [-0.8, 0.8]) line(ctx, x - f * 4 * s + k * s, y - 5 * s, x - f * 4 * s + k * s, y - 7 * s, '#eeeeee', 0.7); };
  const plateChest = (ctx, x, y, s) => { line(ctx, x, y - 4 * s, x, y + 3 * s, 'rgba(255,255,255,0.35)', 0.8 * s); ellipse(ctx, x - 1.5 * s, y - 2 * s, 1.5 * s, 2 * s, 'rgba(255,255,255,0.2)'); };

  function wings(ctx, x, y, span, col, edge, flap, ribs) {
    const up = Math.sin(flap) * span * 0.45;
    for (const d of [-1, 1]) {
      const p = [[x, y], [x + d * span * 0.55, y - span * 0.28 - up], [x + d * span, y - up * 0.6], [x + d * span * 0.8, y + span * 0.1], [x + d * span * 0.6, y + span * 0.05], [x + d * span * 0.4, y + span * 0.18]];
      poly(ctx, p, col, edge, 1);
      if (ribs) for (const k of [1, 2, 3]) line(ctx, x, y, p[k][0], p[k][1], edge, 0.6);
    }
  }

  const DRAW_MONSTER = {
    peasant(ctx, x, y, st, f) {
      humanoid(ctx, x, y, 0.95, { body: ['#a1887f', '#6d4c41'], skin: '#ffccbc', belt: '#4e342e', head: strawHat, weapon: stick('#795548', 10, fork) }, st, f);
    },
    footman(ctx, x, y, st, f) {
      humanoid(ctx, x, y, 1.05, { body: ['#90a4ae', '#455a64'], skin: '#ffccbc', legs: '#37474f', chest: (c, xx, yy, s, ff) => { plateChest(c, xx, yy, s); shieldOn('#1e63b5', '#ffd54f')(c, xx, yy, s, ff); }, head: helmet('#b0bec5', '#1e88e5'), weapon: sword }, st, f);
    },
    grunt(ctx, x, y, st, f) {
      humanoid(ctx, x, y, 1.3, { body: ['#795548', '#4e342e'], skin: '#7cb342', legs: '#3e2723', belt: '#212121', tusk: true, eye: '#d50000',
        chest: (c, xx, yy, s) => { for (const d of [-1, 1]) circle(c, xx + d * 4 * s, yy - 4 * s, 1.8 * s, '#9e9e9e', '#424242', 0.5); }, head: helmet('#424242'), weapon: stick('#5d4037', 7, axe) }, st, f);
    },
    archer(ctx, x, y, st, f) {
      humanoid(ctx, x, y, 1.05, { body: ['#43a047', '#1b5e20'], skin: '#ffccbc', belt: '#5d4037', chest: quiver, head: hood('#ef6c00'), weapon: bow }, st, f);
    },
    ogre(ctx, x, y, st, f) {
      humanoid(ctx, x, y, 1.75, { body: ['#a1887f', '#5d4037'], skin: '#c5a880', legs: '#4e342e', belt: '#3e2723', tusk: true,
        chest: (c, xx, yy, s) => { rect(c, xx - 3 * s, yy - 1 * s, 6 * s, 4 * s, '#757575', '#424242'); circle(c, xx, yy + 1 * s, 0.8 * s, '#bdbdbd'); },
        weapon: (c, wx, wy, s, ff) => { line(c, wx, wy + 2 * s, wx + ff * 3 * s, wy - 8 * s, '#5d4037', 2.6 * s); circle(c, wx + ff * 3 * s, wy - 8.5 * s, 2.6 * s, '#6d4c41', '#3e2723', 0.6); for (const k of [-1, 1]) circle(c, wx + ff * 3 * s + k * 2.2 * s, wy - 9 * s, 0.6 * s, '#cfd8dc'); } }, st * 0.7, f);
    },
    wolf(ctx, x, y, st, f) {
      const b = Math.sin(st * 1.5) * 1.5;
      for (const k of [-6, -3, 3, 6]) line(ctx, x + k, y + 3, x + k + Math.sin(st * 1.5 + k) * 2.5, y + 9.5, '#4e342e', 2.4);
      ellipse(ctx, x, y + 1 + b, 11, 5.5, grad(ctx, 0, y - 4, 0, y + 6, '#8d6e63', '#4e342e'), '#2b1d14', 0.8);
      for (let k = -6; k <= 4; k += 3) line(ctx, x + k, y - 3 + b, x + k - f * 2, y - 5 + b, '#5d4037', 0.8);
      poly(ctx, [[x + f * 8, y - 4 + b], [x + f * 17, y - 1 + b], [x + f * 16, y + 2 + b], [x + f * 9, y + 3 + b]], '#795548', '#2b1d14', 0.6);
      poly(ctx, [[x + f * 9, y - 4 + b], [x + f * 11, y - 10 + b], [x + f * 13, y - 3 + b]], '#5d4037');
      circle(ctx, x + f * 13, y - 2 + b, 0.9, '#ffeb3b');
      poly(ctx, [[x - f * 10, y + b], [x - f * 17, y - 6 + b], [x - f * 12, y + 2 + b]], '#795548');
      humanoid(ctx, x - f * 1, y - 8 + b, 0.85, { body: ['#558b2f', '#33691e'], skin: '#7cb342', tusk: true, head: helmet('#424242'), weapon: stick('#5d4037', 7, axe) }, 0, f);
    },
    bat(ctx, x, y, st) {
      wings(ctx, x, y, 15, '#4a2c6b', '#22122f', st * 3, true);
      ellipse(ctx, x, y, 4.5, 5, grad(ctx, x, y - 5, x, y + 5, '#7e57c2', '#311b4f'), '#22122f');
      poly(ctx, [[x - 3, y - 3], [x - 2.5, y - 8], [x - 0.5, y - 3.5]], '#5e3a87');
      poly(ctx, [[x + 3, y - 3], [x + 2.5, y - 8], [x + 0.5, y - 3.5]], '#5e3a87');
      circle(ctx, x - 1.6, y - 0.8, 1, '#ff5252'); circle(ctx, x + 1.6, y - 0.8, 1, '#ff5252');
      poly(ctx, [[x - 1, y + 2], [x - 0.5, y + 3.5], [x, y + 2]], '#ffffff');
      poly(ctx, [[x + 1, y + 2], [x + 0.5, y + 3.5], [x, y + 2]], '#ffffff');
    },
    gryphon(ctx, x, y, st, f) {
      wings(ctx, x, y - 3, 23, '#e0b23a', '#6d4c00', st * 2, true);
      ellipse(ctx, x, y + 2, 10, 6.5, grad(ctx, 0, y - 4, 0, y + 8, '#d7a63a', '#8d6416'), '#5d3f00', 0.8);
      for (const k of [-5, -1, 3]) line(ctx, x + k, y + 6, x + k - 1, y + 10, '#6d4c00', 1.6);
      circle(ctx, x + f * 9, y - 4, 5, '#fafafa', '#9e9e9e', 0.8);
      poly(ctx, [[x + f * 13, y - 5.5], [x + f * 18, y - 3], [x + f * 13, y - 1.5]], '#ffb300', '#8a5a00', 0.6);
      circle(ctx, x + f * 10.5, y - 5, 0.9, '#1a1a1a');
      poly(ctx, [[x + f * 6, y - 7], [x + f * 5, y - 11], [x + f * 8, y - 8]], '#fafafa');
      ctx.strokeStyle = '#8d6416'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - f * 9, y + 2); ctx.quadraticCurveTo(x - f * 15, y + 2, x - f * 16, y + 7); ctx.stroke();
      circle(ctx, x - f * 16, y + 8, 1.8, '#6d4c00');
    },
    necro(ctx, x, y, st, f, game) {
      const glow = 0.5 + 0.5 * Math.sin(game.t * 3);
      ctx.save(); ctx.globalAlpha *= 0.08 + 0.1 * glow; circle(ctx, x, y, 16, '#76ff03'); ctx.restore();
      poly(ctx, [[x - 8, y + 10], [x - 4, y - 5], [x + 4, y - 5], [x + 8, y + 10]], grad(ctx, x - 8, 0, x + 8, 0, '#4a2c6b', '#1a0f29'), '#0d0714');
      for (const k of [-4, 0, 4]) line(ctx, x + k * 0.6, y - 3, x + k, y + 10, 'rgba(118,255,3,0.25)', 0.8);
      circle(ctx, x, y - 8, 4, '#eeeeee', '#616161', 0.7);
      circle(ctx, x - 1.4, y - 8.5, 1, '#76ff03'); circle(ctx, x + 1.4, y - 8.5, 1, '#76ff03');
      line(ctx, x - 1.5, y - 6, x + 1.5, y - 6, '#616161', 0.6);
      poly(ctx, [[x - 5.5, y - 5.5], [x, y - 16], [x + 5.5, y - 5.5], [x + 3.5, y - 9], [x - 3.5, y - 9]], '#3c2363', '#120a1f', 0.6);
      line(ctx, x + f * 7, y + 10, x + f * 7, y - 15, '#4e342e', 1.6);
      circle(ctx, x + f * 7, y - 16, 3, '#eeeeee', '#616161', 0.6);
      ctx.save(); ctx.globalAlpha *= 0.5 + 0.5 * glow; circle(ctx, x + f * 7, y - 16, 5, 'rgba(118,255,3,0.35)'); ctx.restore();
    },
    dragon(ctx, x, y, st, f) {
      wings(ctx, x, y - 5, 36, '#b71c1c', '#4a0000', st * 1.4, true);
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(x - f * 12, y + 3); ctx.quadraticCurveTo(x - f * 24, y + 4 + Math.sin(st) * 4, x - f * 29, y - 2); ctx.stroke();
      poly(ctx, [[x - f * 28, y - 2], [x - f * 34, y - 7], [x - f * 31, y + 2]], '#8e0000');
      ellipse(ctx, x, y + 2, 15, 8.5, grad(ctx, 0, y - 6, 0, y + 10, '#e53935', '#7f0000'), '#4a0000', 1);
      ellipse(ctx, x, y + 5, 10, 3.5, '#ffab91');
      for (let k = -8; k <= 6; k += 4) poly(ctx, [[x + k, y - 6], [x + k + 2, y - 10], [x + k + 4, y - 6]], '#ffcc80');
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x + f * 10, y - 2); ctx.lineTo(x + f * 17, y - 10); ctx.stroke();
      ellipse(ctx, x + f * 21, y - 11, 7, 4.5, '#d32f2f', '#4a0000', 0.8);
      poly(ctx, [[x + f * 19, y - 14], [x + f * 15, y - 21], [x + f * 21, y - 15]], '#ffcc80', '#8d6e63', 0.5);
      poly(ctx, [[x + f * 22, y - 14], [x + f * 20, y - 20], [x + f * 24, y - 14.5]], '#ffcc80', '#8d6e63', 0.5);
      circle(ctx, x + f * 22, y - 12, 1.3, '#ffeb3b');
      circle(ctx, x + f * 27, y - 10, 0.8, '#3e0000');
      if (Math.sin(st * 0.7) > 0.6) {
        // An occasional puff of fire.
        poly(ctx, [[x + f * 28, y - 10], [x + f * 38, y - 14], [x + f * 36, y - 9], [x + f * 40, y - 6], [x + f * 29, y - 8]], 'rgba(255,152,0,0.85)');
        poly(ctx, [[x + f * 28, y - 9.5], [x + f * 34, y - 11], [x + f * 33, y - 8.5]], 'rgba(255,235,59,0.9)');
      }
    },
  };

  function monster(ctx, game, m, def) {
    // Face the way the monster is walking.
    if (m.lastX !== undefined && Math.abs(m.x - m.lastX) > 0.05) m.face = m.x > m.lastX ? 1 : -1;
    m.lastX = m.x;
    const face = m.face || 1;
    const st = game.t * (def.speed / 6) + m.id;
    const y = def.flying ? m.y - 7 + Math.sin(game.t * 3 + m.id) * 2 : m.y;
    shadow(ctx, m.x, m.y, def.size * (def.flying ? 0.9 : 0.8), def.flying);
    (DRAW_MONSTER[m.type] || DRAW_MONSTER.peasant)(ctx, m.x, y, st, face, game);
  }

  // ---- attacks and hits ---------------------------------------------------
  function shot(ctx, e, game) {
    const p = Math.max(0, Math.min(1, (game.t - e.born) / ((e.until - e.born) || 0.1)));
    const x = e.x1 + (e.x2 - e.x1) * p, y = e.y1 + (e.y2 - e.y1) * p;
    const a = Math.atan2(e.y2 - e.y1, e.x2 - e.x1);
    const s = e.style;
    if (s === 'archer' || s === 'sky') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      const len = s === 'sky' ? 14 : 9;
      line(ctx, -len, 0, 0, 0, s === 'sky' ? '#8d6e63' : '#a1887f', s === 'sky' ? 2 : 1.2);
      poly(ctx, [[2.5, 0], [-1.5, -2], [-1.5, 2]], '#cfd8dc');
      poly(ctx, [[-len, 0], [-len - 3, -2], [-len + 1, 0], [-len - 3, 2]], '#eeeeee');
      ctx.restore();
    } else if (s === 'cannon') {
      // Cannonballs fly in an arc.
      const lift = Math.sin(p * Math.PI) * 26;
      ellipse(ctx, x, y + 2, 3.5, 1.5, 'rgba(0,0,0,0.3)');
      circle(ctx, x, y - lift, 3.5, '#212121', '#000', 0.6);
      circle(ctx, x - 1, y - lift - 1, 1, '#757575');
    } else if (s === 'lightning') {
      ctx.strokeStyle = 'rgba(255,241,118,0.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x1, e.y1);
      for (let k = 1; k < 6; k++) {
        const q = k / 6, j = Math.sin(e.born * 97 + k * 13) * 6;
        ctx.lineTo(e.x1 + (e.x2 - e.x1) * q - Math.sin(a) * j, e.y1 + (e.y2 - e.y1) * q + Math.cos(a) * j);
      }
      ctx.lineTo(e.x2, e.y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.8; ctx.stroke();
    } else if (s === 'frost') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      poly(ctx, [[5, 0], [0, -2.5], [-6, 0], [0, 2.5]], '#e0f7fa', '#26c6da', 0.8);
      ctx.restore();
    } else if (s === 'slayer') {
      // A spinning throwing axe.
      ctx.save(); ctx.translate(x, y); ctx.rotate(game.t * 25);
      line(ctx, -4, 0, 4, 0, '#6d4c41', 1.4);
      poly(ctx, [[3, -1], [6, -4], [7, 0], [6, 4], [3, 1]], '#cfd8dc', '#455a64', 0.6);
      ctx.restore();
    } else if (s === 'fire') {
      ctx.save(); ctx.globalAlpha *= 0.5; circle(ctx, x - Math.cos(a) * 4, y - Math.sin(a) * 4, 3, '#ff9800'); ctx.restore();
      circle(ctx, x, y, 3, '#ff5722'); circle(ctx, x, y, 1.6, '#ffeb3b');
    } else {
      // Mage and Arcane bolts: a glowing orb with a short trail.
      const big = s === 'arcane' ? 1.6 : 1;
      ctx.save(); ctx.globalAlpha *= 0.4; circle(ctx, x, y, 6 * big, e.color); ctx.restore();
      line(ctx, x - Math.cos(a) * 8 * big, y - Math.sin(a) * 8 * big, x, y, e.color, 2 * big);
      circle(ctx, x, y, 2.6 * big, '#ffffff');
    }
  }

  function poof(ctx, e, game) {
    const p = (game.t - e.born) / (e.until - e.born);
    const r = rng(e.seed * 7 + 3);
    ctx.save();
    ctx.globalAlpha *= Math.max(0, 1 - p);
    for (let k = 0; k < 7; k++) {
      const a = r() * TAU, d = (4 + r() * e.size) * p * 1.6;
      circle(ctx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.7 - p * 6, (1.5 + r() * 2.5) * (1 - p * 0.5), k % 2 ? 'rgba(200,200,200,0.9)' : e.color);
    }
    ctx.restore();
  }

  function blast(ctx, e, game) {
    if (game.t < e.born) return; // waits for the cannonball to land
    const p = (game.t - e.born) / (e.until - e.born);
    ctx.save();
    ctx.globalAlpha *= Math.max(0, 1 - p);
    circle(ctx, e.x, e.y, e.r * (0.4 + 0.6 * p), 'rgba(255,152,0,0.25)', 'rgba(255,193,7,0.8)', 2);
    circle(ctx, e.x, e.y, e.r * 0.3 * (1 - p), 'rgba(255,235,59,0.7)');
    ctx.restore();
  }

  TD.Art = { board, tower, monster, shot, poof, blast };
})(globalThis.TD = globalThis.TD || {});
