# Cross-Unit Traceability: Flappy Kiro

Verdict: pass. Every requirement in `requirements.md` is built. There is one stage-level run of Code Generation and no separate Units, so the owning stage for every row is `code-generation`.

Source of the table: `aidlc engine sensor-traceability --stage build-and-test`, which returned `pass: true` and no uncovered IDs.

| ID | Covered | Built in | Checked by |
|----|---------|----------|------------|
| FR1.1 | yes | `src/game.js` | test "walls scroll past Ghosty so he progresses to the right" |
| FR1.2 | yes | `src/game.js` | test "Ghosty descends with no key pressed" |
| FR1.3 | yes | `src/game.js` | test "Ghosty rises on a flap and never rises without one" |
| FR2.1 | yes | `src/game.js` | test "walls come in pairs with a gap between top and bottom parts" |
| FR2.2 | yes | `src/game.js` | test "every gap has the same size" |
| FR2.3 | yes | `src/game.js` | test "gap heights vary and consecutive gaps stay reachable" |
| FR3.1 | yes | `src/game.js` | test "passing a pair of walls adds one point" |
| FR3.2 | yes | `src/main.js` | test "the score is drawn while playing" (Node, fake canvas) |
| FR4.1 | yes | `src/game.js` | test "touching a wall ends the round" |
| FR4.2 | yes | `src/game.js` | test "touching the ground ends the round" |
| FR4.3 | yes | `src/main.js` | test "the game over screen shows game over and the final score" (Node, fake canvas) |
| FR5.1 | yes | `src/game.js` | test "nothing moves before the first spacebar press" |
| FR5.2 | yes | `src/game.js` | test "a spacebar press after game over starts a new round with score 0" |
| FR6.1 | yes | `src/game.js` | test "wall speed at score 10 is higher than at score 0 and stays within the cap" |
| FR6.2 | yes | `src/game.js` | tests "gap size stays equal as speed rises" and "gap height does not depend on the score" |
| FR7.1 | yes | `src/main.js` | test "the game draws Ghosty with ghosty.png and uses the three asset files" (reads the code) |
| NFR1 | yes | `index.html` | test "index.html has a canvas and loads both scripts" (Node, no browser engine) |

## Uncovered elements

None.

## Where the browser-related checks ran

FR3.2, FR4.3, FR7.1 and NFR1 were checked in Node with a fake canvas, not in a real browser engine.
