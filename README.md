# Old Fashioned TD

A 1v1 fantasy tower defense. Each player defends two paths, earns gold, and
spends it on towers, or on monsters sent down the other player's paths. Sending
monsters raises your income. The first player to lose all 20 lives loses.

This is an early version with artwork drawn in code. You can play the computer, or a
friend online.

## Play online with a friend

1. Both open the game link: https://mbpeters13.github.io/Old-Fashioned-TD/
2. One of you clicks **Host a game for a friend** and gets a five-letter room code.
3. Send that code to your friend (text, Discord, anything). They type it in and click **Join**.

The game starts as soon as your friend joins. The host's browser runs the game,
so the host should keep the game tab in front. Pause is not available online.

When a match ends, both players see a stats table (sends, gold spent, income,
kills, lives lost). Press **Rematch** to play again: online, the new match
starts once both players have pressed it.

Your name, gems, rank, achievements, tower skins and head-to-head records are
saved in your browser (Achievements, Tower skins and Records buttons on the
start screen). Achievements pay gems by difficulty; gems raise your rank and
buy tower skins, which only change how towers look.

At 15:00 the monsters become **Enraged**: from then on every monster moves 25%
faster and has 10% more health. It happens once and does not stack.

Connections go straight between your browsers. The free PeerJS server
(0.peerjs.com) only introduces them. Some strict work or school networks block
direct connections; home internet normally works.

## Play

Open `index.html` in a browser (double-clicking it works), or the GitHub Pages link
once it is set up.

| Key | Action |
| --- | --- |
| Q W E R T Y U | Pick a tower, then click your side to build (hold Shift to build several) |
| 1 to 0 | Send a monster to your opponent |
| Click a tower | Select it, then A to upgrade or S to sell |
| Right-click or Esc | Cancel |
| P | Pause |

Hover a button to see a tower's or monster's stats.

Test options in the address bar: `?play=1` skips the start screen,
`&demo=1` lets the computer play your side, `&skip=300` fast-forwards 300 seconds.

## Code

| File | What it does |
| --- | --- |
| `src/data.js` | Rules, map paths, towers, Mage upgrades and monsters. Tune numbers here. |
| `src/sim.js` | The game simulation. No drawing, so it can run on the host for online play. |
| `src/ai.js` | The computer opponent. |
| `src/art.js` | All the artwork, drawn in code (no image files). |
| `src/render.js` | Draws the board, towers, monsters and effects. |
| `src/profile.js` | Profile saved in the browser: achievements, gems, ranks, skins, records. |
| `src/net.js` | Online play: room codes, orders from the friend, snapshots from the host. |
| `src/main.js` | Screens, buttons, mouse and keyboard. |
| `lib/peerjs.min.js` | PeerJS 1.5.5 (MIT license), for browser-to-browser connections. |
| `tools/simulate.js` | Runs computer-vs-computer matches in Node: `node tools/simulate.js` |
| `tools/gallery.html` | Shows every tower and monster at 3x size, for checking the art. |
| `tools/test-online.js` | Tests the online messages without a network: `node tools/test-online.js` |
