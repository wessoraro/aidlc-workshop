# Test Results: Acciaieria Theme for Flappy Kiro

## Build status

- Success. There is no build step to run (see `build-instructions.md`).

## Unit tests

- Command, run from the project root: `node --test test/game.test.js test/acciaieria.test.js`
- Exit code: 0
- Total 56, passed 56, failed 0, skipped 0.
- 18 of these are the tests of the Kiro game in `test/game.test.js`, run without changes. 38 are new, in `test/acciaieria.test.js`.
- The command comes from `unit-test-instructions.md` and is the only distinct test command, so it ran once.

| Requirement | Tests |
|-------------|-------|
| FR1.1, FR1.2, FR1.3 | start menu choices and banner; a click readies Acciaieria; Kiro keeps its look and one-collision rule |
| FR2.1 to FR2.4 | Escape menu with four entries and pause; game over menu without Resume; Resume, Restart, Back to the menu; sound setting |
| FR3.1 | bird frame order and 8 to 12 changes a second (game rules and drawing) |
| FR3.2 | three looks at about equal chance; gap size and collision column the same for every look |
| FR3.3, FR3.4 | skyline and clouds slower than walls; ground scrolls and is drawn without its logo panel |
| FR3.5, FR3.6 | score over the panel and game over plate; layer order in one frame |
| FR4.1, FR4.2, FR4.3 | three lives and hearts; lost life, pause and cleared walls; round ends on the third life; game over sound once |
| FR5.1, FR5.2, FR5.3 | star chance in 800 pairs; star adds 10 and disappears; glow drawn briefly |
| FR6.1 | one failed picture falls back to the Kiro look; no Acciaieria pictures at all still plays |
| FR7.1 to FR7.4 | outline masks, scale and freshness; transparent corner and visible pixel; ground hit; decorations never collide; Acciaieria and Kiro equal until the first collision; Back to the menu leaves no state |
| NFR1, NFR2, NFR3 | `index.html` loads plain scripts in order; the runner runs and the Kiro game is unchanged by default; each picture requested once |
| Earlier game (FR1 to FR7 of the minimum game) | the 18 tests in `test/game.test.js` |

## Failure details

- None in the last run.

## Fix after the first playtest

- The person played the Acciaieria version and reported that the score did not update properly and was drawn over another score. Cause: `ui_score.png` has "000" printed in it, and the live score was written on top of those printed digits, so two numbers overlapped and the printed "000" never changed.
- Fix in `src/theme.js`: the printed digits are covered with the panel's colour, and the live score is written in their place with at least three digits ("012"). The cover area is `LOOK.SCORE_DIGITS` and its colour `LOOK.SCORE_COVER`, both measured by eye from the picture and tunable.
- The FR3.5 test now also checks that the printed digits are covered before the score is written, that only one score is drawn, that the score follows the game score, and that a score over 999 is drawn in full.
- After the fix: 56 of 56 pass with the same command.

## Change after the second playtest: no pause on a lost life

- The person asked that a lost life no longer pause the game: Ghosty and the obstacle he hit blink briefly and play carries on.
- Change in `src/game.js`: on a lost life (when lives are left) the game stays in play. For `BLINK_MS` (1000 ms) Ghosty cannot be hit, the hit wall gives no point, and the ground holds him up; after a ground hit he bounces up. Nothing is cleared and he is not moved back to the start. `BLINK_PERIOD_MS` (160 ms) sets the blink speed. The earlier `LIFE_PAUSE_MS` and `CLEAR_AHEAD` values are gone.
- Change in `src/theme.js`: during the off part of the blink, Ghosty and the hit obstacle are not drawn; every other wall is.
- Tests: the two lost-life tests were replaced by three (play carries on at once; no second hit while blinking and a hit again after it; no point for the hit wall and a bounce off the ground), and one drawing test checks that only Ghosty and the hit obstacle blink.
- After the change: 58 of 58 pass with the same command.

## Coverage report

- No coverage run. The `poc` scope sets no coverage floor and the Testing Contract names none.

## Where the checks ran

- All 56 tests ran in Node, using a fake canvas, stand-in pictures, a fake sound callback and a loader that rejects named files. None ran in a real browser engine. The checks of the menus, the clicks, the drawing, the layer order, the fallbacks and the sound setting therefore show that the code calls the right things, not that the game looks right, loads from disk or sounds right in a browser.
- The real 23 pictures were used only to make the bird outlines. They were never composed into a screen in a test.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|-----------|--------|----------|--------|----------|--------------|---------|
| T1-minimal-tests | `code-generation-plan.md` Testing Contract, Minimal strategy | One test per requirement and a happy-path test per component | 38 new tests cover FR1.1 to FR7.4 and NFR1 to NFR3 | Command output above; `cross-unit-traceability.md` | build-and-test | Met |
| T2-suite-green | `code-generation-plan.md` Testing Contract, poc scope floor | The existing test suite stays green | The 18 earlier tests pass, unchanged; 56 of 56 pass in all | Command output above | build-and-test | Met |
| T3-ci-before-merge | Testing Contract CI obligation | Not applicable | The plan runs no CI Pipeline | `aidlc-state.md` stage list | build-and-test | N/A |
| T4-browser-play | NFR1 and FR1.2 to FR3.6, FR5.3, FR6.1 in `requirements.md`: the game loads from disk, is played with mouse and keyboard, and the Acciaieria pictures are drawn | Works in a real browser | Checked in Node with fakes; not run in a browser engine | Command output above | build-and-test | Unverified |

T4 is `Unverified` only because no real browser engine ran the game. The approval gate says so.

## Loop-Back Log

None. No loop-back was needed.
