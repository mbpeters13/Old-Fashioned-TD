// The player's profile, saved in this browser: name, gems, rank, tower skin,
// achievements, head-to-head records and personal bests.
// Gems are only for looks and bragging: nothing here makes towers stronger.
(function (TD) {
  'use strict';
  const KEY = 'old-fashioned-td-profile';

  // Achievement tiers and the gems each one pays.
  const TIERS = {
    easy: { name: 'Easy', gems: 10, color: '#a5d6a7' },
    medium: { name: 'Medium', gems: 25, color: '#90caf9' },
    hard: { name: 'Hard', gems: 50, color: '#ce93d8' },
    legendary: { name: 'Legendary', gems: 100, color: '#ffb74d' },
  };

  // Each check gets: won, online, me and them (players), minutes, record (vs this opponent).
  const ACHIEVEMENTS = [
    { id: 'first-win', tier: 'easy', name: 'First Victory', text: 'Win a match.', check: (c) => c.won },
    { id: 'swarm', tier: 'easy', name: 'Swarm Lord', text: 'Send 50 monsters in one match.', check: (c) => c.me.sent >= 50 },
    { id: 'exterminator', tier: 'easy', name: 'Exterminator', text: 'Kill 100 monsters in one match.', check: (c) => c.me.stats.kills >= 100 },
    { id: 'builder', tier: 'easy', name: 'Master Builder', text: 'Build 25 towers in one match.', check: (c) => c.me.stats.built >= 25 },
    { id: 'flawless', tier: 'medium', name: 'Flawless', text: 'Win without losing a single life.', check: (c) => c.won && c.me.stats.livesLost === 0 },
    { id: 'no-mine', tier: 'medium', name: 'No Gold Needed', text: 'Win without building a Gold Mine.', check: (c) => c.won && c.me.stats.minesBuilt === 0 },
    { id: 'tycoon', tier: 'medium', name: 'Tycoon', text: 'Reach 200 income in one match.', check: (c) => c.me.stats.peakIncome >= 200 },
    { id: 'bragging', tier: 'medium', name: 'Bragging Rights', text: 'Beat a friend online.', check: (c) => c.won && c.online },
    { id: 'dragon-slayer', tier: 'hard', name: 'Dragon Slayer', text: 'Kill a Dragon.', check: (c) => c.me.stats.dragonKills > 0 },
    { id: 'blitz', tier: 'hard', name: 'Blitz', text: 'Win in under 10 minutes.', check: (c) => c.won && c.minutes < 10 },
    { id: 'by-a-thread', tier: 'hard', name: 'By a Thread', text: 'Win with 3 lives or fewer left.', check: (c) => c.won && c.me.lives <= 3 },
    { id: 'rage', tier: 'hard', name: 'Rage Survivor', text: 'Win after the monsters become Enraged.', check: (c) => c.won && c.minutes >= TD.RULES.enrageAt / 60 },
    { id: 'arrows-only', tier: 'legendary', name: 'Arrows Only', text: 'Kill a Dragon that was hit only by Archer Towers.', check: (c) => c.me.stats.archerDragonKills > 0 },
    { id: 'dragonlord', tier: 'legendary', name: 'Dragonlord', text: 'Send 5 Dragons in one match.', check: (c) => c.me.stats.dragonsSent >= 5 },
    { id: 'rivalry', tier: 'legendary', name: 'Rivalry', text: 'Win 10 matches against the same friend.', check: (c) => c.online && c.record.w >= 10 },
  ];

  // A few gems for every match, so ranks keep moving after the achievements are done.
  const MATCH_GEMS = { win: 3, loss: 1 };

  // Ranks go by gems earned in total (spending gems never lowers your rank).
  const RANKS = [
    { name: 'Recruit', gems: 0, color: '#bcaaa4' },
    { name: 'Footsoldier', gems: 50, color: '#a5d6a7' },
    { name: 'Knight', gems: 150, color: '#90caf9' },
    { name: 'Captain', gems: 300, color: '#ce93d8' },
    { name: 'Warlord', gems: 500, color: '#ef9a9a' },
    { name: 'Legend', gems: 800, color: '#ffd54f' },
  ];

  // Tower skins recolour every tower you own. Looks only.
  const SKINS = [
    // tint: a colour washed over the tower art (fast enough to draw every frame).
    { id: 'classic', name: 'Classic', cost: 0, tint: null },
    { id: 'frost', name: 'Frostwork', cost: 60, tint: 'rgba(120,200,255,0.42)' },
    { id: 'emerald', name: 'Emerald', cost: 100, tint: 'rgba(40,200,110,0.40)' },
    { id: 'shadow', name: 'Shadow', cost: 150, tint: 'rgba(40,10,70,0.55)' },
    { id: 'gold', name: 'Royal Gold', cost: 250, tint: 'rgba(255,196,40,0.48)' },
  ];

  function fresh() {
    return {
      id: Math.random().toString(36).slice(2, 10), name: 'Player',
      gems: 0, gemsEarned: 0, skin: 'classic', owned: ['classic'],
      achievements: {}, record: {}, bests: {},
    };
  }

  function load() {
    try {
      const p = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}'));
      return p;
    } catch (e) { return fresh(); }
  }
  let profile = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch (e) { /* private mode */ } }
  save();

  function rankFor(gemsEarned) {
    let r = RANKS[0];
    for (const x of RANKS) if (gemsEarned >= x.gems) r = x;
    return r;
  }
  function nextRank(gemsEarned) { return RANKS.find((x) => x.gems > gemsEarned) || null; }
  function skin(id) { return SKINS.find((s) => s.id === id) || SKINS[0]; }

  // What the other player sees about you online.
  function publicInfo() {
    return { id: profile.id, name: profile.name, rank: rankFor(profile.gemsEarned).name, skin: profile.skin };
  }

  function setName(name) {
    profile.name = String(name || '').trim().slice(0, 16) || 'Player';
    save();
  }

  function buySkin(id) {
    const s = skin(id);
    if (profile.owned.includes(s.id)) { profile.skin = s.id; save(); return { ok: true }; }
    if (profile.gems < s.cost) return { ok: false, reason: `Needs ${s.cost} gems` };
    profile.gems -= s.cost;
    profile.owned.push(s.id);
    profile.skin = s.id;
    save();
    return { ok: true };
  }

  // Called once at the end of a match. opponent: { key, name } where key is
  // 'computer' or the friend's profile id. Returns what to show on the end screen.
  function finishMatch({ game, me, opponent, online }) {
    const w = game.winner;
    const result = w === 'draw' ? 'd' : w === me ? 'w' : 'l';
    const rec = profile.record[opponent.key] || (profile.record[opponent.key] = { name: opponent.name, w: 0, l: 0, d: 0 });
    rec.name = opponent.name;
    rec[result]++;

    const p = game.players[me];
    const minutes = game.t / 60;
    const b = profile.bests;
    const newBests = [];
    const best = (k, v, better, label) => {
      if (b[k] === undefined || better(v, b[k])) { if (b[k] !== undefined) newBests.push(label); b[k] = v; }
    };
    if (result === 'w') best('fastestWin', game.t, (a, c) => a < c, 'fastest win');
    best('mostSent', p.sent, (a, c) => a > c, 'most monsters sent');
    best('peakIncome', p.stats.peakIncome, (a, c) => a > c, 'highest income');
    best('mostKills', p.stats.kills, (a, c) => a > c, 'most kills');

    const c = { won: result === 'w', online, me: p, them: game.players[1 - me], minutes, record: rec };
    const earned = [];
    for (const a of ACHIEVEMENTS) {
      if (profile.achievements[a.id] || !a.check(c)) continue;
      profile.achievements[a.id] = new Date().toISOString().slice(0, 10);
      earned.push(a);
    }
    const oldRank = rankFor(profile.gemsEarned);
    const gems = earned.reduce((s, a) => s + TIERS[a.tier].gems, 0) + (result === 'w' ? MATCH_GEMS.win : MATCH_GEMS.loss);
    profile.gems += gems;
    profile.gemsEarned += gems;
    const rank = rankFor(profile.gemsEarned);
    save();
    return { result, record: rec, earned, gems, newBests, rankUp: rank !== oldRank ? rank : null };
  }

  TD.Profile = {
    TIERS, ACHIEVEMENTS, RANKS, SKINS, MATCH_GEMS,
    get: () => profile, save, setName, buySkin, publicInfo, finishMatch, rankFor, nextRank, skin,
  };
})(globalThis.TD = globalThis.TD || {});
