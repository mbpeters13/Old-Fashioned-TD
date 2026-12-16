// Runs computer-vs-computer matches without a browser, to catch crashes
// and get a rough feel for balance.  Usage: node tools/simulate.js [matches]
require('../src/data.js');
require('../src/sim.js');
require('../src/ai.js');
const TD = globalThis.TD;

const n = Number(process.argv[2] || 3);
const names = Object.keys(TD.FACTIONS);
const results = [];
for (let i = 0; i < n * names.length * names.length; i++) {
  const f0 = names[i % names.length], f1 = names[Math.floor(i / names.length) % names.length];
  const g = new TD.Game([f0, f1], 1000 + i);
  const ais = [new TD.AI(g, 0, 0.5), new TD.AI(g, 1, 0.5)];
  const dt = 1 / 30;
  while (g.winner === null && g.t < 60 * 40) {
    ais.forEach((a) => a.update());
    g.step(dt);
  }
  results.push({ f0, f1, winner: g.winner, minutes: (g.t / 60).toFixed(1), wave: g.wave,
    towers: [0, 1].map((p) => g.towers.filter((t) => t.side === p).length).join('/'),
    sent: g.players.map((p) => p.sent).join('/'), lives: g.players.map((p) => p.lives).join('/') });
}
console.table(results);
const mins = results.map((r) => Number(r.minutes));
console.log('average match length (min):', (mins.reduce((a, b) => a + b, 0) / mins.length).toFixed(1));
const wins = {};
for (const r of results) if (r.winner !== 'draw' && r.winner !== null) { const f = r.winner === 0 ? r.f0 : r.f1; wins[f] = (wins[f] || 0) + 1; }
console.log('wins by faction:', wins);
