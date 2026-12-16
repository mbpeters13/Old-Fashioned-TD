// Game rules, map layout, factions, towers and monsters.
// All numbers are starting values to tune during balancing.
(function (TD) {
  'use strict';

  const SIDE_W = 640;   // width of one player's side, in pixels
  const H = 720;        // height of the play field
  const CELL = 40;      // build grid cell size

  const RULES = {
    lives: 20,
    startGold: 200,
    baseIncome: 10,
    incomeEvery: 10,     // seconds between income payments
    firstWaveAt: 20,     // seconds before the first neutral wave
    waveEvery: 30,       // seconds between neutral waves
    waveSize: 10,
    waveGrowth: 1.1,     // neutral monsters get 10% tougher each wave
    sellRefund: 0.7,
    maxLevel: 3,
    upgradeCostFactor: 0.75, // each upgrade costs 75% of the tower's base cost
    upgradeDamage: 1.5,
    upgradeRange: 1.08,
    pathWidth: 40,
    sendSpacing: 0.6,    // seconds between monsters of one send on the same path
  };

  // Two fixed paths per side, in local coordinates (x from 0 to SIDE_W).
  // Monsters enter at the top and leak out at the bottom.
  const PATHS = [
    [[160, -20], [160, 140], [60, 140], [60, 320], [260, 320], [260, 500], [120, 500], [120, 740]],
    [[480, -20], [480, 140], [580, 140], [580, 320], [380, 320], [380, 500], [520, 500], [520, 740]],
  ];

  // Towers. range and splash in pixels, rate in seconds between attacks, damage per hit.
  // air: can hit flying monsters.
  const TOWERS = {
    // Humans
    archer:   { name: 'Archer Post',  cost: 50,  range: 120, damage: 12, rate: 0.6, air: true,  color: '#7fb3ff', letter: 'A' },
    ballista: { name: 'Ballista',     cost: 120, range: 200, damage: 75, rate: 2.0, air: false, color: '#c9a66b', letter: 'B' },
    chapel:   { name: 'Chapel',       cost: 100, range: 100, damage: 5,  rate: 0.5, air: true,  color: '#f2e6a0', letter: 'C', slowAura: 0.55 },
    mage:     { name: 'Mage Spire',   cost: 200, range: 130, damage: 30, rate: 1.2, air: true,  color: '#b58cff', letter: 'M', splash: 50 },
    // Orcs
    spear:    { name: 'Spear Thrower', cost: 45,  range: 115, damage: 11, rate: 0.6, air: true,  color: '#9ccc65', letter: 'S' },
    drum:     { name: 'War Drum',      cost: 90,  range: 110, damage: 0,  rate: 0,   air: false, color: '#d9822b', letter: 'D', buffAura: 0.3 },
    catapult: { name: 'Catapult',      cost: 140, range: 180, damage: 42, rate: 2.2, air: false, color: '#a1887f', letter: 'K', splash: 60 },
    totem:    { name: 'Shaman Totem',  cost: 180, range: 130, damage: 26, rate: 1.2, air: true,  color: '#4fc3f7', letter: 'T', chain: 3 },
    // Undead
    bone:     { name: 'Bone Archer',   cost: 50,  range: 120, damage: 12, rate: 0.6, air: true,  color: '#e0e0e0', letter: 'B' },
    frost:    { name: 'Frost Obelisk', cost: 110, range: 110, damage: 16, rate: 1.0, air: true,  color: '#80deea', letter: 'F', slowOnHit: 0.6 },
    plague:   { name: 'Plague Pit',    cost: 130, range: 90,  damage: 0,  rate: 0,   air: false, color: '#aed581', letter: 'P', poisonAura: 14 },
    necro:    { name: 'Necropolis',    cost: 220, range: 100, damage: 25, rate: 6.0, air: false, color: '#9575cd', letter: 'N', stun: 1.2 },
  };

  // Monsters. hp per monster, speed in pixels per second, armor removes flat damage per hit.
  // count: how many one send buys. income: gold per tick added for the sender.
  // bounty: gold for the defender per kill. leak: lives lost if it reaches the end.
  const MONSTERS = {
    neutral:  { name: 'Raider',        hp: 40,   speed: 50, armor: 0, bounty: 2,  leak: 1, size: 7,  color: '#bdbdbd' },
    // Humans
    footmen:  { name: 'Footmen',       cost: 40,  count: 5, income: 1, hp: 70,   speed: 45, armor: 0, bounty: 2,  leak: 1, size: 7,  color: '#64b5f6' },
    knight:   { name: 'Knight',        cost: 90,  count: 1, income: 3, hp: 450,  speed: 32, armor: 4, bounty: 6,  leak: 2, size: 10, color: '#1e88e5' },
    gryphon:  { name: 'Gryphon Rider', cost: 150, count: 1, income: 5, hp: 500,  speed: 55, armor: 0, bounty: 9,  leak: 3, size: 11, color: '#ffd54f', flying: true },
    paladin:  { name: 'Paladin',       cost: 300, count: 1, income: 8, hp: 1400, speed: 30, armor: 3, bounty: 15, leak: 5, size: 13, color: '#fff59d', healAura: 20 },
    // Orcs
    goblins:  { name: 'Goblins',       cost: 35,  count: 8, income: 1, hp: 40,   speed: 70, armor: 0, bounty: 1,  leak: 1, size: 6,  color: '#aed581' },
    wolves:   { name: 'Wolf Riders',   cost: 80,  count: 3, income: 3, hp: 140,  speed: 95, armor: 0, bounty: 3,  leak: 1, size: 8,  color: '#8d6e63' },
    troll:    { name: 'Troll',         cost: 160, count: 1, income: 5, hp: 900,  speed: 38, armor: 1, bounty: 9,  leak: 3, size: 12, color: '#43a047', regen: 15 },
    warlord:  { name: 'Warlord',       cost: 300, count: 1, income: 8, hp: 1600, speed: 35, armor: 3, bounty: 15, leak: 5, size: 13, color: '#e53935', speedAura: 0.4 },
    // Undead
    skeletons:{ name: 'Skeletons',     cost: 35,  count: 6, income: 1, hp: 55,   speed: 50, armor: 0, bounty: 1,  leak: 1, size: 6,  color: '#eeeeee' },
    ghouls:   { name: 'Ghouls',        cost: 85,  count: 3, income: 3, hp: 150,  speed: 75, armor: 0, bounty: 3,  leak: 1, size: 8,  color: '#9e9d24', corpseHeal: 40 },
    banshee:  { name: 'Banshee',       cost: 150, count: 1, income: 5, hp: 450,  speed: 55, armor: 0, bounty: 9,  leak: 3, size: 11, color: '#ce93d8', flying: true, invisible: true },
    lich:     { name: 'Lich',          cost: 300, count: 1, income: 8, hp: 1300, speed: 32, armor: 2, bounty: 15, leak: 5, size: 13, color: '#7e57c2', splitInto: { type: 'skeletons', n: 4 } },
  };

  const FACTIONS = {
    humans: { name: 'Humans', color: '#64b5f6', towers: ['archer', 'ballista', 'chapel', 'mage'],  sends: ['footmen', 'knight', 'gryphon', 'paladin'] },
    orcs:   { name: 'Orcs',   color: '#e57373', towers: ['spear', 'drum', 'catapult', 'totem'],    sends: ['goblins', 'wolves', 'troll', 'warlord'] },
    undead: { name: 'Undead', color: '#b39ddb', towers: ['bone', 'frost', 'plague', 'necro'],      sends: ['skeletons', 'ghouls', 'banshee', 'lich'] },
  };

  Object.assign(TD, { SIDE_W, H, CELL, RULES, PATHS, TOWERS, MONSTERS, FACTIONS });
})(globalThis.TD = globalThis.TD || {});
