// Draws the game on a canvas using simple shapes. Real art comes later.
(function (TD) {
  'use strict';
  const { SIDE_W, H, CELL, PATHS, TOWERS, MONSTERS, FACTIONS, BUILDABLE, COLS, ROWS } = TD;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBoard(ctx, game, ui) {
    for (let side = 0; side < 2; side++) {
      const ox = side * SIDE_W;
      ctx.fillStyle = side === ui.me ? '#2f3d26' : '#2c3324';
      ctx.fillRect(ox, 0, SIDE_W, H);

      // Placement grid on your own side.
      if (side === ui.me && ui.placing) {
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          if (!game.canBuildAt(side, c, r)) continue;
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.strokeRect(ox + c * CELL + 0.5, r * CELL + 0.5, CELL - 1, CELL - 1);
        }
      }

      for (const pts of PATHS) {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'butt';
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(ox + x, y) : ctx.moveTo(ox + x, y)));
        ctx.strokeStyle = '#5c4a33';
        ctx.lineWidth = TD.RULES.pathWidth;
        ctx.stroke();
        ctx.strokeStyle = '#7a6446';
        ctx.lineWidth = TD.RULES.pathWidth - 12;
        ctx.stroke();
      }

      // Gate at the bottom of each path: where leaks cost lives.
      for (const pts of PATHS) {
        const [x] = pts[pts.length - 1];
        ctx.fillStyle = '#6b6b6b';
        ctx.fillRect(ox + x - 30, H - 16, 60, 16);
        ctx.fillStyle = '#3a3a3a';
        ctx.fillRect(ox + x - 12, H - 16, 24, 16);
      }

      const p = game.players[side];
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, ox + 8, 8, 196, 26, 6);
      ctx.fill();
      ctx.fillStyle = FACTIONS[p.faction].color;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText((side === ui.me ? 'You' : ui.opponentName) + ' · ' + FACTIONS[p.faction].name, ox + 16, 26);
    }
    ctx.fillStyle = '#111';
    ctx.fillRect(SIDE_W - 2, 0, 4, H);
  }

  function drawTower(ctx, game, t, ui) {
    const def = TOWERS[t.type];
    const s = 30;
    if (def.buffAura || def.slowAura || def.poisonAura) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, game.range(t), 0, Math.PI * 2);
      ctx.fillStyle = def.color + '14';
      ctx.fill();
    }
    ctx.fillStyle = '#1d1d1d';
    roundRect(ctx, t.x - s / 2, t.y - s / 2, s, s, 6);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = def.color;
    ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.letter, t.x, t.y + 5);
    for (let i = 0; i < t.level; i++) {
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(t.x - 10 + i * 8, t.y + s / 2 - 6, 5, 3);
    }
    if (ui.selected === t.id) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, game.range(t), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawMonster(ctx, m, t) {
    const def = MONSTERS[m.type];
    ctx.globalAlpha = m.invisible ? 0.25 : 1;
    if (def.flying) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + 10, def.size, def.size / 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y + def.size);
      ctx.lineTo(m.x - def.size, m.y - def.size * 0.7);
      ctx.lineTo(m.x + def.size, m.y - def.size * 0.7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, def.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (m.slowUntil > t) {
      ctx.strokeStyle = '#80deea';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(m.x, m.y, def.size + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (m.stunUntil > t) {
      ctx.fillStyle = '#ffeb3b';
      ctx.font = 'bold 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('✶', m.x, m.y - def.size - 8);
    }
    if (m.hp < m.maxHp) {
      const w = Math.max(16, def.size * 2.4);
      ctx.fillStyle = '#000';
      ctx.fillRect(m.x - w / 2, m.y - def.size - 7, w, 4);
      ctx.fillStyle = m.hp / m.maxHp > 0.5 ? '#66bb6a' : m.hp / m.maxHp > 0.25 ? '#ffca28' : '#ef5350';
      ctx.fillRect(m.x - w / 2, m.y - def.size - 7, w * Math.max(0, m.hp / m.maxHp), 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawEffects(ctx, game) {
    for (const e of game.effects) {
      if (e.kind === 'shot') {
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x1, e.y1);
        ctx.lineTo(e.x2, e.y2);
        ctx.stroke();
      } else if (e.kind === 'ring') {
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'float') {
        const age = game.t - e.born;
        ctx.globalAlpha = Math.max(0, 1 - age / 0.8);
        ctx.fillStyle = '#ffd54f';
        ctx.font = 'bold 12px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(e.text, e.x, e.y - age * 25);
        ctx.globalAlpha = 1;
      } else if (e.kind === 'leak') {
        ctx.fillStyle = 'rgba(229,57,53,0.18)';
        ctx.fillRect(e.side * SIDE_W, 0, SIDE_W, H);
      }
    }
  }

  function drawPlacement(ctx, game, ui) {
    if (!ui.placing || !ui.hover) return;
    const { col, row } = ui.hover;
    const def = TOWERS[ui.placing];
    const x = ui.me * SIDE_W + col * CELL + CELL / 2, y = row * CELL + CELL / 2;
    const ok = game.canBuildAt(ui.me, col, row) && game.players[ui.me].gold >= def.cost;
    ctx.beginPath();
    ctx.arc(x, y, def.range, 0, Math.PI * 2);
    ctx.fillStyle = ok ? 'rgba(255,255,255,0.08)' : 'rgba(229,57,53,0.12)';
    ctx.fill();
    ctx.strokeStyle = ok ? 'rgba(255,255,255,0.5)' : 'rgba(229,57,53,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = ok ? def.color : '#e53935';
    roundRect(ctx, x - 15, y - 15, 30, 30, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  TD.draw = function (ctx, game, ui) {
    drawBoard(ctx, game, ui);
    for (const t of game.towers) drawTower(ctx, game, t, ui);
    for (const m of game.monsters) if (!MONSTERS[m.type].flying) drawMonster(ctx, m, game.t);
    for (const m of game.monsters) if (MONSTERS[m.type].flying) drawMonster(ctx, m, game.t);
    drawEffects(ctx, game);
    drawPlacement(ctx, game, ui);
  };
})(globalThis.TD = globalThis.TD || {});
