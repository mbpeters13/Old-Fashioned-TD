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

const serve = TD.Net.serveFriend(host, {
  onStart: (seed) => (hostGame = new TD.Game(seed)),
});
const follow = TD.Net.followHost(friend, {
  onStart: (seed) => (friendGame = new TD.Game(seed)),
  onSnap: (s) => { friendGame.loadSnapshot(s); snaps++; bytes += JSON.stringify(s).length; },
  onError: (r) => errors.push(r),
});
deliver();
assert(hostGame && friendGame, 'both sides started');

// The friend builds a tower and sends monsters through the host.
const spot = (() => { for (let r = 0; r < TD.ROWS; r++) for (let c = 0; c < TD.COLS; c++) if (hostGame.canBuildAt(1, c, r)) return { c, r }; })();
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
console.log(`ok: ${snaps} snapshots, average ${Math.round(bytes / snaps)} bytes, ${Math.round(bytes / 120 / 1024)} KB per second`);
