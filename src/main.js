// Wires the simulation to the screen, mouse and keyboard.
(function (TD) {
  'use strict';
  const { SIDE_W, H, CELL, TOWERS, MAGE_PATHS, MONSTERS, TOWER_LIST, SEND_LIST, RULES, towerDef } = TD;
  const BUILD_KEYS = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i'];
  const SEND_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  const STEP = 1 / 30;
  const $ = (id) => document.getElementById(id);

  const canvas = $('board');
  const ctx = canvas.getContext('2d');
  const ui = { me: 0, mode: 'solo', placing: null, hover: null, selected: null, opponentName: 'Computer', paused: false, ended: false,
    rematch: { mine: false, theirs: false, gone: false },
    opponent: null, skins: [null, null], finished: null };
  const P = TD.Profile;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let game = null, ai = null, demoAi = null, last = 0, acc = 0;
  let room = null, session = null;
  const params = new URLSearchParams(location.search);

  // ---- start screen ----
  function showStart() {
    closeRoom();
    game = null;
    $('start').classList.remove('hidden');
    $('end').classList.add('hidden');
    lobby('');
    showProfileBar();
  }

  // ---- profile: name, rank, gems, achievements, skins, records ----
  function showProfileBar() {
    const p = P.get(), r = P.rankFor(p.gemsEarned), next = P.nextRank(p.gemsEarned);
    $('name').value = p.name;
    $('rank-badge').innerHTML = `<span class="rank" style="color:${r.color}">${r.name}</span> · <span class="gems">💎 ${p.gems}</span>` +
      (next ? ` <span class="hint">(${next.gems - p.gemsEarned} more to ${next.name})</span>` : '');
  }
  $('name').addEventListener('change', () => { P.setName($('name').value); showProfileBar(); });

  function openPanel(title, html) {
    $('pp-title').textContent = title;
    $('pp-body').innerHTML = html;
    $('profile-panel').classList.remove('hidden');
  }
  $('pp-close').onclick = () => { $('profile-panel').classList.add('hidden'); showProfileBar(); };

  $('btn-achievements').onclick = () => {
    const p = P.get();
    const got = P.ACHIEVEMENTS.filter((a) => p.achievements[a.id]).length;
    openPanel('Achievements', `<p class="hint">${got} of ${P.ACHIEVEMENTS.length} earned. Each one pays gems once. Every match also pays ${P.MATCH_GEMS.win} gems for a win, ${P.MATCH_GEMS.loss} for a loss.</p>` +
      P.ACHIEVEMENTS.map((a) => {
        const t = P.TIERS[a.tier], when = p.achievements[a.id];
        return `<div class="ach${when ? '' : ' locked'}"><span class="tier" style="color:${t.color}">${t.name}</span>
          <span class="what"><b>${a.name}</b>${a.text}</span><span class="gems">💎 ${t.gems}</span>${when ? `<span class="got">✓ ${when}</span>` : ''}</div>`;
      }).join(''));
  };

  function showSkins() {
    const p = P.get();
    openPanel('Tower skins', `<p class="hint">Skins change how your towers look to both players. They never change how towers fight. You have <span class="gems">💎 ${p.gems}</span>.</p><div class="skins">` +
      P.SKINS.map((s) => {
        const owned = p.owned.includes(s.id), on = p.skin === s.id;
        const label = on ? 'In use' : owned ? 'Use' : `Buy · 💎 ${s.cost}`;
        return `<div class="skin${on ? ' on' : ''}"><canvas width="96" height="96" data-skin="${s.id}"></canvas><b>${s.name}</b><br>
          <button data-buy="${s.id}" ${on || (!owned && p.gems < s.cost) ? 'disabled' : ''}>${label}</button></div>`;
      }).join('') + '</div>');
    const demo = new TD.Game(1);
    for (const c of $('pp-body').querySelectorAll('canvas')) {
      TD.drawTinted(c.getContext('2d'), P.skin(c.dataset.skin).tint, 96, 96, (g) =>
        [['archer', 26, 44], ['mage', 70, 44], ['cannon', 48, 80]].forEach(([type, x, y], i) =>
          TD.Art.tower(g, demo, { id: i, side: 0, type, x, y, level: 3 }, TD.towerDef({ type }))));
    }
    for (const b of $('pp-body').querySelectorAll('[data-buy]')) b.onclick = () => {
      const r = P.buySkin(b.dataset.buy);
      if (!r.ok) toast(r.reason);
      showSkins();
    };
  }
  $('btn-skins').onclick = showSkins;

  $('btn-records').onclick = () => {
    const p = P.get(), b = p.bests;
    const rows = Object.values(p.record).map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.w}</td><td class="num">${r.l}</td><td class="num">${r.d}</td></tr>`).join('');
    const mmss = (s) => `${Math.floor(s / 60)}m ${Math.floor(s % 60)}s`;
    openPanel('Records', `<h3>Head to head</h3>` + (rows ? `<table class="stats"><tr><th>Opponent</th><th>Wins</th><th>Losses</th><th>Draws</th></tr>${rows}</table>` : '<p class="hint">No matches yet.</p>') +
      `<h3>Personal bests</h3><table class="stats">
        <tr><td>Fastest win</td><td class="num">${b.fastestWin !== undefined ? mmss(b.fastestWin) : '–'}</td></tr>
        <tr><td>Most monsters sent</td><td class="num">${b.mostSent ?? '–'}</td></tr>
        <tr><td>Highest income</td><td class="num">${b.peakIncome ?? '–'}</td></tr>
        <tr><td>Most kills</td><td class="num">${b.mostKills ?? '–'}</td></tr></table>`);
  };

  function lobby(html, isError) {
    $('lobby').innerHTML = html;
    $('lobby').classList.toggle('error', !!isError);
  }

  function closeRoom() {
    if (room) room.close();
    room = null;
    session = null;
  }

  $('btn-solo').onclick = () => {
    closeRoom();
    beginMatch('solo', 0, Math.floor(Math.random() * 1e9));
  };

  $('btn-host').onclick = () => {
    if (typeof Peer === 'undefined') return lobby('Online play could not load. Check your internet connection.', true);
    closeRoom();
    lobby('Creating a room…');
    room = TD.Net.hostRoom({
      onCode: (code) => lobby(`Send this room code to your friend:<b class="code">${code}</b>Waiting for them to join…`),
      onGuest: (conn) => {
        if (session) { conn.close(); return; } // one friend per room
        lobby('Your friend joined. Starting…');
        session = TD.Net.serveFriend(conn, {
          me: P.publicInfo(),
          onStart: (seed, them) => beginMatch('host', 0, seed, them),
          onClose: friendLeft,
          onRematchAsked: theyWantRematch,
        });
      },
      onError: (text) => lobby(text, true),
    });
  };

  function join() {
    const code = TD.Net.cleanCode($('join-code').value);
    if (code.length < 4) return lobby('Type the room code your friend sent you.', true);
    if (typeof Peer === 'undefined') return lobby('Online play could not load. Check your internet connection.', true);
    closeRoom();
    lobby('Joining room ' + code + '…');
    room = TD.Net.joinRoom(code, {
      onOpen: (conn) => {
        lobby('Connected. Starting…');
        session = TD.Net.followHost(conn, {
          me: P.publicInfo(),
          onStart: (seed, them) => beginMatch('guest', 1, seed, them),
          onSnap: (snap) => { if (game) game.loadSnapshot(snap); },
          onError: toast,
          onClose: friendLeft,
          onRematchAsked: theyWantRematch,
        });
      },
      onError: (text) => { if (!game) lobby(text, true); },
    });
  }
  $('btn-join').onclick = join;
  $('join-code').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') join(); });

  function friendLeft() {
    if (!game) return;
    ui.rematch.gone = true;
    if (!ui.ended) {
      ui.ended = true;
      $('end-title').textContent = 'Disconnected';
      $('end-text').textContent = 'The connection to your friend was lost.';
      $('end-stats').innerHTML = '';
      $('end-rewards').innerHTML = '';
      $('end').classList.remove('hidden');
    }
    updateRematch();
  }

  function beginMatch(mode, me, seed, them) {
    game = new TD.Game(seed);
    ai = mode === 'solo' ? new TD.AI(game, 1, 0.5) : null;
    // ?demo=1 lets the computer play your side too, to watch a match.
    demoAi = mode !== 'guest' && params.get('demo') ? new TD.AI(game, me, 0.5) : null;
    Object.assign(ui, { me, mode, placing: null, hover: null, selected: null, paused: false, ended: false,
      opponentName: mode === 'solo' ? 'Computer' : (them && them.name) || 'Friend',
      opponent: mode === 'solo' ? { key: 'computer', name: 'Computer', rank: '' } : { key: 'friend:' + ((them && them.id) || 'unknown'), name: (them && them.name) || 'Friend', rank: (them && them.rank) || '' },
      finished: null,
      rematch: { mine: false, theirs: false, gone: false } });
    ui.skins[me] = P.skin(P.get().skin).tint;
    ui.skins[1 - me] = mode === 'solo' ? null : P.skin(them && them.skin).tint;
    $('start').classList.add('hidden');
    $('end').classList.add('hidden');
    $('profile-panel').classList.add('hidden');
    buildButtons();
    // ?skip=120 fast-forwards the match, for testing.
    const skip = mode === 'solo' ? Number(params.get('skip') || 0) : 0;
    for (let t = 0; t < skip; t += STEP) { ai.update(); if (demoAi) demoAi.update(); game.step(STEP); }
    last = performance.now();
    acc = 0;
    return game;
  }

  // ---- buttons ----
  function buildButtons() {
    $('build').innerHTML = '';
    TOWER_LIST.forEach((t, i) => {
      const d = TOWERS[t];
      const b = document.createElement('button');
      b.dataset.cost = d.cost;
      b.dataset.tower = t;
      b.title = describeTower(d) + (t === 'mage' ? '. First upgrade: Frost, Fire or Arcane' : t === 'slayer' ? `. First upgrade picks an armor class to hunt: +${TD.PREY_BONUS[1] * 100}% damage to it, +${TD.PREY_BONUS[2] * 100}% at level 3` : '');
      b.innerHTML = `<span class="key">${BUILD_KEYS[i].toUpperCase()}</span><span class="name" style="color:${d.color}">${d.name}</span><span class="meta">${d.cost} gold${d.attack ? ' · ' + TD.ATTACK_NAMES[d.attack] : ''}</span>`;
      b.onclick = () => startPlacing(t);
      $('build').appendChild(b);
    });
    $('send').innerHTML = '';
    SEND_LIST.forEach((m, i) => {
      const d = MONSTERS[m];
      const b = document.createElement('button');
      b.dataset.cost = d.cost;
      b.title = describeMonster(d);
      b.innerHTML = `<span class="key">${SEND_KEYS[i]}</span><span class="name" style="color:${d.color}">${d.name}</span><span class="meta">${d.cost}g · +${d.income} · ${TD.ARMOR_NAMES[d.armor]}</span>`;
      b.onclick = () => doSend(m);
      $('send').appendChild(b);
    });
  }

  // "150% Cloth, 50% Plate": only the entries that differ from normal damage.
  function matchups(row, names) {
    return Object.entries(row).filter(([, v]) => v !== 1).map(([k, v]) => `${Math.round(v * 100)}% ${names[k]}`).join(', ') || 'normal damage';
  }

  function describeTower(d) {
    if (d.goldPerSec) return `Makes ${d.goldPerSec.map((g, i) => g + ' gold a second at level ' + (i + 1)).join(', ')}. Does not attack`;
    if (d.haste) return `Towers in range attack ${d.haste * 100}% faster, and monsters they hit take ${d.expose * 100}% more damage for 3s. Range ${d.range}, +${d.rangePerLevel} per upgrade. Does not attack`;
    const bits = [d.attack === 'pure' ? 'Pure attack (full damage to every armor class)' : `${TD.ATTACK_NAMES[d.attack]} attack (${matchups(TD.DAMAGE_TABLE[d.attack], TD.ARMOR_NAMES)})`, `Range ${d.range}`];
    if (d.damage) bits.push(`Damage ${d.damage}`);
    if (d.rate) bits.push(`every ${d.rate}s`);
    bits.push(d.airOnly ? 'flying only' : d.air ? 'hits flying' : 'ground only');
    if (d.splash) bits.push('splash damage');
    if (d.chain) bits.push(`chains to ${d.chain} more`);
    if (d.slowAura) bits.push('slows monsters in range');
    if (d.slowOnHit) bits.push('slows on hit');
    if (d.buffAura) bits.push(`+${d.buffAura * 100}% damage to nearby towers`);
    if (d.poisonAura) bits.push(`poisons for ${d.poisonAura}/s`);
    if (d.stun) bits.push(`stops monsters for ${d.stun}s`);
    return bits.join(', ');
  }

  function describeMonster(d) {
    const bits = [`${d.hp} health`, `speed ${d.speed}`];
    const vs = {};
    for (const [atk, row] of Object.entries(TD.DAMAGE_TABLE)) vs[atk] = row[d.armor];
    bits.unshift(`${TD.ARMOR_NAMES[d.armor]} armor (${matchups(vs, TD.ATTACK_NAMES)})`);
    if (d.flying) bits.push('flying');
    if (d.regen) bits.push('regenerates');
    if (d.healAura) bits.push('heals nearby monsters');
    if (d.speedAura) bits.push('speeds up nearby monsters');
    if (d.invisible) bits.push('turns invisible');
    if (d.corpseHeal) bits.push('heals when nearby monsters die');
    if (d.splitInto) bits.push(`splits into ${d.splitInto.n} skeletons`);
    bits.push(`costs ${d.leak} ${d.leak > 1 ? 'lives' : 'life'} if it gets through`);
    return bits.join(', ');
  }

  function startPlacing(t) { ui.placing = ui.placing === t ? null : t; ui.selected = null; }
  function doSend(m) { act({ type: 'send', monster: m }); }

  function act(cmd) {
    if (!game || game.winner !== null || ui.ended) return;
    if (ui.mode === 'guest') {
      // The host decides; it replies only if the order fails.
      if (cmd.type === 'build' && !game.canBuildAt(ui.me, cmd.col, cmd.row)) { toast('Can\'t build there'); return { ok: false }; }
      session.send(cmd);
      return { ok: true };
    }
    const r = game.apply(ui.me, cmd);
    if (!r.ok) toast(r.reason);
    return r;
  }

  let toastTimer = 0;
  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1200);
  }

  // ---- mouse ----
  function cellAt(ev) {
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) * (canvas.width / r.width);
    const y = (ev.clientY - r.top) * (canvas.height / r.height);
    const lx = x - ui.me * SIDE_W;
    if (lx < 0 || lx >= SIDE_W || y < 0 || y >= H) return null;
    return { col: Math.floor(lx / CELL), row: Math.floor(y / CELL) };
  }

  canvas.addEventListener('mousemove', (ev) => { ui.hover = cellAt(ev); });
  canvas.addEventListener('mouseleave', () => { ui.hover = null; });
  canvas.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ui.placing = null; ui.selected = null; });
  canvas.addEventListener('click', (ev) => {
    if (!game) return;
    const c = cellAt(ev);
    if (!c) return;
    if (ui.placing) {
      const r = act({ type: 'build', tower: ui.placing, col: c.col, row: c.row });
      if (r && r.ok && !ev.shiftKey) ui.placing = null;
      return;
    }
    const t = game.towers.find((x) => x.side === ui.me && x.col === c.col && x.row === c.row);
    ui.selected = t ? t.id : null;
  });

  // ---- keyboard ----
  window.addEventListener('keydown', (ev) => {
    if (!game) return;
    if (ev.target && ev.target.tagName === 'INPUT') return;
    const k = ev.key.toLowerCase();
    const bi = BUILD_KEYS.indexOf(k);
    const si = SEND_KEYS.indexOf(k);
    if (bi >= 0 && TOWER_LIST[bi]) startPlacing(TOWER_LIST[bi]);
    else if (si >= 0 && SEND_LIST[si]) doSend(SEND_LIST[si]);
    else if (k === 'escape') { ui.placing = null; ui.selected = null; }
    else if (k === 'a' && ui.selected) {
      const t = game.towers.find((x) => x.id === ui.selected);
      if (t && t.type === 'mage' && !t.school) toast('Pick Frost, Fire or Arcane below');
      else if (t && t.type === 'slayer' && !t.prey) toast('Pick the armor class to hunt below');
      else act({ type: 'upgrade', id: ui.selected });
    }
    else if (k === 's' && ui.selected) { act({ type: 'sell', id: ui.selected }); ui.selected = null; }
    else if (k === 'p' && ui.mode === 'solo') ui.paused = !ui.paused;
  });

  // ---- HUD ----
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return s + 's'; }
  function clock(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  function updateHud() {
    const me = game.players[ui.me], them = game.players[1 - ui.me];
    const stats = (p) => `<span>Lives <b>${p.lives}</b></span><span>Gold <b>${Math.floor(p.gold)}</b></span><span>Income <b>${p.income}</b></span>`;
    const myRank = P.rankFor(P.get().gemsEarned).name;
    $('stats-me').innerHTML = `<span style="color:#ffd54f">${esc(P.get().name)} <small class="hint">${myRank}</small></span>` + stats(me);
    $('stats-them').innerHTML = stats(them) + `<span style="color:#e57373">${esc(ui.opponentName)}${ui.opponent && ui.opponent.rank ? ` <small class="hint">${esc(ui.opponent.rank)}</small>` : ''}</span>`;
    const left = RULES.enrageAt - game.t;
    const rage = left <= 0 ? ' · <b class="rage">ENRAGED</b>' : left <= 120 ? ` · <span class="rage">enraged in ${clock(left)}</span>` : '';
    $('clock').innerHTML = `Time ${clock(game.t)} · income in ${fmt(game.nextIncomeAt - game.t)}${rage}${ui.paused ? ' · <b>PAUSED (P)</b>' : ''}`;

    for (const b of document.querySelectorAll('#build button, #send button')) {
      b.disabled = me.gold < Number(b.dataset.cost);
      b.classList.toggle('active', b.dataset.tower !== undefined && b.dataset.tower === ui.placing);
    }

    const t = game.towers.find((x) => x.id === ui.selected);
    const body = $('selected-body');
    const key = t ? `${t.id}:${t.level}:${me.gold >= game.upgradeCost(t)}` : 'none';
    if (body.dataset.key === key) return;
    body.dataset.key = key;
    if (!t) { body.className = 'hint'; body.textContent = 'Click one of your towers to upgrade or sell it.'; ui.selected = null; return; }
    const d = towerDef(t);
    body.className = '';
    const canUp = t.level < RULES.maxLevel;
    const cost = game.upgradeCost(t), poor = me.gold < cost ? 'disabled' : '';
    const picking = t.type === 'mage' && !t.school;
    const hunting = t.type === 'slayer' && !t.prey;
    let up = '<span class="hint">Max level</span>';
    if (picking) {
      up = Object.entries(MAGE_PATHS).map(([id, m]) => `<button data-school="${id}" title="${m.blurb}" ${poor}><span class="name" style="color:${m.color}">${m.name.replace(' Tower', '')}</span><span class="meta">${cost}g · ${m.blurb}</span></button>`).join('');
    } else if (hunting) {
      up = Object.keys(TD.PREY_COLORS).map((a) => `<button data-prey="${a}" ${poor}><span class="name" style="color:${TD.PREY_COLORS[a]}">${TD.ARMOR_NAMES[a]}</span><span class="meta">${cost}g · +${TD.PREY_BONUS[1] * 100}% vs ${TD.ARMOR_NAMES[a]}</span></button>`).join('');
    } else if (canUp) {
      up = `<button id="btn-up" ${poor}>Upgrade (A) · ${cost}g</button>`;
    }
    body.innerHTML = `<div><b style="color:${d.color}">${d.name}</b> · level ${t.level}</div><div class="hint">${describeTower(d)}${t.prey ? `. Hunts <b style="color:${TD.PREY_COLORS[t.prey]}">${TD.ARMOR_NAMES[t.prey]}</b>: +${TD.PREY_BONUS[t.level - 1] * 100}% damage` : ''}</div>
      <div class="row">${up}<button id="btn-sell">Sell (S) · ${Math.floor(t.spent * RULES.sellRefund)}g</button></div>`;
    if (hunting) for (const b of body.querySelectorAll('[data-prey]')) b.onclick = () => act({ type: 'upgrade', id: t.id, prey: b.dataset.prey });
    else if (picking) for (const b of body.querySelectorAll('[data-school]')) b.onclick = () => act({ type: 'upgrade', id: t.id, school: b.dataset.school });
    else if (canUp) $('btn-up').onclick = () => act({ type: 'upgrade', id: t.id });
    $('btn-sell').onclick = () => { act({ type: 'sell', id: t.id }); ui.selected = null; };
  }

  // ---- end of match: stats, rematch ----
  // Each row: label, how to read it from a player, and whether more is better (null: no highlight).
  const STAT_ROWS = [
    ['Monsters sent', (p) => p.sent, true],
    ['Gold spent on sends', (p) => p.stats.sendGold, true],
    ['Gold spent on towers', (p) => p.stats.towerGold, null],
    ['Towers built', (p) => p.stats.built, null],
    ['Peak income', (p) => p.stats.peakIncome, true],
    ['Gold from income', (p) => p.stats.incomeGold, true],
    ['Gold from mines', (p) => p.stats.mineGold, true],
    ['Gold from kills', (p) => p.stats.bountyGold, true],
    ['Monsters killed', (p) => p.stats.kills, true],
    ['Lives lost', (p) => p.stats.livesLost, false],
  ];

  function showEnd() {
    ui.ended = true;
    const w = game.winner;
    $('end-title').textContent = w === 'draw' ? 'Draw!' : w === ui.me ? 'Victory!' : 'Defeat';
    const mins = Math.floor(game.t / 60), secs = Math.floor(game.t % 60);
    $('end-text').textContent = `The match lasted ${mins}m ${secs}s.`;
    // Record the result once, and show gems, achievements and the head-to-head record.
    if (!ui.finished && !params.get('demo')) ui.finished = P.finishMatch({ game, me: ui.me, opponent: ui.opponent, online: ui.mode !== 'solo' });
    const f = ui.finished;
    $('end-rewards').innerHTML = !f ? '' :
      `<p class="record">Your record vs ${esc(ui.opponent.name)}: <b>${f.record.w}</b> ${f.record.w === 1 ? 'win' : 'wins'}, <b>${f.record.l}</b> ${f.record.l === 1 ? 'loss' : 'losses'}${f.record.d ? `, ${f.record.d} ${f.record.d === 1 ? 'draw' : 'draws'}` : ''}</p>` +
      `<p><span class="gems">+${f.gems} 💎</span>${f.rankUp ? ` · <span class="new">New rank: ${f.rankUp.name}!</span>` : ''}${f.newBests.length ? ` · <span class="new">New best: ${f.newBests.join(', ')}</span>` : ''}</p>` +
      f.earned.map((a) => `<div class="ach"><span class="tier" style="color:${P.TIERS[a.tier].color}">${P.TIERS[a.tier].name}</span><span class="what"><b class="new">${a.name}</b>${a.text}</span><span class="gems">💎 ${P.TIERS[a.tier].gems}</span></div>`).join('');
    const me = game.players[ui.me], them = game.players[1 - ui.me];
    const cell = (v, o, more) => `<td class="num${more !== null && v !== o && (v > o) === more ? ' best' : ''}">${Math.round(v).toLocaleString()}</td>`;
    $('end-stats').innerHTML = `<tr><th></th><th>You</th><th>${esc(ui.opponentName)}</th></tr>` +
      STAT_ROWS.map(([label, get, more]) => {
        const a = get(me), b = get(them);
        return `<tr><td>${label}</td>${cell(a, b, more)}${cell(b, a, more)}</tr>`;
      }).join('');
    $('end').classList.remove('hidden');
    updateRematch();
  }

  function updateRematch() {
    const r = ui.rematch, online = ui.mode !== 'solo';
    const btn = $('rematch');
    let status = '';
    if (online && r.gone) status = 'Your friend left the game.';
    else if (online && r.mine && r.theirs) status = 'Starting…';
    else if (online && r.mine) status = 'Waiting for your friend to accept…';
    else if (online && r.theirs) status = 'Your friend wants a rematch!';
    $('end-status').textContent = status;
    btn.textContent = online && r.theirs && !r.mine ? 'Accept rematch' : 'Rematch';
    btn.disabled = !game || game.winner === null || (online && (r.gone || r.mine));
  }

  function theyWantRematch() {
    ui.rematch.theirs = true;
    updateRematch();
  }

  $('rematch').onclick = () => {
    if (!game || game.winner === null) return;
    if (ui.mode === 'solo') return beginMatch('solo', 0, Math.floor(Math.random() * 1e9));
    if (!session || ui.rematch.gone || ui.rematch.mine) return;
    ui.rematch.mine = true;
    updateRematch();
    session.requestRematch(); // the new match starts when both have asked
  };
  $('menu').onclick = showStart;

  // ---- main loop ----
  function frame(now) {
    if (game) {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (ui.mode === 'guest') {
        game.smooth(dt);
      } else if (!ui.paused && game.winner === null && !ui.ended) {
        acc += dt;
        while (acc >= STEP) {
          if (ai) ai.update();
          if (demoAi) demoAi.update();
          game.step(STEP);
          acc -= STEP;
        }
        if (session) { if (game.winner !== null) session.flush(); else session.pump(now); }
      }
      if (game.winner !== null && !ui.ended) showEnd();
      TD.draw(ctx, game, ui);
      updateHud();
    }
    requestAnimationFrame(frame);
  }

  TD.currentGame = () => game; // for tests in the browser console

  showStart();
  if (params.get('play')) $('btn-solo').onclick();
  requestAnimationFrame(frame);
})(globalThis.TD = globalThis.TD || {});
