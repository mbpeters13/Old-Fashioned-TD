// Draws the game: board, towers, monsters and effects. The artwork itself is in art.js.
(function (TD) {
  'use strict';
  const { SIDE_W, H, CELL, PATHS, TOWERS, MONSTERS, BUILDABLE, COLS, ROWS, towerDef } = TD;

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
      ctx.drawImage(TD.Art.board(side === ui.me), ox, 0);

      // Placement grid on your own side.
      if (side === ui.me && ui.placing) {
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          if (!game.canBuildAt(side, c, r)) continue;
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.strokeRect(ox + c * CELL + 0.5, r * CELL + 0.5, CELL - 1, CELL - 1);
        }
      }

      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, ox + 8, 8, 110, 26, 6);
      ctx.fill();
      ctx.fillStyle = side === ui.me ? '#ffd54f' : '#e57373';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(side === ui.me ? 'You' : ui.opponentName, ox + 16, 26);
    }
    ctx.fillStyle = '#111';
    ctx.fillRect(SIDE_W - 2, 0, 4, H);
  }

  function drawTower(ctx, game, t, ui) {
    const def = towerDef(t);
    const s = 30;
    if (def.buffAura || def.slowAura || def.poisonAura || def.haste) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, game.range(t), 0, Math.PI * 2);
      ctx.fillStyle = def.color + '14';
      ctx.fill();
    }
    // Towers with a skin are drawn on their side's layer, tinted later.
    TD.Art.tower((ui.layers && ui.layers[t.side]) || ctx, game, t, def);
    if (ui.selected === t.id) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, game.range(t), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawMonster(ctx, game, m) {
    const t = game.t;
    const def = MONSTERS[m.type];
    ctx.globalAlpha = m.invisible ? 0.25 : 1;
    if (game.enraged) {
      // Enraged: a pulsing red glow under every monster.
      const r = def.size + 6 + Math.sin(t * 8 + m.id) * 2;
      const g = ctx.createRadialGradient(m.x, m.y, def.size * 0.4, m.x, m.y, r);
      g.addColorStop(0, 'rgba(255,40,20,0.55)');
      g.addColorStop(1, 'rgba(255,40,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    TD.Art.monster(ctx, game, m, def);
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
      ctx.fillRect(m.x - w / 2, m.y - def.size - 12, w, 4);
      ctx.fillStyle = m.hp / m.maxHp > 0.5 ? '#66bb6a' : m.hp / m.maxHp > 0.25 ? '#ffca28' : '#ef5350';
      ctx.fillRect(m.x - w / 2, m.y - def.size - 12, w * Math.max(0, m.hp / m.maxHp), 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawEffects(ctx, game) {
    for (const e of game.effects) {
      if (e.kind === 'shot') {
        TD.Art.shot(ctx, e, game);
      } else if (e.kind === 'poof') {
        TD.Art.poof(ctx, e, game);
      } else if (e.kind === 'blast') {
        TD.Art.blast(ctx, e, game);
      } else if (e.kind === 'ring') {
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'float') {
        const age = game.t - e.born;
        ctx.globalAlpha = Math.max(0, 1 - age / 0.8);
        ctx.fillStyle = e.color || '#ffd54f';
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
    ctx.globalAlpha = 0.65;
    TD.drawTinted(ctx, ui.skins && ui.skins[ui.me], x + 40, y + 40, (g) => TD.Art.tower(g, game, { id: 0, side: ui.me, type: ui.placing, x, y, level: 1 }, def));
    ctx.globalAlpha = 1;
  }

  // Tower skins: draw into a spare canvas, wash a colour over just the drawn
  // pixels, then copy it across. Much faster than a CSS filter per tower.
  let spare = null;
  function layer(w, h) {
    if (!spare) spare = document.createElement('canvas');
    if (spare.width < w || spare.height < h) { spare.width = Math.max(spare.width, w); spare.height = Math.max(spare.height, h); }
    return spare;
  }
  TD.drawTinted = function (ctx, tint, w, h, draw) {
    if (!tint || typeof document === 'undefined') { draw(ctx); return; }
    const c = layer(w, h), g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    draw(g);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(c, 0, 0, w, h, 0, 0, w, h);
  };

  TD.draw = function (ctx, game, ui) {
    drawBoard(ctx, game, ui);
    const towers = game.towers.slice().sort((a, b) => a.y - b.y);
    for (const side of [0, 1]) {
      const mine = towers.filter((t) => t.side === side);
      TD.drawTinted(ctx, ui.skins && ui.skins[side], SIDE_W * 2, H, (g) => {
        ui.layers = [null, null];
        ui.layers[side] = g === ctx ? null : g;
        for (const t of mine) drawTower(ctx, game, t, ui);
        ui.layers = null;
      });
    }
    const ground = game.monsters.filter((m) => !MONSTERS[m.type].flying).sort((a, b) => a.y - b.y);
    for (const m of ground) drawMonster(ctx, game, m);
    for (const m of game.monsters) if (MONSTERS[m.type].flying) drawMonster(ctx, game, m);
    drawEffects(ctx, game);
    drawPlacement(ctx, game, ui);
    drawEnrageBanner(ctx, game);
  };

  // "ENRAGED!" across the board for a few seconds when 15:00 arrives.
  function drawEnrageBanner(ctx, game) {
    const since = game.t - TD.RULES.enrageAt;
    if (since < 0 || since > 4) return;
    const a = Math.min(1, since * 3, (4 - since) * 2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(60,0,0,0.55)';
    ctx.fillRect(0, H / 2 - 60, SIDE_W * 2, 120);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2a0000';
    ctx.strokeText('ENRAGED!', SIDE_W, H / 2 - 12);
    ctx.fillStyle = '#ff5a3c';
    ctx.fillText('ENRAGED!', SIDE_W, H / 2 - 12);
    ctx.font = '20px system-ui';
    ctx.fillStyle = '#ffd0c0';
    ctx.fillText('Monsters move 25% faster and have 10% more health', SIDE_W, H / 2 + 34);
    ctx.restore();
  }
})(globalThis.TD = globalThis.TD || {});
