// The game simulation. It has no drawing or input code, so the same
// simulation can later run on the host's browser for online play.
// Player 0 defends the left side, player 1 the right side.
(function (TD) {
  'use strict';
  const { SIDE_W, H, CELL, RULES, PATHS, TOWERS, MAGE_PATHS, MONSTERS, PREY_BONUS, DAMAGE_TABLE, towerDef } = TD;

  const COLS = SIDE_W / CELL;
  const ROWS = H / CELL;
  const STAT_KEYS = ['sendGold', 'towerGold', 'built', 'kills', 'livesLost', 'incomeGold', 'bountyGold', 'peakIncome', 'mineGold',
    'minesBuilt', 'dragonsSent', 'dragonKills', 'archerDragonKills'];

  // ---- geometry helpers -------------------------------------------------
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const x = ax + t * dx - px, y = ay + t * dy - py;
    return Math.sqrt(x * x + y * y);
  }

  const PATH_INFO = PATHS.map((pts) => {
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      segs.push({ ax, ay, bx, by, len, start: total });
      total += len;
    }
    return { pts, segs, length: total };
  });

  function pathPos(pathIndex, d) {
    const info = PATH_INFO[pathIndex];
    for (const s of info.segs) {
      if (d <= s.start + s.len) {
        const t = (d - s.start) / s.len;
        return [s.ax + (s.bx - s.ax) * t, s.ay + (s.by - s.ay) * t];
      }
    }
    const last = info.pts[info.pts.length - 1];
    return [last[0], last[1]];
  }

  // Cells next to a path can hold towers; cells on a path cannot.
  const BUILDABLE = [];
  for (let r = 0; r < ROWS; r++) {
    BUILDABLE.push([]);
    for (let c = 0; c < COLS; c++) {
      const x = c * CELL + CELL / 2, y = r * CELL + CELL / 2;
      let min = Infinity;
      for (const info of PATH_INFO) {
        for (const s of info.segs) min = Math.min(min, segDist(x, y, s.ax, s.ay, s.bx, s.by));
      }
      BUILDABLE[r].push(min > RULES.pathWidth / 2 + 14);
    }
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- the game ---------------------------------------------------------
  class Game {
    constructor(seed = 1) {
      this.t = 0;
      this.rng = mulberry32(seed);
      this.nextId = 1;
      this.players = [0, 1].map((i) => ({
        index: i, gold: RULES.startGold, income: RULES.baseIncome,
        lives: RULES.lives, nextPath: 0, sent: 0, kills: 0,
        // End-of-match numbers.
        stats: { sendGold: 0, towerGold: 0, built: 0, kills: 0, livesLost: 0, incomeGold: 0, bountyGold: 0, peakIncome: RULES.baseIncome, mineGold: 0,
          minesBuilt: 0, dragonsSent: 0, dragonKills: 0, archerDragonKills: 0 },
      }));
      this.towers = [];
      this.monsters = [];
      this.effects = [];
      this.queue = [];
      this.nextIncomeAt = RULES.firstIncome;
      this.winner = null; // 0, 1 or 'draw'
      this.enraged = false;
      this.log = [];
    }

    // ---- player commands (the only way players change the game) ----
    apply(p, cmd) {
      if (this.winner !== null) return { ok: false, reason: 'Game over' };
      const player = this.players[p];
      if (cmd.type === 'build') return this.build(player, cmd.tower, cmd.col, cmd.row);
      if (cmd.type === 'upgrade') return this.upgrade(player, cmd.id, cmd.school, cmd.prey);
      if (cmd.type === 'sell') return this.sell(player, cmd.id);
      if (cmd.type === 'send') return this.send(player, cmd.monster);
      return { ok: false, reason: 'Unknown command' };
    }

    canBuildAt(p, col, row) {
      if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return false;
      if (!BUILDABLE[row][col]) return false;
      return !this.towers.some((t) => t.side === p && t.col === col && t.row === row);
    }

    build(player, type, col, row) {
      const def = TOWERS[type];
      if (!def) return { ok: false, reason: 'Unknown tower' };
      if (!this.canBuildAt(player.index, col, row)) return { ok: false, reason: 'Can\'t build there' };
      if (player.gold < def.cost) return { ok: false, reason: 'Not enough gold' };
      player.gold -= def.cost;
      player.stats.towerGold += def.cost;
      player.stats.built++;
      if (type === 'mine') player.stats.minesBuilt++;
      const t = {
        id: this.nextId++, side: player.index, type, col, row, level: 1, spent: def.cost, cooldown: 0, buff: 1,
        x: player.index * SIDE_W + col * CELL + CELL / 2, y: row * CELL + CELL / 2,
      };
      this.towers.push(t);
      return { ok: true, tower: t };
    }

    upgradeCost(t) {
      const def = TOWERS[t.type];
      if (def.upgradeCosts) return def.upgradeCosts[t.level - 1]; // set per level (Gold Mine)
      return Math.round(def.cost * RULES.upgradeCostFactor * t.level);
    }

    upgrade(player, id, school, prey) {
      const t = this.towers.find((x) => x.id === id && x.side === player.index);
      if (!t) return { ok: false, reason: 'No such tower' };
      if (t.level >= RULES.maxLevel) return { ok: false, reason: 'Already max level' };
      // The Mage Tower's first upgrade picks Frost, Fire or Arcane.
      const picking = t.type === 'mage' && !t.school;
      if (picking && !MAGE_PATHS[school]) return { ok: false, reason: 'Pick Frost, Fire or Arcane' };
      // The Slayer Tower's first upgrade picks the armor class it hunts.
      const hunting = t.type === 'slayer' && !t.prey;
      if (hunting && !(prey in DAMAGE_TABLE.pure)) return { ok: false, reason: 'Pick an armor class to hunt' };
      const cost = this.upgradeCost(t);
      if (player.gold < cost) return { ok: false, reason: 'Not enough gold' };
      player.gold -= cost;
      player.stats.towerGold += cost;
      t.spent += cost;
      t.level++;
      if (picking) t.school = school;
      if (hunting) t.prey = prey;
      return { ok: true };
    }

    sell(player, id) {
      const i = this.towers.findIndex((x) => x.id === id && x.side === player.index);
      if (i < 0) return { ok: false, reason: 'No such tower' };
      player.gold += Math.floor(this.towers[i].spent * RULES.sellRefund);
      this.towers.splice(i, 1);
      return { ok: true };
    }

    send(player, type) {
      const def = MONSTERS[type];
      if (!def) return { ok: false, reason: 'Unknown monster' };
      if (player.gold < def.cost) return { ok: false, reason: 'Not enough gold' };
      player.gold -= def.cost;
      player.income += def.income;
      player.sent++;
      player.stats.sendGold += def.cost;
      if (type === 'dragon') player.stats.dragonsSent++;
      // One monster per send, alternating between the two paths.
      this.enqueue(1 - player.index, player.nextPath, type, player.index, 0);
      player.nextPath ^= 1;
      return { ok: true };
    }

    enqueue(side, path, type, owner, delay, hpScale = 1) {
      this.queue.push({ side, path, type, owner, at: this.t + delay, hpScale });
    }

    // ---- simulation step ----
    step(dt) {
      if (this.winner !== null) return;
      this.t += dt;

      if (this.t >= this.nextIncomeAt) {
        this.nextIncomeAt += RULES.incomeEvery;
        for (const p of this.players) {
          p.gold += p.income;
          p.stats.incomeGold += p.income;
          p.stats.peakIncome = Math.max(p.stats.peakIncome, p.income);
        }
      }

      // Enraged: one-time boost. Monsters already out get the extra health too.
      if (!this.enraged && this.t >= RULES.enrageAt) {
        this.enraged = true;
        for (const m of this.monsters) {
          m.maxHp = Math.round(m.maxHp * RULES.enrageHp);
          m.hp = Math.round(m.hp * RULES.enrageHp);
        }
      }

      // Spawn queued monsters whose time has come.
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const q = this.queue[i];
        if (q.at <= this.t) { this.queue.splice(i, 1); this.spawn(q.side, q.path, q.type, q.owner, q.hpScale, 0); }
      }

      this.updateMonsters(dt);
      this.updateTowers(dt);

      for (let i = this.effects.length - 1; i >= 0; i--) if (this.effects[i].until <= this.t) this.effects.splice(i, 1);

      const dead = this.players.filter((p) => p.lives <= 0);
      if (dead.length === 2) this.winner = 'draw';
      else if (dead.length === 1) this.winner = 1 - dead[0].index;
    }

    spawn(side, path, type, owner, hpScale, d) {
      const def = MONSTERS[type];
      const hp = Math.round(def.hp * hpScale * (this.enraged ? RULES.enrageHp : 1));
      const m = {
        id: this.nextId++, side, path, type, owner, d, hp, maxHp: hp,
        slow: 1, slowUntil: 0, stunUntil: 0, invisible: false, nextInvisAt: this.t + 2 + this.rng() * 2,
        x: 0, y: 0,
      };
      this.place(m);
      this.monsters.push(m);
      return m;
    }

    place(m) {
      const [lx, ly] = pathPos(m.path, m.d);
      m.x = m.side * SIDE_W + lx;
      m.y = ly;
    }

    updateMonsters(dt) {
      const ms = this.monsters;
      for (const m of ms) {
        const def = MONSTERS[m.type];
        if (def.regen) m.hp = Math.min(m.maxHp, m.hp + def.regen * dt);
        if (def.healAura) {
          for (const o of ms) if (o !== m && o.side === m.side && Math.hypot(o.x - m.x, o.y - m.y) < 70) o.hp = Math.min(o.maxHp, o.hp + def.healAura * dt);
        }
        if (def.invisible) {
          if (!m.invisible && this.t >= m.nextInvisAt) { m.invisible = true; m.nextInvisAt = this.t + 1.5; }
          else if (m.invisible && this.t >= m.nextInvisAt) { m.invisible = false; m.nextInvisAt = this.t + 4; }
        }
      }
      for (let i = ms.length - 1; i >= 0; i--) {
        const m = ms[i];
        const def = MONSTERS[m.type];
        let speed = def.speed * (this.enraged ? RULES.enrageSpeed : 1);
        if (m.slowUntil > this.t) speed *= m.slow; else m.slow = 1;
        if (m.stunUntil > this.t) speed = 0;
        for (const o of ms) {
          const od = MONSTERS[o.type];
          if (od.speedAura && o !== m && o.side === m.side && Math.hypot(o.x - m.x, o.y - m.y) < 80) { speed *= 1 + od.speedAura; break; }
        }
        m.d += speed * dt;
        if (m.d >= PATH_INFO[m.path].length) {
          ms.splice(i, 1);
          this.players[m.side].lives -= def.leak;
          this.players[m.side].stats.livesLost += def.leak;
          this.effects.push({ kind: 'leak', side: m.side, until: this.t + 0.6 });
          continue;
        }
        this.place(m);
      }
    }

    targetable(m, def) {
      if (m.invisible || m.hp <= 0) return false;
      if (MONSTERS[m.type].flying && !def.air) return false;
      if (def.airOnly && !MONSTERS[m.type].flying) return false;
      return true;
    }

    updateTowers(dt) {
      // Gold Mines pay out once a second: 1, 2 or 5 gold by level.
      for (const t of this.towers) {
        const gps = TOWERS[t.type].goldPerSec;
        if (!gps) continue;
        t.mineTimer = (t.mineTimer || 0) + dt;
        if (t.mineTimer < 1) continue;
        t.mineTimer -= 1;
        const amount = gps[t.level - 1];
        const owner = this.players[t.side];
        owner.gold += amount;
        owner.stats.mineGold += amount;
        this.effects.push({ kind: 'float', x: t.x, y: t.y - 18, text: '+' + amount, until: this.t + 0.8, born: this.t });
      }
      // War Drum and War Banner buffs.
      for (const t of this.towers) { t.buff = 1; t.haste = 1; t.expose = 0; }
      for (const b of this.towers) {
        const bd = towerDef(b);
        if (!bd.haste) continue;
        const r = this.range(b);
        // Banners don't stack: a tower near two banners gets the bonus once.
        for (const t of this.towers) {
          if (t === b || t.side !== b.side || Math.hypot(t.x - b.x, t.y - b.y) > r) continue;
          t.haste = Math.max(t.haste, 1 + bd.haste);
          t.expose = Math.max(t.expose, bd.expose);
        }
      }
      for (const d of this.towers) {
        const dd = towerDef(d);
        if (!dd.buffAura) continue;
        const r = this.range(d);
        for (const t of this.towers) if (t !== d && t.side === d.side && Math.hypot(t.x - d.x, t.y - d.y) <= r) t.buff += dd.buffAura * (1 + 0.5 * (d.level - 1));
      }

      for (const t of this.towers) {
        const def = towerDef(t);
        const r = this.range(t);
        const lvl = Math.pow(RULES.upgradeDamage, t.level - 1);

        if (def.slowAura) {
          for (const m of this.monsters) {
            if (m.side === t.side && Math.hypot(m.x - t.x, m.y - t.y) <= r) { m.slow = Math.min(m.slow, def.slowAura); m.slowUntil = this.t + 0.2; }
          }
        }
        if (def.poisonAura) {
          for (const m of this.monsters.slice()) {
            if (m.side === t.side && !MONSTERS[m.type].flying && Math.hypot(m.x - t.x, m.y - t.y) <= r) this.damage(m, def.poisonAura * lvl * t.buff * dt, null);
          }
        }
        if (!def.rate) continue;

        t.cooldown -= dt;
        if (t.cooldown > 0) continue;

        if (def.stun) {
          const hit = this.monsters.filter((m) => m.side === t.side && this.targetable(m, def) && Math.hypot(m.x - t.x, m.y - t.y) <= r);
          if (!hit.length) continue;
          for (const m of hit) { m.stunUntil = this.t + def.stun; this.damage(m, def.damage * lvl * t.buff, def.attack, t.expose, t); }
          this.effects.push({ kind: 'ring', x: t.x, y: t.y, r, color: def.color, until: this.t + 0.4 });
          t.cooldown = def.rate / (t.haste || 1);
          continue;
        }

        // Aim at the monster closest to leaking.
        let target = null;
        for (const m of this.monsters) {
          if (m.side !== t.side || !this.targetable(m, def)) continue;
          if (Math.hypot(m.x - t.x, m.y - t.y) > r) continue;
          if (!target || m.d / PATH_INFO[m.path].length > target.d / PATH_INFO[target.path].length) target = m;
        }
        if (!target) continue;
        t.cooldown = def.rate / (t.haste || 1);
        const dmg = def.damage * lvl * t.buff;
        const style = t.school || t.type;
        const travel = style === 'cannon' ? 0.3 : style === 'lightning' ? 0.12 : 0.18;
        this.effects.push({ kind: 'shot', style, x1: t.x, y1: t.y - 14, x2: target.x, y2: target.y, color: def.color, born: this.t, until: this.t + travel });

        if (def.splash) {
          this.effects.push({ kind: 'blast', x: target.x, y: target.y, r: def.splash, color: def.color, born: this.t + 0.3, until: this.t + 0.6 });
          const tx = target.x, ty = target.y;
          for (const m of this.monsters.slice()) {
            if (m.side === t.side && this.targetable(m, def) && Math.hypot(m.x - tx, m.y - ty) <= def.splash) this.damage(m, dmg, def.attack, t.expose, t);
          }
        } else if (def.chain) {
          const hitSet = new Set([target]);
          let cur = target;
          this.damage(cur, dmg, def.attack, t.expose, t);
          for (let j = 0; j < def.chain; j++) {
            let next = null, best = 80;
            for (const m of this.monsters) {
              if (hitSet.has(m) || m.side !== t.side || !this.targetable(m, def)) continue;
              const dd = Math.hypot(m.x - cur.x, m.y - cur.y);
              if (dd < best) { best = dd; next = m; }
            }
            if (!next) break;
            this.effects.push({ kind: 'shot', style: 'lightning', x1: cur.x, y1: cur.y, x2: next.x, y2: next.y, color: def.color, born: this.t, until: this.t + 0.12 });
            hitSet.add(next);
            this.damage(next, dmg * Math.pow(0.7, j + 1), def.attack, t.expose, t);
            cur = next;
          }
        } else {
          if (def.slowOnHit) { target.slow = Math.min(target.slow, def.slowOnHit); target.slowUntil = this.t + 1.5; }
          this.damage(target, dmg, def.attack, t.expose, t);
        }
      }
    }

    range(t) {
      const d = towerDef(t);
      if (d.rangePerLevel) return d.range + d.rangePerLevel * (t.level - 1);
      return d.range * Math.pow(RULES.upgradeRange, t.level - 1);
    }

    // ---- online play: the host sends snapshots, the friend draws them ----
    snapshot() {
      const r = (v) => Math.round(v);
      return {
        t: Math.round(this.t * 100) / 100, nextIncomeAt: this.nextIncomeAt, winner: this.winner,
        players: this.players.map((p) => [r(p.gold), p.income, p.lives, p.sent, STAT_KEYS.map((k) => p.stats[k])]),
        towers: this.towers.map((t) => [t.id, t.side, t.type, t.col, t.row, t.level, t.spent, t.school || '', t.prey || '']),
        monsters: this.monsters.map((m) => [m.id, m.type, m.side, r(m.x), r(m.y), r(m.hp), m.maxHp,
          (m.slowUntil > this.t ? 1 : 0) | (m.stunUntil > this.t ? 2 : 0) | (m.invisible ? 4 : 0)]),
        effects: this.effects.map((e) => {
          const o = Object.assign({}, e);
          for (const k of ['x', 'y', 'x1', 'y1', 'x2', 'y2']) if (k in o) o[k] = r(o[k]);
          return o;
        }),
      };
    }

    loadSnapshot(s) {
      this.t = s.t; this.nextIncomeAt = s.nextIncomeAt; this.winner = s.winner;
      this.enraged = s.t >= RULES.enrageAt;
      s.players.forEach(([gold, income, lives, sent, stats], i) => {
        Object.assign(this.players[i], { gold, income, lives, sent });
        STAT_KEYS.forEach((k, j) => { this.players[i].stats[k] = stats[j]; });
      });
      this.towers = s.towers.map(([id, side, type, col, row, level, spent, school, prey]) => ({
        id, side, type, col, row, level, spent, school: school || undefined, prey: prey || undefined, cooldown: 0, buff: 1,
        x: side * SIDE_W + col * CELL + CELL / 2, y: row * CELL + CELL / 2,
      }));
      // Keep existing monsters so they can glide smoothly between snapshots.
      const old = new Map(this.monsters.map((m) => [m.id, m]));
      this.monsters = s.monsters.map(([id, type, side, x, y, hp, maxHp, f]) => {
        const m = old.get(id) || { id, type, side, x, y };
        Object.assign(m, { hp, maxHp, tx: x, ty: y, invisible: !!(f & 4),
          slowUntil: f & 1 ? s.t + 1 : 0, stunUntil: f & 2 ? s.t + 1 : 0 });
        return m;
      });
      this.effects = s.effects;
    }

    // Move monsters toward their latest reported position (friend's side only).
    smooth(dt) {
      const k = Math.min(1, dt * 15);
      for (const m of this.monsters) {
        if (m.tx === undefined) continue;
        if (Math.hypot(m.tx - m.x, m.ty - m.y) > 60) { m.x = m.tx; m.y = m.ty; continue; }
        m.x += (m.tx - m.x) * k;
        m.y += (m.ty - m.y) * k;
      }
    }

    // attack: the tower's attack type; the monster's armor class sets the multiplier.
    // expose: monsters hit by towers near a War Banner take extra damage for 3 seconds.
    damage(m, amount, attack, expose, tower) {
      if (m.hp <= 0) return;
      const def = MONSTERS[m.type];
      if (expose) { m.expose = m.exposeUntil > this.t ? Math.max(m.expose, expose) : expose; m.exposeUntil = this.t + 3; }
      const extra = m.exposeUntil > this.t ? m.expose : 0;
      // Remember which kinds of tower hit it (for achievements).
      if (tower) (m.hitBy = m.hitBy || new Set()).add(tower.type);
      // Armor class: 150% against its weakness, 75% when resisted, else 100%.
      const row = TD.DAMAGE_TABLE[attack];
      // Slayer Tower: bonus against its prey class.
      const prey = tower && tower.prey === def.armor ? 1 + PREY_BONUS[tower.level - 1] : 1;
      m.hp -= amount * (row ? row[def.armor] : 1) * (1 + extra) * prey;
      if (m.hp <= 0) this.kill(m);
    }

    kill(m) {
      const i = this.monsters.indexOf(m);
      if (i < 0) return;
      this.monsters.splice(i, 1);
      const def = MONSTERS[m.type];
      const defender = this.players[m.side];
      defender.gold += def.bounty;
      defender.kills++;
      defender.stats.kills++;
      defender.stats.bountyGold += def.bounty;
      if (m.type === 'dragon') {
        defender.stats.dragonKills++;
        if (m.hitBy && m.hitBy.size === 1 && m.hitBy.has('archer')) defender.stats.archerDragonKills++;
      }
      this.effects.push({ kind: 'float', x: m.x, y: m.y - 10, text: '+' + def.bounty, until: this.t + 0.8, born: this.t });
      this.effects.push({ kind: 'poof', x: m.x, y: m.y, size: def.size, color: def.color, seed: m.id, born: this.t, until: this.t + 0.5 });
      for (const o of this.monsters) {
        const od = MONSTERS[o.type];
        if (od.corpseHeal && o.side === m.side && Math.hypot(o.x - m.x, o.y - m.y) < 80) o.hp = Math.min(o.maxHp, o.hp + od.corpseHeal);
      }
      if (def.splitInto) {
        for (let k = 0; k < def.splitInto.n; k++) this.spawn(m.side, m.path, def.splitInto.type, m.owner, 1, Math.max(0, m.d - k * 12));
      }
    }
  }

  Object.assign(TD, { Game, COLS, ROWS, BUILDABLE, PATH_INFO, pathPos });
})(globalThis.TD = globalThis.TD || {});
