// Tests the online protocol without a network: two fake connections pass
// messages through JSON, like the real data channel does.
// Usage: node tools/test-online.js
require('../src/data.js');
require('../src/sim.js');
require('../src/ai.js');
require('../src/net.js');
const TD = globalThis.TD;
const assert = require('assert');

function pair() {
  const mk = () => ({ handlers: {}, on(ev, fn) { this.handlers[ev] = fn; }, inbox: [] });
  const a = mk(), b = mk();
  a.send = (m) => b.inbox.push(JSON.stringify(m));
  b.send = (m) => a.inbox.push(JSON.stringify(m));
  const deliver = () => {
    for (const c of [a, b]) while (c.inbox.length) c.handlers.data(JSON.parse(c.inbox.shift()));
  };
  return { host: a, friend: b, deliver };
}

const { host, friend, deliver } = pair();
let hostGame = null, friendGame = null, bytes = 0, snaps = 0;
const errors = [];

let hostStarts = 0, friendStarts = 0, hostAsked = 0, friendAsked = 0;
const serve = TD.Net.serveFriend(host, {
  onStart: (seed) => { hostStarts++; return (hostGame = new TD.Game(seed)); },
  onRematchAsked: () => hostAsked++,
});
const follow = TD.Net.followHost(friend, {
  onStart: (seed) => { friendStarts++; friendGame = new TD.Game(seed); },
  onRematchAsked: () => friendAsked++,
  onSnap: (s) => { friendGame.loadSnapshot(s); snaps++; bytes += JSON.stringify(s).length; },
  onError: (r) => errors.push(r),
});
deliver();
assert(hostGame && friendGame, 'both sides started');

// The friend builds a tower and sends monsters through the host.
const spot = (() => { for (let r = 0; r < TD.ROWS; r++) for (let c = 0; c < TD.COLS; c++) if (hostGame.canBuildAt(1, c, r)) return { c, r }; })();
hostGame.players[1].gold += 200; // start gold is small
follow.send({ type: 'build', tower: 'mage', col: spot.c, row: spot.r });
follow.send({ type: 'send', monster: 'peasant' });
follow.send({ type: 'build', tower: 'cannon', col: spot.c, row: spot.r }); // same spot: host should refuse
deliver();
assert.strictEqual(hostGame.towers.filter((t) => t.side === 1).length, 1, 'friend tower built on host');
assert.strictEqual(hostGame.players[1].sent, 1, 'friend send counted');
assert.deepStrictEqual(errors, ['Can\'t build there'], 'friend told about refused order');
// Mage needs a school on its first upgrade.
hostGame.players[1].gold += 200;
const mageId = hostGame.towers.find((t) => t.side === 1).id;
follow.send({ type: 'upgrade', id: mageId });
follow.send({ type: 'upgrade', id: mageId, school: 'frost' });
deliver();
assert.strictEqual(errors[1], 'Pick Frost, Fire or Arcane');
assert.strictEqual(hostGame.towers.find((t) => t.id === mageId).school, 'frost');

// Run two minutes of play with the host AI, snapshots at 20 a second.
const hostAi = new TD.AI(hostGame, 0), friendAi = new TD.AI(hostGame, 1);
let ms = 0;
for (let i = 0; i < 30 * 120; i++) {
  hostAi.update(); friendAi.update();
  hostGame.step(1 / 30);
  ms += 1000 / 30;
  serve.pump(ms);
  deliver();
  friendGame.smooth(1 / 30);
}
assert.strictEqual(friendGame.towers.length, hostGame.towers.length, 'towers match');
assert.strictEqual(friendGame.monsters.length, hostGame.monsters.length, 'monster count matches');
assert.deepStrictEqual(friendGame.players.map((p) => p.lives), hostGame.players.map((p) => p.lives), 'lives match');
assert.deepStrictEqual(friendGame.players.map((p) => p.stats), hostGame.players.map((p) => p.stats), 'stats match');
assert(hostGame.players[0].stats.kills > 0 && hostGame.players[1].stats.sendGold > 0, 'stats are counted');

// Rematch: ignored while the match runs, starts once both players ask.
follow.requestRematch();
deliver();
assert.strictEqual(hostAsked, 0, 'no rematch during a match');
hostGame.winner = 0;
serve.flush();
deliver();
assert.strictEqual(friendGame.winner, 0, 'friend sees the result');
follow.requestRematch();
deliver();
assert.strictEqual(hostAsked, 1, 'host told the friend wants a rematch');
assert.strictEqual(hostStarts, 1, 'not started until the host agrees');
serve.requestRematch();
deliver();
assert.strictEqual(hostStarts, 2, 'host started the rematch');
assert.strictEqual(friendStarts, 2, 'friend started the rematch');
assert.strictEqual(hostGame.winner, null);
assert.strictEqual(friendGame.players[0].stats.kills, 0, 'fresh stats');
// The host can ask first too.
hostGame.winner = 1;
serve.flush();
serve.requestRematch();
deliver();
assert.strictEqual(friendAsked, 1, 'friend told the host wants a rematch');
follow.requestRematch();
deliver();
assert.strictEqual(hostStarts, 3, 'second rematch started');
assert.strictEqual(friendStarts, 3);
console.log(`ok: ${snaps} snapshots, average ${Math.round(bytes / snaps)} bytes, ${Math.round(bytes / 120 / 1024)} KB per second`);
