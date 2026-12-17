// Game rules, map layout, factions, towers and monsters.
// All numbers are starting values to tune during balancing.
(function (TD) {
  'use strict';

  const SIDE_W = 640;   // width of one player's side, in pixels
  const H = 720;        // height of the play field
  const CELL = 40;      // build grid cell size

  const RULES = {
    lives: 20,
    startGold: 50,
    baseIncome: 0,
    incomeEvery: 10,     // seconds between income payments
    sellRefund: 0.7,
    maxLevel: 3,
    upgradeCostFactor: 0.75, // each upgrade costs 75% of the tower's base cost, times its level
    upgradeDamage: 1.5,
    upgradeRange: 1.08,
    pathWidth: 40,
    // Enraged: from 15:00 every monster moves 25% faster and has 10% more health (once, no stacking).
    enrageAt: 900, enrageSpeed: 1.25, enrageHp: 1.1,
    missPerArmor: 0.005,
    // Armor points cut damage by a percentage: 1 point about 6%, 4 points about 19%.
    armorPerPoint: 0.06, // each point of flat armor: 0.5% chance a hit misses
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
    archer: { name: 'Archer Tower', cost: 50, attack: 'pierce',  range: 130, damage: 12, rate: 0.6, air: true,  color: '#7fb3ff', letter: 'A' },
    cannon: { name: 'Cannon Tower', cost: 100, attack: 'siege', range: 140, damage: 35, rate: 1.8, air: false, color: '#c9a66b', letter: 'C', splash: 55 },
    mage:   { name: 'Mage Tower',   cost: 120, attack: 'magic', range: 120, damage: 20, rate: 1.0, air: true,  color: '#b58cff', letter: 'M' },
    sky:    { name: 'Sky Ballista', cost: 90, attack: 'pierce',  range: 220, damage: 60, rate: 1.5, air: true,  color: '#4dd0e1', letter: 'SB', airOnly: true },
    lightning: { name: 'Lightning Tower', cost: 150, attack: 'magic', range: 130, damage: 24, rate: 1.3, air: true, color: '#fff176', letter: 'L', chain: 3 },
    // Support tower: towers inside its range attack faster, and their hits strip flat armor.
    banner: { name: 'War Banner',   cost: 125, range: 70,  damage: 0,  rate: 0,   air: false, color: '#ef5350', letter: 'WB', haste: 0.25, shred: 2, rangePerLevel: 30 },
    mine:   { name: 'Gold Mine',    cost: 200, range: 0,   damage: 0,  rate: 0,   air: false, color: '#ffd54f', letter: 'G', goldPerSec: [1, 2, 5], upgradeCosts: [300, 500] },
  };

  // The Mage Tower's first upgrade picks one of these paths. Each replaces the stats it names.
  const MAGE_PATHS = {
    frost:  { name: 'Frost Tower',  damage: 22,  rate: 1.0, color: '#80deea', letter: 'Fr', slowOnHit: 0.5, blurb: 'Slows monsters it hits' },
    fire:   { name: 'Fire Tower',   damage: 14,  rate: 0.3, color: '#ff7043', letter: 'Fi', blurb: 'Very fast firing' },
    arcane: { name: 'Arcane Tower', damage: 120, rate: 2.5, color: '#e040fb', letter: 'Ar', range: 150, blurb: 'Huge damage, slow attack' },
  };

  // Monsters you send. One send = one monster, on alternating paths.
  // income: added to the sender's income for the rest of the match.
  // armor: armor class (see DAMAGE_TABLE). flat: points taken off every hit (a hit still does at least 25%). bounty: gold for the defender per kill. leak: lives lost if it gets through.
  const MONSTERS = {
    peasant: { name: 'Peasant', cost: 5,  income: 1, hp: 30,  speed: 48, armor: 'cloth', flat: 0, bounty: 1, leak: 1, size: 6,  color: '#d7ccc8' },
    footman: { name: 'Footman', cost: 10, income: 2, hp: 65,  speed: 45, armor: 'plate', flat: 1, bounty: 2, leak: 1, size: 7,  color: '#64b5f6' },
    grunt:   { name: 'Grunt',   cost: 20, income: 3, hp: 135, speed: 45, armor: 'leather', flat: 2, bounty: 3, leak: 1, size: 9,  color: '#66bb6a' },
    archer:  { name: 'Archer',  cost: 40, income: 4, hp: 220, speed: 55, armor: 'leather', flat: 1, bounty: 5, leak: 1, size: 8,  color: '#ffb74d' },
    bat:     { name: 'Bat',     cost: 75, income: 5, hp: 270, speed: 70, armor: 'beast', flat: 1, bounty: 7, leak: 2, size: 9,  color: '#9575cd', flying: true },
    ogre:    { name: 'Ogre',        cost: 120,  income: 6,  hp: 550,  speed: 35,  armor: 'plate', flat: 4, bounty: 12,  leak: 2, size: 12, color: '#8d6e63' },
    wolf:    { name: 'Wolf Rider',  cost: 240,  income: 7,  hp: 770,  speed: 100, armor: 'leather', flat: 1, bounty: 20,  leak: 2, size: 10, color: '#a1887f' },
    gryphon: { name: 'Gryphon',     cost: 480,  income: 8,  hp: 2550, speed: 55,  armor: 'beast', flat: 2, bounty: 35,  leak: 3, size: 12, color: '#ffca28', flying: true },
    necro:   { name: 'Necromancer', cost: 960,  income: 9,  hp: 3400, speed: 35,  armor: 'cloth', flat: 3, bounty: 60,  leak: 3, size: 12, color: '#7e57c2', healAura: 60 },
    dragon:  { name: 'Dragon',      cost: 1920, income: 10, hp: 12000, speed: 40,  armor: 'beast', flat: 4, bounty: 120, leak: 5, size: 16, color: '#e53935', flying: true },
  };

  // Attack types against armor classes: the damage multiplier.
  const DAMAGE_TABLE = {
    pierce: { cloth: 1.5,  leather: 1.0,  plate: 0.5, beast: 1.25 },
    siege:  { cloth: 0.75, leather: 1.25, plate: 1.5, beast: 1.0 },
    magic:  { cloth: 1.0,  leather: 0.75, plate: 1.0, beast: 1.5 },
  };
  const ATTACK_NAMES = { pierce: 'Pierce', siege: 'Siege', magic: 'Magic' };
  const ARMOR_NAMES = { cloth: 'Cloth', leather: 'Leather', plate: 'Plate', beast: 'Beast' };

  const TOWER_LIST = Object.keys(TOWERS);
  const SEND_LIST = Object.keys(MONSTERS);

  // A tower's current stats, including its Mage path if it has one.
  function towerDef(t) {
    return t.school ? Object.assign({}, TOWERS[t.type], MAGE_PATHS[t.school]) : TOWERS[t.type];
  }

  // Share of damage blocked by armor points (diminishing, never 100%).
  function armorReduction(a) { return (a * RULES.armorPerPoint) / (1 + a * RULES.armorPerPoint); }

  Object.assign(TD, { SIDE_W, H, CELL, RULES, PATHS, TOWERS, MAGE_PATHS, MONSTERS, TOWER_LIST, SEND_LIST, towerDef, armorReduction, DAMAGE_TABLE, ATTACK_NAMES, ARMOR_NAMES });
})(globalThis.TD = globalThis.TD || {});
