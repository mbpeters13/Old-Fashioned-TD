// Wires the simulation to the screen, mouse and keyboard.
(function (TD) {
  'use strict';
  const { SIDE_W, H, CELL, TOWERS, MONSTERS, FACTIONS, RULES } = TD;
  const STEP = 1 / 30;
  const $ = (id) => document.getElementById(id);

  const canvas = $('board');
  const ctx = canvas.getContext('2d');
  const ui = { me: 0, mode: 'solo', placing: null, hover: null, selected: null, opponentName: 'Computer', paused: false, ended: false };
  let game = null, ai = null, demoAi = null, last = 0, acc = 0;
  let chosenFaction = 'humans', room = null, session = null;
  const params = new URLSearchParams(location.search);

  // ---- start screen ----
  function showStart() {
    closeRoom();
    game = null;
    $('start').classList.remove('hidden');
    $('end').classList.add('hidden');
    lobby('');
    const box = $('factions');
    box.innerHTML = '';
    for (const [id, f] of Object.entries(FACTIONS)) {
      const b = document.createElement('button');
      b.className = id === chosenFaction ? 'chosen' : '';
      b.innerHTML = `<span class="name" style="color:${f.color}">${f.name}</span><span class="meta">${f.towers.map((t) => TOWERS[t].name).join(', ')}</span>`;
      b.onclick = () => { chosenFaction = id; showStart(); };
      box.appendChild(b);
    }
  }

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
    const names = Object.keys(FACTIONS);
    beginMatch('solo', 0, [chosenFaction, names[Math.floor(Math.random() * names.length)]], Math.floor(Math.random() * 1e9));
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
          hostFaction: chosenFaction,
          onStart: (factions, seed) => beginMatch('host', 0, factions, seed),
          onClose: friendLeft,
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
          faction: chosenFaction,
          onStart: (factions, seed) => beginMatch('guest', 1, factions, seed),
          onSnap: (snap) => { if (game) game.loadSnapshot(snap); },
          onError: toast,
          onClose: friendLeft,
        });
      },
      onError: (text) => { if (!game) lobby(text, true); },
    });
  }
  $('btn-join').onclick = join;
  $('join-code').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') join(); });

  function friendLeft() {
    if (!game || ui.ended) return;
    ui.ended = true;
    $('end-title').textContent = 'Disconnected';
    $('end-text').textContent = 'The connection to your friend was lost.';
    $('end').classList.remove('hidden');
  }

  function beginMatch(mode, me, factions, seed) {
    game = new TD.Game(factions, seed);
    ai = mode === 'solo' ? new TD.AI(game, 1, 0.5) : null;
    // ?demo=1 lets the computer play your side too, to watch a match.
    demoAi = mode !== 'guest' && params.get('demo') ? new TD.AI(game, me, 0.5) : null;
    Object.assign(ui, { me, mode, placing: null, hover: null, selected: null, paused: false, ended: false,
      opponentName: mode === 'solo' ? 'Computer' : 'Friend' });
    $('start').classList.add('hidden');
    $('end').classList.add('hidden');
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
    const fac = FACTIONS[game.players[ui.me].faction];
    const keysB = ['1', '2', '3', '4'], keysS = ['Q', 'W', 'E', 'R'];
    $('build').innerHTML = '';
    fac.towers.forEach((t, i) => {
      const d = TOWERS[t];
      const b = document.createElement('button');
      b.dataset.cost = d.cost;
      b.dataset.tower = t;
      b.title = describeTower(d);
      b.innerHTML = `<span class="key">${keysB[i]}</span><span class="name" style="color:${d.color}">${d.name}</span><span class="meta">${d.cost} gold</span>`;
      b.onclick = () => startPlacing(t);
      $('build').appendChild(b);
    });
    $('send').innerHTML = '';
    fac.sends.forEach((m, i) => {
      const d = MONSTERS[m];
      const b = document.createElement('button');
      b.dataset.cost = d.cost;
      b.title = describeMonster(d);
      b.innerHTML = `<span class="key">${keysS[i]}</span><span class="name" style="color:${d.color}">${d.name}${d.count > 1 ? ' ×' + d.count : ''}</span><span class="meta">${d.cost} gold · +${d.income} income</span>`;
      b.onclick = () => doSend(m);
      $('send').appendChild(b);
    });
  }

  function describeTower(d) {
    const bits = [`Range ${d.range}`];
    if (d.damage) bits.push(`Damage ${d.damage}`);
    if (d.rate) bits.push(`every ${d.rate}s`);
    bits.push(d.air ? 'hits flying' : 'ground only');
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
    if (d.armor) bits.push(`armor ${d.armor}`);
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
    const fac = FACTIONS[game.players[ui.me].faction];
    const k = ev.key.toLowerCase();
    const bi = ['1', '2', '3', '4'].indexOf(k);
    const si = ['q', 'w', 'e', 'r'].indexOf(k);
    if (bi >= 0) startPlacing(fac.towers[bi]);
    else if (si >= 0) doSend(fac.sends[si]);
    else if (k === 'escape') { ui.placing = null; ui.selected = null; }
    else if (k === 'u' && ui.selected) act({ type: 'upgrade', id: ui.selected });
    else if (k === 's' && ui.selected) { act({ type: 'sell', id: ui.selected }); ui.selected = null; }
    else if (k === 'p' && ui.mode === 'solo') ui.paused = !ui.paused;
  });

  // ---- HUD ----
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return s + 's'; }

  function updateHud() {
    const me = game.players[ui.me], them = game.players[1 - ui.me];
    const stats = (p) => `<span>Lives <b>${p.lives}</b></span><span>Gold <b>${Math.floor(p.gold)}</b></span><span>Income <b>${p.income}</b></span>`;
    $('stats-me').innerHTML = `<span style="color:${FACTIONS[me.faction].color}">You</span>` + stats(me);
    $('stats-them').innerHTML = stats(them) + `<span style="color:${FACTIONS[them.faction].color}">${ui.opponentName}</span>`;
    $('clock').innerHTML = `Wave ${game.wave} · next wave in ${fmt(game.nextWaveAt - game.t)} · income in ${fmt(game.nextIncomeAt - game.t)}${ui.paused ? ' · <b>PAUSED (P)</b>' : ''}`;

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
    const d = TOWERS[t.type];
    body.className = '';
    const canUp = t.level < RULES.maxLevel;
    body.innerHTML = `<div><b style="color:${d.color}">${d.name}</b> · level ${t.level}</div><div class="hint">${describeTower(d)}</div>
      <div class="row">${canUp ? `<button id="btn-up" ${me.gold < game.upgradeCost(t) ? 'disabled' : ''}>Upgrade (U) · ${game.upgradeCost(t)}g</button>` : '<span class="hint">Max level</span>'}
      <button id="btn-sell">Sell (S) · ${Math.floor(t.spent * RULES.sellRefund)}g</button></div>`;
    if (canUp) $('btn-up').onclick = () => act({ type: 'upgrade', id: t.id });
    $('btn-sell').onclick = () => { act({ type: 'sell', id: t.id }); ui.selected = null; };
  }

  function showEnd() {
    ui.ended = true;
    const w = game.winner;
    $('end-title').textContent = w === 'draw' ? 'Draw!' : w === ui.me ? 'Victory!' : 'Defeat';
    const mins = Math.floor(game.t / 60), secs = Math.floor(game.t % 60);
    $('end-text').textContent = `The match lasted ${mins}m ${secs}s and reached wave ${game.wave}. You sent monsters ${game.players[ui.me].sent} times.`;
    $('end').classList.remove('hidden');
  }
  $('again').onclick = showStart;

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

  showStart();
  if (FACTIONS[params.get('faction')]) { chosenFaction = params.get('faction'); $('btn-solo').onclick(); }
  requestAnimationFrame(frame);
})(globalThis.TD = globalThis.TD || {});
