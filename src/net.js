// Online play. Browsers connect directly to each other with PeerJS. The free
// PeerJS server only introduces them, using the room code.
//
// The host's browser runs the real game. The friend's browser sends orders
// ("build here", "send a Troll") and draws the snapshots the host sends back.
//
// Each side also sends 'me' (name, rank, skin) in hello and start.
// Messages, host to friend:  start { seed, me } · snap { s } · err { reason } · rematch
// Messages, friend to host:  hello { me } · cmd { cmd } · rematch
//
// Rematch: either player can ask. When both have asked, the host picks a new
// seed and sends start again.
(function (TD) {
  'use strict';

  const PREFIX = 'old-fashioned-td-';
  const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alike letters
  const SNAP_EVERY = 50; // milliseconds between snapshots (20 a second)

  // ?peerhost=localhost&peerport=9000 uses a local PeerJS server, for testing.
  function peerOptions() {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    if (!q || !q.get('peerhost')) return {};
    return { host: q.get('peerhost'), port: Number(q.get('peerport') || 9000), path: '/', secure: false };
  }

  function makeCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return s;
  }

  function cleanCode(code) { return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function explain(err) {
    switch (err && err.type) {
      case 'peer-unavailable': return 'No game found with that code. Check the code, and that your friend is still on the waiting screen.';
      case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
        return 'Could not reach the connection server. Check your internet connection.';
      case 'browser-incompatible': return 'This browser does not support online play. Try Chrome, Edge or Firefox.';
      case 'webrtc': return 'Your network blocked the direct connection between your browsers.';
      default: return 'Connection problem (' + ((err && err.type) || err) + ').';
    }
  }

  // ---- PeerJS wrappers (browser only) ----
  function hostRoom({ onCode, onGuest, onError }) {
    let peer = null, closed = false;
    const open = () => {
      const code = makeCode();
      peer = new Peer(PREFIX + code, peerOptions());
      peer.on('open', () => onCode(code));
      peer.on('connection', (conn) => {
        conn.on('open', () => onGuest(conn));
      });
      peer.on('error', (err) => {
        if (err.type === 'unavailable-id' && !closed) { peer.destroy(); open(); return; } // code taken: pick another
        onError(explain(err));
      });
    };
    open();
    return { close() { closed = true; if (peer) peer.destroy(); } };
  }

  function joinRoom(code, { onOpen, onError }) {
    const peer = new Peer(peerOptions());
    let done = false;
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + cleanCode(code), { reliable: true, serialization: 'json' });
      conn.on('open', () => { done = true; onOpen(conn); });
    });
    peer.on('error', (err) => onError(explain(err)));
    setTimeout(() => { if (!done) onError('Could not connect after 15 seconds. Check the code and try again.'); }, 15000);
    return { close() { peer.destroy(); } };
  }

  // ---- protocol (works with any connection that has on('data'), on('close') and send) ----

  // Host side: wait for the friend's hello, start the game, then relay orders and snapshots.
  function serveFriend(conn, { me, onStart, onClose, onCommandResult, onRematchAsked }) {
    let game = null, lastSnap = -Infinity, friend = 1, hostWants = false, friendWants = false, them = null;
    const start = () => {
      hostWants = friendWants = false;
      lastSnap = -Infinity;
      const seed = Math.floor(Math.random() * 1e9);
      conn.send({ type: 'start', seed, me: me || null });
      game = onStart(seed, them);
    };
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'hello' && !game) {
        them = msg.me || null;
        start();
      } else if (msg.type === 'rematch' && game && game.winner !== null) {
        friendWants = true;
        if (hostWants) start();
        else if (onRematchAsked) onRematchAsked();
      } else if (msg.type === 'cmd' && game) {
        const r = game.apply(friend, msg.cmd || {});
        if (!r.ok) conn.send({ type: 'err', reason: r.reason });
        if (onCommandResult) onCommandResult(r);
      }
    });
    conn.on('close', () => onClose && onClose());
    return {
      // Call every frame; sends a snapshot when one is due.
      pump(nowMs) {
        if (!game || nowMs - lastSnap < SNAP_EVERY) return;
        lastSnap = nowMs;
        conn.send({ type: 'snap', s: game.snapshot() });
      },
      // Send one last snapshot so the friend sees the result.
      flush() { if (game) conn.send({ type: 'snap', s: game.snapshot() }); },
      // The host asks for a rematch; it starts once the friend has asked too.
      requestRematch() {
        if (!game || game.winner === null || hostWants) return;
        hostWants = true;
        if (friendWants) start();
        else conn.send({ type: 'rematch' });
      },
    };
  }

  // Friend side: say hello, then follow the host's snapshots.
  function followHost(conn, { me, onStart, onSnap, onError, onClose, onRematchAsked }) {
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'start') onStart(msg.seed, msg.me || null);
      else if (msg.type === 'snap') onSnap(msg.s);
      else if (msg.type === 'err') onError(msg.reason);
      else if (msg.type === 'rematch' && onRematchAsked) onRematchAsked();
    });
    conn.on('close', () => onClose && onClose());
    conn.send({ type: 'hello', me: me || null });
    return {
      send(cmd) { conn.send({ type: 'cmd', cmd }); },
      requestRematch() { conn.send({ type: 'rematch' }); },
    };
  }

  TD.Net = { hostRoom, joinRoom, serveFriend, followHost, cleanCode, makeCode };
})(globalThis.TD = globalThis.TD || {});
