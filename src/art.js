// Original artwork, drawn in code: no image files or outside assets.
// A classic high-fantasy look: grass, dirt roads, stone towers, little warriors.
(function (TD) {
  'use strict';
  const { SIDE_W, H, PATHS, RULES } = TD;
  const TAU = Math.PI * 2;

  function rng(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
  }

  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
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

  function rect(ctx, x, y, w, h, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  }

  // ---- the board: painted once per side, then copied every frame ----
  function nearPath(x, y, pad) {
    for (const pts of PATHS) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const dx = bx - ax, dy = by - ay;
        let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
        t = Math.max(0, Math.min(1, t));
        if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < RULES.pathWidth / 2 + pad) return true;
      }
    }
    return false;
  }

  function tree(ctx, x, y, s) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 3, 9 * s, 4 * s, 0, 0, TAU); ctx.fill();
    rect(ctx, x - 2 * s, y - 6 * s, 4 * s, 7 * s, '#5d4037');
    poly(ctx, [[x, y - 26 * s], [x - 10 * s, y - 6 * s], [x + 10 * s, y - 6 * s]], '#2e5d32');
    poly(ctx, [[x, y - 32 * s], [x - 8 * s, y - 14 * s], [x + 8 * s, y - 14 * s]], '#3b7a3f');
    poly(ctx, [[x, y - 32 * s], [x, y - 14 * s], [x + 8 * s, y - 14 * s]], '#2f6a34');
  }

  function rock(ctx, x, y, s) {
    poly(ctx, [[x - 7 * s, y + 3 * s], [x - 5 * s, y - 4 * s], [x + 1 * s, y - 6 * s], [x + 7 * s, y - 2 * s], [x + 6 * s, y + 4 * s]], '#7d7d7d', '#4a4a4a');
    poly(ctx, [[x - 5 * s, y - 4 * s], [x + 1 * s, y - 6 * s], [x + 2 * s, y - 1 * s], [x - 3 * s, y]], '#9e9e9e');
  }

  function paintSide(mine) {
    const c = document.createElement('canvas');
    c.width = SIDE_W; c.height = H;
    const g = c.getContext('2d');
    const r = rng(mine ? 7 : 11);

    // Grass with soft patches and blades.
    g.fillStyle = '#3f6b2c';
    g.fillRect(0, 0, SIDE_W, H);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(90,140,60,0.18)' : 'rgba(30,60,20,0.18)';
      g.beginPath(); g.ellipse(r() * SIDE_W, r() * H, 20 + r() * 50, 12 + r() * 30, r() * 3, 0, TAU); g.fill();
    }
    for (let i = 0; i < 1400; i++) {
      const x = r() * SIDE_W, y = r() * H;
      g.strokeStyle = r() < 0.5 ? '#558b3a' : '#2f5420';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 3); g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      const x = r() * SIDE_W, y = r() * H;
      if (nearPath(x, y, 4)) continue;
      circle(g, x, y, 1.6, ['#fff59d', '#f48fb1', '#e1f5fe', '#ffcc80'][Math.floor(r() * 4)]);
    }

    // Dirt roads: dark edge, dirt, lighter wheel ruts, pebbles.
    g.lineJoin = 'round';
    for (const [w, col] of [[RULES.pathWidth + 6, '#3e2f1e'], [RULES.pathWidth, '#8a6b45'], [RULES.pathWidth - 14, '#9c7b52']]) {
      for (const pts of PATHS) {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.strokeStyle = col; g.lineWidth = w; g.stroke();
      }
    }
    for (let i = 0; i < 900; i++) {
      const x = r() * SIDE_W, y = r() * H;
      if (!nearPath(x, y, -4)) continue;
      circle(g, x, y, 0.8 + r() * 1.4, r() < 0.5 ? '#6d5434' : '#b39368');
    }

    // Trees and rocks along the edges, away from roads and build spots.
    const edgeSpots = [];
    for (let i = 0; i < 40; i++) edgeSpots.push([r() < 0.5 ? 6 + r() * 14 : SIDE_W - 6 - r() * 14, 40 + r() * (H - 80)]);
    for (let i = 0; i < 10; i++) edgeSpots.push([r() * SIDE_W, H - 4 - r() * 8]);
    edgeSpots.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of edgeSpots) {
      if (nearPath(x, y, 12)) continue;
      if (r() < 0.75) tree(g, x, y, 0.7 + r() * 0.35); else rock(g, x, y, 0.8 + r() * 0.5);
    }

    // Monsters enter through a dark portal and leave through a castle gate.
    for (const pts of PATHS) {
      const [sx] = pts[0];
      g.fillStyle = '#2a1f33';
      g.beginPath(); g.ellipse(sx, 2, 26, 14, 0, 0, Math.PI); g.fill();
      g.strokeStyle = '#7e57c2'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(sx, 2, 26, 14, 0, 0, Math.PI); g.stroke();
      const [gx] = pts[pts.length - 1];
      rect(g, gx - 36, H - 22, 72, 22, '#8d8d8d', '#4a4a4a');
      for (let k = 0; k < 6; k++) rect(g, gx - 36 + k * 13, H - 28, 8, 6, '#8d8d8d', '#4a4a4a');
      g.fillStyle = '#2b2118';
      g.beginPath(); g.moveTo(gx - 14, H); g.lineTo(gx - 14, H - 12); g.arc(gx, H - 12, 14, Math.PI, 0); g.lineTo(gx + 14, H); g.fill();
      g.strokeStyle = '#5d4037'; g.lineWidth = 1.5;
      for (let k = -9; k <= 9; k += 6) { g.beginPath(); g.moveTo(gx + k, H); g.lineTo(gx + k, H - 22); g.stroke(); }
    }

    if (!mine) { g.fillStyle = 'rgba(40,10,10,0.12)'; g.fillRect(0, 0, SIDE_W, H); }
    return c;
  }

  const boards = {};
  function board(mine) { return boards[mine] || (boards[mine] = paintSide(mine)); }

  // ---- towers ----
  function platform(ctx, x, y) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x + 2, y + 13, 17, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6f6a61';
    ctx.beginPath(); ctx.ellipse(x, y + 11, 16, 6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3f3b35'; ctx.lineWidth = 1; ctx.stroke();
  }

  function stoneBody(ctx, x, y0, w, h, col) {
    rect(ctx, x - w / 2, y0, w, h, col, shade('#000000', 1));
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    for (let yy = y0 + 5; yy < y0 + h; yy += 5) {
      ctx.beginPath(); ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x - w / 2, y0, w / 3, h);
  }

  function battlements(ctx, x, y, w, col) {
    rect(ctx, x - w / 2 - 2, y, w + 4, 4, col, '#2b2b2b');
    for (let i = 0; i < 4; i++) rect(ctx, x - w / 2 - 2 + i * ((w + 4) / 4), y - 4, (w + 4) / 4 - 2, 4, col, '#2b2b2b');
  }

  function aimAt(game, t, def) {
    let best = null, bd = Infinity;
    for (const m of game.monsters) {
      if (m.side !== t.side) continue;
      const d = Math.hypot(m.x - t.x, m.y - t.y);
      if (d < bd && d <= game.range(t) && (!def.airOnly || TD.MONSTERS[m.type].flying)) { bd = d; best = m; }
    }
    return best ? Math.atan2(best.y - t.y, best.x - t.x) : (t.aim === undefined ? Math.PI / 2 : t.aim);
  }

  const DRAW_TOWER = {
    archer(ctx, x, y) {
      stoneBody(ctx, x, y - 12, 16, 22, '#9a8f7e');
      rect(ctx, x - 1.5, y - 6, 3, 6, '#2b2118');
      battlements(ctx, x, y - 16, 16, '#a89c89');
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 6, y - 20); ctx.lineTo(x + 6, y - 30); ctx.stroke();
      poly(ctx, [[x + 6, y - 30], [x + 15, y - 27], [x + 6, y - 24]], '#1e88e5');
    },
    cannon(ctx, x, y, t, game, def) {
      stoneBody(ctx, x, y - 4, 24, 14, '#7c776e');
      battlements(ctx, x, y - 8, 24, '#8a857b');
      const a = (t.aim = aimAt(game, t, def));
      ctx.save(); ctx.translate(x, y - 6); ctx.rotate(a);
      rect(ctx, 0, -3.5, 15, 7, '#2b2b2b');
      rect(ctx, 12, -4.5, 4, 9, '#3d3d3d');
      ctx.restore();
      circle(ctx, x, y - 6, 5, '#424242', '#1a1a1a');
    },
    mage(ctx, x, y, t, game, def) {
      poly(ctx, [[x - 8, y + 8], [x - 5, y - 18], [x + 5, y - 18], [x + 8, y + 8]], '#5e4a8a', '#2a2040');
      poly(ctx, [[x - 5, y + 8], [x - 3, y - 18], [x, y - 18], [x, y + 8]], 'rgba(255,255,255,0.12)');
      poly(ctx, [[x - 8, y - 17], [x, y - 32], [x + 8, y - 17]], '#3c2c63', '#1d1530');
      const pulse = 0.6 + 0.4 * Math.sin(game.t * 4 + t.id);
      ctx.globalAlpha = 0.35 * pulse;
      circle(ctx, x, y - 36, 8, def.color);
      ctx.globalAlpha = 1;
      if (t.school === 'fire') {
        poly(ctx, [[x, y - 44], [x - 5, y - 34], [x, y - 31], [x + 5, y - 34]], '#ff7043');
        poly(ctx, [[x, y - 40], [x - 2.5, y - 34], [x + 2.5, y - 34]], '#ffeb3b');
      } else if (t.school === 'frost') {
        poly(ctx, [[x, y - 44], [x - 4, y - 36], [x, y - 30], [x + 4, y - 36]], '#b2ebf2', '#4dd0e1');
      } else {
        circle(ctx, x, y - 36, 4.5, def.color, '#ffffff', 1);
      }
      rect(ctx, x - 2, y - 8, 4, 6, '#ffd54f');
    },
    sky(ctx, x, y, t, game, def) {
      rect(ctx, x - 12, y - 2, 24, 10, '#6d4c41', '#3e2723');
      const a = (t.aim = aimAt(game, t, def));
      ctx.save(); ctx.translate(x, y - 4); ctx.rotate(a);
      rect(ctx, -6, -2, 20, 4, '#8d6e63');
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(2, 0, 11, -1.3, 1.3); ctx.stroke();
      ctx.strokeStyle = '#e0e0e0'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(2 + 11 * Math.cos(-1.3), 11 * Math.sin(-1.3)); ctx.lineTo(-5, 0); ctx.lineTo(2 + 11 * Math.cos(1.3), 11 * Math.sin(1.3)); ctx.stroke();
      poly(ctx, [[14, 0], [10, -3], [10, 3]], '#cfd8dc');
      ctx.restore();
    },
    lightning(ctx, x, y, t, game) {
      poly(ctx, [[x - 7, y + 8], [x - 4, y - 24], [x + 4, y - 24], [x + 7, y + 8]], '#546e7a', '#263238');
      poly(ctx, [[x - 4, y - 24], [x, y - 31], [x + 4, y - 24]], '#78909c', '#263238');
      ctx.strokeStyle = '#fff176'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 1, y - 2); ctx.lineTo(x + 2, y - 9); ctx.lineTo(x - 2, y - 12); ctx.lineTo(x + 1, y - 20); ctx.stroke();
      if (Math.sin(game.t * 9 + t.id * 3) > 0.3) {
        ctx.strokeStyle = 'rgba(255,241,118,0.9)';
        const j = (k) => Math.sin(game.t * 31 + k + t.id) * 4;
        ctx.beginPath(); ctx.moveTo(x, y - 31); ctx.lineTo(x + j(1), y - 36); ctx.lineTo(x - j(2), y - 40); ctx.stroke();
      }
    },
    banner(ctx, x, y, t, game) {
      rect(ctx, x - 9, y + 2, 18, 7, '#6d4c41', '#3e2723');
      ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x - 4, y + 4); ctx.lineTo(x - 4, y - 34); ctx.stroke();
      circle(ctx, x - 4, y - 35, 2, '#ffd54f');
      // The flag ripples in the wind.
      const w = (k) => Math.sin(game.t * 5 + t.id + k) * 2;
      poly(ctx, [[x - 3, y - 32], [x + 8, y - 31 + w(0)], [x + 16, y - 30 + w(1)], [x + 14, y - 22 + w(2)], [x + 16, y - 14 + w(3)], [x + 7, y - 15 + w(1)], [x - 3, y - 16]], '#c62828', '#7f0000');
      poly(ctx, [[x + 2, y - 28 + w(0) * 0.5], [x + 7, y - 24 + w(1) * 0.5], [x + 2, y - 20 + w(0) * 0.5]], '#ffd54f');
    },
    mine(ctx, x, y) {
      poly(ctx, [[x - 15, y + 9], [x - 9, y - 10], [x + 9, y - 10], [x + 15, y + 9]], '#7d6e5a', '#3e3528');
      ctx.fillStyle = '#1b1510';
      ctx.beginPath(); ctx.moveTo(x - 6, y + 9); ctx.lineTo(x - 6, y - 1); ctx.arc(x, y - 1, 6, Math.PI, 0); ctx.lineTo(x + 6, y + 9); ctx.fill();
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 7, y + 9); ctx.lineTo(x - 7, y - 5); ctx.lineTo(x + 7, y - 5); ctx.lineTo(x + 7, y + 9); ctx.stroke();
      rect(ctx, x + 8, y + 2, 8, 6, '#5d4037', '#3e2723');
      circle(ctx, x + 10, y + 1, 2, '#ffd54f');
      circle(ctx, x + 13.5, y + 1.5, 2, '#ffca28');
    },
  };

  function tower(ctx, game, t, def) {
    platform(ctx, t.x, t.y);
    (DRAW_TOWER[t.type] || DRAW_TOWER.archer)(ctx, t.x, t.y, t, game, def);
    for (let i = 0; i < t.level; i++) {
      const sx = t.x - (t.level - 1) * 5 + i * 10, sy = t.y + 16;
      poly(ctx, [0, 1, 2, 3, 4].flatMap((k) => [
        [sx + 3.5 * Math.cos(-Math.PI / 2 + k * TAU / 5), sy + 3.5 * Math.sin(-Math.PI / 2 + k * TAU / 5)],
        [sx + 1.5 * Math.cos(-Math.PI / 2 + (k + 0.5) * TAU / 5), sy + 1.5 * Math.sin(-Math.PI / 2 + (k + 0.5) * TAU / 5)],
      ]), '#ffd54f', '#7a5c00', 0.6);
    }
  }

  // ---- monsters ----
  function shadow(ctx, x, y, r, high) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y + (high ? 14 : r * 0.8), r, r * 0.35, 0, 0, TAU); ctx.fill();
  }

  function humanoid(ctx, x, y, s, { body, skin, head, legs, weapon }, step, face) {
    const lg = Math.sin(step) * 2.2 * s;
    ctx.strokeStyle = legs || '#3e2723'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x - 2 * s, y + 3 * s); ctx.lineTo(x - 2 * s + lg, y + 8 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 2 * s, y + 3 * s); ctx.lineTo(x + 2 * s - lg, y + 8 * s); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, 4.5 * s, 5.5 * s, 0, 0, TAU);
    ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    circle(ctx, x, y - 7.5 * s, 3.2 * s, skin, 'rgba(0,0,0,0.5)', 1);
    circle(ctx, x + face * 1.6 * s, y - 7.5 * s, 0.55 * s, '#1a1a1a');
    if (head) head(ctx, x, y - 7.5 * s, s);
    if (weapon) weapon(ctx, x + face * 5 * s, y, s, face);
  }

  const helmet = (col) => (ctx, x, y, s) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - 0.5 * s, 3.5 * s, Math.PI, 0); ctx.fill(); };
  const hood = (col) => (ctx, x, y, s) => { poly(ctx, [[x - 3.8 * s, y + 1 * s], [x, y - 6 * s], [x + 3.8 * s, y + 1 * s]], col); };
  const stick = (col, len, tip) => (ctx, x, y, s, f) => {
    ctx.strokeStyle = col; ctx.lineWidth = 1.5 * s;
    ctx.beginPath(); ctx.moveTo(x, y + 3 * s); ctx.lineTo(x + f * 1 * s, y - len * s); ctx.stroke();
    if (tip) tip(ctx, x + f * 1 * s, y - len * s, s, f);
  };
  const fork = (ctx, x, y, s) => { ctx.beginPath(); ctx.moveTo(x - 1.5 * s, y); ctx.lineTo(x - 1.5 * s, y - 3 * s); ctx.moveTo(x + 1.5 * s, y); ctx.lineTo(x + 1.5 * s, y - 3 * s); ctx.stroke(); };
  const axe = (ctx, x, y, s, f) => poly(ctx, [[x, y], [x + f * 4 * s, y - 2 * s], [x + f * 4 * s, y + 3 * s]], '#b0bec5', '#455a64');
  const orb = (col) => (ctx, x, y, s) => circle(ctx, x, y, 2.4 * s, col, '#ffffff', 0.5);
  const shield = (ctx, x, y, s) => poly(ctx, [[x - 2 * s, y - 3 * s], [x + 2 * s, y - 3 * s], [x + 2 * s, y + 2 * s], [x, y + 4 * s], [x - 2 * s, y + 2 * s]], '#90a4ae', '#37474f');
  const bow = (ctx, x, y, s, f) => { ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.arc(x - f * 2 * s, y - 1 * s, 5 * s, f > 0 ? -1.2 : Math.PI - 1.2 + 0.0, f > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke(); };

  function wings(ctx, x, y, span, col, edge, flap) {
    const up = Math.sin(flap) * span * 0.45;
    for (const d of [-1, 1]) {
      poly(ctx, [[x, y], [x + d * span * 0.55, y - span * 0.25 - up], [x + d * span, y - up * 0.6], [x + d * span * 0.6, y + span * 0.15]], col, edge, 1);
    }
  }

  const DRAW_MONSTER = {
    peasant(ctx, x, y, st, f) { humanoid(ctx, x, y, 0.9, { body: '#8d6e63', skin: '#ffccbc', head: hood('#a1887f'), weapon: stick('#6d4c41', 9, fork) }, st, f); },
    footman(ctx, x, y, st, f) { humanoid(ctx, x, y, 1, { body: '#1e63b5', skin: '#ffccbc', head: helmet('#b0bec5'), legs: '#455a64', weapon: shield }, st, f); },
    grunt(ctx, x, y, st, f) { humanoid(ctx, x, y, 1.25, { body: '#5d4037', skin: '#7cb342', head: helmet('#424242'), legs: '#3e2723', weapon: stick('#5d4037', 7, axe) }, st, f); },
    archer(ctx, x, y, st, f) { humanoid(ctx, x, y, 1, { body: '#2e7d32', skin: '#ffccbc', head: hood('#ef6c00'), weapon: bow }, st, f); },
    ogre(ctx, x, y, st, f) {
      humanoid(ctx, x, y, 1.7, { body: '#8d6e63', skin: '#c5a880', legs: '#4e342e',
        weapon: (c, wx, wy, s, ff) => { c.strokeStyle = '#5d4037'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(wx, wy + 2 * s); c.lineTo(wx + ff * 3 * s, wy - 8 * s); c.stroke(); circle(c, wx + ff * 3 * s, wy - 8 * s, 2.4 * s, '#6d4c41'); } }, st * 0.7, f);
    },
    wolf(ctx, x, y, st, f) {
      const b = Math.sin(st * 1.5) * 1.5;
      ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 2.2;
      for (const k of [-6, -3, 3, 6]) { ctx.beginPath(); ctx.moveTo(x + k, y + 3); ctx.lineTo(x + k + Math.sin(st * 1.5 + k) * 2.5, y + 9); ctx.stroke(); }
      ctx.fillStyle = '#795548'; ctx.beginPath(); ctx.ellipse(x, y + 1 + b, 10, 5, 0, 0, TAU); ctx.fill();
      poly(ctx, [[x + f * 8, y - 4 + b], [x + f * 16, y + b], [x + f * 9, y + 3 + b]], '#6d4c41');
      poly(ctx, [[x + f * 9, y - 4 + b], [x + f * 11, y - 9 + b], [x + f * 12, y - 3 + b]], '#5d4037');
      poly(ctx, [[x - f * 9, y + b], [x - f * 15, y - 5 + b], [x - f * 11, y + 2 + b]], '#6d4c41');
      humanoid(ctx, x - f * 1, y - 7 + b, 0.85, { body: '#33691e', skin: '#7cb342', head: helmet('#424242'), weapon: stick('#5d4037', 7, axe) }, 0, f);
    },
    bat(ctx, x, y, st, f) {
      wings(ctx, x, y, 14, '#4a2c6b', '#22122f', st * 3);
      circle(ctx, x, y, 4.5, '#5e3a87', '#22122f');
      poly(ctx, [[x - 3, y - 3], [x - 2, y - 7], [x - 0.5, y - 3]], '#5e3a87');
      poly(ctx, [[x + 3, y - 3], [x + 2, y - 7], [x + 0.5, y - 3]], '#5e3a87');
      circle(ctx, x - 1.5, y - 0.5, 0.9, '#ff5252'); circle(ctx, x + 1.5, y - 0.5, 0.9, '#ff5252');
    },
    gryphon(ctx, x, y, st, f) {
      wings(ctx, x, y - 2, 22, '#d4a017', '#6d4c00', st * 2);
      ctx.fillStyle = '#c8962a'; ctx.beginPath(); ctx.ellipse(x, y + 2, 9, 6, 0, 0, TAU); ctx.fill();
      circle(ctx, x + f * 8, y - 4, 4.5, '#f5f5f5', '#9e9e9e');
      poly(ctx, [[x + f * 12, y - 5], [x + f * 16, y - 3], [x + f * 12, y - 2]], '#ffb300');
      poly(ctx, [[x - f * 8, y + 2], [x - f * 15, y + 5], [x - f * 9, y + 5]], '#8d6e63');
    },
    necro(ctx, x, y, st, f, game) {
      const glow = 0.5 + 0.5 * Math.sin(game.t * 3);
      ctx.save(); ctx.globalAlpha *= 0.08 + 0.1 * glow; circle(ctx, x, y, 16, '#76ff03'); ctx.restore();
      poly(ctx, [[x - 7, y + 9], [x - 4, y - 5], [x + 4, y - 5], [x + 7, y + 9]], '#311b4f', '#120a1f');
      circle(ctx, x, y - 8, 4, '#eeeeee', '#616161');
      circle(ctx, x - 1.4, y - 8.5, 0.9, '#000'); circle(ctx, x + 1.4, y - 8.5, 0.9, '#000');
      poly(ctx, [[x - 5, y - 6], [x, y - 15], [x + 5, y - 6]], '#4a2c6b');
      ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x + f * 7, y + 9); ctx.lineTo(x + f * 7, y - 14); ctx.stroke();
      circle(ctx, x + f * 7, y - 15, 2.8, '#76ff03', '#33691e');
    },
    dragon(ctx, x, y, st, f) {
      wings(ctx, x, y - 4, 34, '#b71c1c', '#4a0000', st * 1.4);
      ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.ellipse(x, y + 2, 14, 8, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4a0000'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - f * 12, y + 3); ctx.quadraticCurveTo(x - f * 24, y + 4 + Math.sin(st) * 4, x - f * 28, y - 2); ctx.stroke();
      poly(ctx, [[x - f * 28, y - 2], [x - f * 33, y - 6], [x - f * 30, y + 2]], '#8e0000');
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x + f * 10, y - 2); ctx.lineTo(x + f * 17, y - 9); ctx.stroke();
      ctx.fillStyle = '#d32f2f'; ctx.beginPath(); ctx.ellipse(x + f * 20, y - 10, 6, 4, 0, 0, TAU); ctx.fill();
      poly(ctx, [[x + f * 18, y - 13], [x + f * 15, y - 19], [x + f * 20, y - 14]], '#ffcc80');
      circle(ctx, x + f * 21, y - 11, 1.2, '#ffeb3b');
      ctx.fillStyle = '#ffab91'; ctx.beginPath(); ctx.ellipse(x, y + 5, 9, 3, 0, 0, TAU); ctx.fill();
    },
  };

  function monster(ctx, game, m, def) {
    // Face the way the monster is walking.
    if (m.lastX !== undefined && Math.abs(m.x - m.lastX) > 0.05) m.face = m.x > m.lastX ? 1 : -1;
    m.lastX = m.x;
    const face = m.face || 1;
    const st = game.t * (def.speed / 6) + m.id;
    const y = def.flying ? m.y - 6 + Math.sin(game.t * 3 + m.id) * 2 : m.y;
    shadow(ctx, m.x, m.y, def.size * (def.flying ? 0.9 : 0.8), def.flying);
    (DRAW_MONSTER[m.type] || DRAW_MONSTER.peasant)(ctx, m.x, y, st, face, game);
  }

  TD.Art = { board, tower, monster };
})(globalThis.TD = globalThis.TD || {});
