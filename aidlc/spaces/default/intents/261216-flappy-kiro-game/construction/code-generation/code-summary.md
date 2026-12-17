# Code Summary: Flappy Kiro

## How to play

- Open `index.html` in a web browser (double-click it). No server and no install are needed.
- Press the spacebar to start the round and to flap. Pass through the gaps in the walls to score. After a collision, press the spacebar again (after a short half-second pause) to start a new round.

## How to run the tests

From the project root: `node --test test/game.test.js` (or `npm test`). Node 18 or later. Result of the last run: 18 tests, 18 passed, 0 failed.

## Files created

| File | Purpose |
|------|---------|
| `index.html` | A 480 by 640 canvas that loads the two scripts |
| `package.json` | Project name and the `test` script |
| `src/game.js` | Game rules with no browser code: states, gravity, flap, walls, gaps, score, collisions, speed rise, restart |
| `src/main.js` | Drawing on the canvas, spacebar input, sounds |
| `test/game.test.js` | 18 tests covering FR1 to FR7 and NFR1 |

The three files in `assets/` (`ghosty.png`, `jump.wav`, `game_over.wav`) are only read.

## Key implementation decisions

- Ghosty stays at a fixed place on screen and the walls scroll left.
- Tuning values are in `CONFIG` at the top of `src/game.js`: gap size 180, start wall speed 150, speed rise 8 per point, speed cap 320, flap velocity -450, gravity 1500. They are guesses that have not been tried in a browser. Change them there after testing.
- A new gap is at most 150 pixels higher or lower than the previous one, so consecutive gaps can be passed. The height is random and never uses the score.
- The first spacebar press starts the round and also flaps. Holding the key does not repeat the flap.
- A sound that cannot play is ignored, so it cannot stop the game.
- The ceiling of the screen does not end a round.

## Test coverage summary

- 18 tests, at least one for each of FR1.1 to FR7.1 and NFR1, with two for FR6.2.
- No line-coverage floor applies in the `poc` scope.

## Tests written but not executed

None. All 18 tests ran.

## Not checked

- The game was not opened in a real browser. How it feels to play (difficulty, flap height, wall speed) is untested. The sounds and the picture were checked only by tests that read the code and use a fake canvas.

## Deviations from the plan

None. The plan steps 1 to 8 are done.
