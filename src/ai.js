// A simple computer opponent, so the game can be played alone until
// online play exists. It only uses the same commands a player can.
(function (TD) {
  'use strict';
  const { CELL, TOWERS, MONSTERS, FACTIONS, PATH_INFO, BUILDABLE, COLS, ROWS } = TD;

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
      this.saving = 0;
    }

    update() {
      const g = this.game;
      if (g.t < this.nextThink) return;
      this.nextThink = g.t + 1 + g.rng();
      const me = g.players[this.p];
      const fac = FACTIONS[me.faction];
      const mine = g.towers.filter((t) => t.side === this.p);
      const wantTowers = Math.min(12, 3 + g.wave * 0.5);
      const danger = me.lives < 10;

      // Send monsters when defense looks solid and gold is piling up.
      // When saving up for a send, don't spend gold on towers.
      if (!this.saving && !danger && mine.length >= wantTowers * 0.7 && g.rng() < this.aggression) {
        this.saving = 80 + Math.floor(g.rng() * 3) * 100; // aim for a small, medium or big send
      }
      if (danger) this.saving = 0;
      if (this.saving) {
        if (me.gold < this.saving) return;
        this.saving = 0;
        const options = fac.sends.filter((s) => MONSTERS[s].cost <= me.gold);
        const pick = options[Math.min(options.length - 1, Math.floor(g.rng() * options.length + 0.5))];
        g.apply(this.p, { type: 'send', monster: pick });
        return;
      }

      // Otherwise strengthen the defense: upgrade if we have many towers, else build.
      if (mine.length >= 8 && g.rng() < 0.5) {
        const up = mine.filter((t) => t.level < TD.RULES.maxLevel && g.upgradeCost(t) <= me.gold);
        if (up.length) { g.apply(this.p, { type: 'upgrade', id: up[Math.floor(g.rng() * up.length)].id }); return; }
      }
      const types = fac.towers.filter((t) => TOWERS[t].cost <= me.gold);
      if (!types.length) return;
      // Early on, favour the cheap tower; later, anything.
      const type = mine.length < 3 ? fac.towers[0] : types[Math.floor(g.rng() * types.length)];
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
