# Cross-Unit Traceability: Acciaieria Theme for Flappy Kiro

Verdict: pass. Every requirement in `requirements.md` is built. There is one stage-level run of Code Generation and no separate Units, so the owning stage for every row is `code-generation`.

Source of the table: `aidlc engine sensor-traceability --stage build-and-test`, which returned `pass: true` and no uncovered IDs.

| ID | Covered | Built in | Checked by (test name begins with the ID) |
|----|---------|----------|------------------------------------------|
| FR1.1 | yes | `src/menu.js` | "the start menu shows the choices Kiro and Acciaieria and the banner, and no round runs" (Node, fake canvas) |
| FR1.2 | yes | `src/menu.js` | "a click on Acciaieria readies that version and nothing moves until the first space press" (Node, no real mouse) |
| FR1.3 | yes | `src/main.js` | "the Kiro version plays with the Kiro look and the one-collision rule" |
| FR2.1 | yes | `src/menu.js` | "Escape opens the in-game menu with four entries and the game stops" |
| FR2.2 | yes | `src/menu.js` | "the game over screen shows the menu without Resume" |
| FR2.3 | yes | `src/menu.js` | "Resume keeps the score, Restart starts again at 0 with three lives, Back shows the start menu" |
| FR2.4 | yes | `src/menu.js` | "the sound setting silences the jump and game over sounds and the menu shows its state" |
| FR3.1 | yes | `src/theme.js` | "the bird frame changes 8 to 12 times a second, in the order 1, 2, 3, 4" and "the bird pictures are drawn in the order 1, 2, 3, 4" |
| FR3.2 | yes | `src/game.js` | "each new pair of walls gets one of three looks with about equal chance" and "the gap size and the collision column do not depend on the look" |
| FR3.3 | yes | `src/theme.js` | "skyline and clouds move left slower than the walls, the ground moves with them" (Node, fake canvas) |
| FR3.4 | yes | `src/theme.js` | "the ground picture is drawn without its logo panel" |
| FR3.5 | yes | `src/theme.js` | "the score is written over the score panel, and the game over plate is drawn on game over" |
| FR3.6 | yes | `src/theme.js` | "layer order in one frame" |
| FR4.1 | yes | `src/game.js` | "a new Acciaieria round has three lives" and "one heart is drawn for each life left" |
| FR4.2 | yes | `src/game.js` | "a hit costs a life and play continues after about one second" and "the walls closest to Ghosty are cleared" |
| FR4.3 | yes | `src/game.js` | "the round ends when the third life is lost" and "the game over sound plays once, on the third life" |
| FR5.1 | yes | `src/game.js` | "about 1 in 8 new pairs of walls carry a star" |
| FR5.2 | yes | `src/game.js` | "flying through a star adds the bonus once, and the star disappears" |
| FR5.3 | yes | `src/theme.js` | "the glow is drawn briefly where a star was picked up and does not collide" |
| FR6.1 | yes | `src/theme.js` | "a picture that cannot be loaded is drawn in the Kiro look" and "with no Acciaieria picture at all ... both screens still draw and play" |
| FR7.1 | yes | `src/game.js` | "a transparent corner of the bird does not collide, a visible pixel does", "the ground is hit by visible pixels only", and the mask tests |
| FR7.2 | yes | `src/game.js` | "decorations never collide" |
| FR7.3 | yes | `src/game.js` | "Acciaieria and Kiro give equal gaps, wall positions and scores until the first collision" |
| FR7.4 | yes | `src/menu.js` | "after Back to the menu a new Kiro round has score 0 and the one-collision rule" |
| NFR1 | yes | `index.html` | "index.html loads plain scripts in order ..." (Node, no browser engine) |
| NFR2 | yes | `test/acciaieria.test.js` | the 18 tests of `test/game.test.js` passing, and "the unit test runner runs this file and the Kiro game is unchanged by default" |
| NFR3 | yes | `src/theme.js` | "each Acciaieria picture is requested once, however long the game runs" |

## Uncovered elements

None.

## Where the browser-related checks ran

FR1.1 to FR3.6, FR5.3, FR6.1 and NFR1 were checked in Node with a fake canvas and stand-ins, not in a real browser engine.
