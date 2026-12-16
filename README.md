# Old Fashioned TD

A 1v1 fantasy tower defense. Each player defends two paths, earns gold, and
spends it on towers, or on monsters sent down the other player's paths. Sending
monsters raises your income. The first player to lose all 20 lives loses.

This is the first prototype: plain shapes, and a computer opponent. Online play
with a friend comes next.

## Play

Open `index.html` in a browser (double-clicking it works), or the GitHub Pages link
once it is set up.

| Key | Action |
| --- | --- |
| 1 to 4 | Pick a tower, then click your side to build (hold Shift to build several) |
| Q W E R | Send monsters to your opponent |
| Click a tower | Select it, then U to upgrade or S to sell |
| Right-click or Esc | Cancel |
| P | Pause |

Hover a button to see a tower's or monster's stats.

Test options in the address bar: `?faction=orcs` skips the start screen,
`&demo=1` lets the computer play your side, `&skip=300` fast-forwards 300 seconds.

## Code

| File | What it does |
| --- | --- |
| `src/data.js` | Rules, map paths, factions, towers and monsters. Tune numbers here. |
| `src/sim.js` | The game simulation. No drawing, so it can run on the host for online play. |
| `src/ai.js` | The computer opponent. |
| `src/render.js` | Draws the board with simple shapes. |
| `src/main.js` | Screens, buttons, mouse and keyboard. |
| `tools/simulate.js` | Runs computer-vs-computer matches in Node: `node tools/simulate.js` |
