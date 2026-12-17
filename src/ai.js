// A simple computer opponent, so the game can be played alone until
// online play exists. It only uses the same commands a player can.
(function (TD) {
  'use strict';
  const { CELL, TOWERS, MAGE_PATHS, MONSTERS, TOWER_LIST, SEND_LIST, PATH_INFO, BUILDABLE, COLS, ROWS } = TD;

  function distToPath(x, y, pathIndex) {
    let min = Infinity;
    for (const s of PATH_INFO[pathIndex].segs) {
      const dx = s.bx - s.ax, dy = s.by - s.ay;
      let t = ((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy);
      t = Math.max(0, Math.min(1, t));
      min = Math.min(min, Math.hypot(s.ax + t * dx - x, s.ay + t * dy - y));
    }
    return min;
  }

  // Good build spots: close to a path, scored by how much path is in reach.
  const SPOTS = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!BUILDABLE[r][c]) continue;
      const x = c * CELL + CELL / 2, y = r * CELL + CELL / 2;
      const d0 = distToPath(x, y, 0), d1 = distToPath(x, y, 1);
      if (Math.min(d0, d1) > 70) continue;
      let cover = 0;
      for (const info of PATH_INFO) {
        for (let d = 0; d < info.length; d += 10) {
          const [px, py] = TD.pathPos(PATH_INFO.indexOf(info), d);
          if (Math.hypot(px - x, py - y) < 115) cover++;
        }
      }
      SPOTS.push({ col: c, row: r, path: d0 < d1 ? 0 : 1, cover });
    }
  }
  SPOTS.sort((a, b) => b.cover - a.cover);

  class AI {
    constructor(game, index, aggression = 0.5) {
      this.game = game;
      this.p = index;
      this.aggression = aggression;
      this.nextThink = 1;
    }

    update() {
      const g = this.game;
      if (g.t < this.nextThink) return;
      this.nextThink = g.t + 0.8 + g.rng();
      const me = g.players[this.p], them = g.players[1 - this.p];
      const mine = g.towers.filter((t) => t.side === this.p);
      const incoming = g.monsters.filter((m) => m.side === this.p).length;
      // More enemy income means more enemy sends, so more defense is needed.
      const threat = them.income - TD.RULES.baseIncome;
      const wantTowers = Math.min(16, 2 + threat / 3);
      const needDefense = mine.length < wantTowers || incoming > mine.length * 2 || me.lives < 8;

      // With no starting income, the computer must send to earn anything.
      // Keep a small income going first, unless monsters are piling up.
      if (me.income < TD.RULES.baseIncome + 6 && incoming <= mine.length * 3 && me.lives >= 8) {
        const cheap = SEND_LIST.filter((s) => MONSTERS[s].cost <= me.gold).slice(0, 2);
        if (cheap.length) { g.apply(this.p, { type: 'send', monster: cheap[cheap.length - 1] }); return; }
      }

      if (!needDefense && g.rng() < this.aggression) {
        // Send the priciest monster we can afford, sometimes a cheaper one.
        const options = SEND_LIST.filter((s) => MONSTERS[s].cost <= me.gold);
        if (options.length) {
          const pick = g.rng() < 0.7 ? options[options.length - 1] : options[Math.floor(g.rng() * options.length)];
          g.apply(this.p, { type: 'send', monster: pick });
        }
        return;
      }

      if (mine.length >= 6 && g.rng() < 0.4) {
        const up = mine.filter((t) => t.level < TD.RULES.maxLevel && g.upgradeCost(t) <= me.gold);
        if (up.length) {
          const t = up[Math.floor(g.rng() * up.length)];
          const schools = Object.keys(MAGE_PATHS);
          const preys = Object.keys(TD.DAMAGE_TABLE.pure);
          g.apply(this.p, { type: 'upgrade', id: t.id, school: schools[Math.floor(g.rng() * schools.length)], prey: preys[Math.floor(g.rng() * preys.length)] });
          return;
        }
      }
      const types = TOWER_LIST.filter((t) => TOWERS[t].cost <= me.gold);
      if (!types.length) return;
      const type = mine.length < 2 ? 'archer' : types[Math.floor(g.rng() * types.length)];
      if (TOWERS[type].cost > me.gold) return;
      // Balance towers across the two paths.
      const onPath = [0, 0];
      for (const t of mine) {
        const s = SPOTS.find((x) => x.col === t.col && x.row === t.row);
        if (s) onPath[s.path]++;
      }
      const wantPath = onPath[0] <= onPath[1] ? 0 : 1;
      const spot = SPOTS.find((s) => s.path === wantPath && g.canBuildAt(this.p, s.col, s.row))
        || SPOTS.find((s) => g.canBuildAt(this.p, s.col, s.row));
      if (spot) g.apply(this.p, { type: 'build', tower: type, col: spot.col, row: spot.row });
    }
  }

  TD.AI = AI;
})(globalThis.TD = globalThis.TD || {});
