# Test Results: Flappy Kiro

## Build status

- Success. There is no build step to run (see `build-instructions.md`).

## Unit tests

- Command, run from the project root: `node --test test/game.test.js`
- Exit code: 0
- Total 18, passed 18, failed 0, skipped 0.
- The command comes from `unit-test-instructions.md` and is the only distinct test command, so it ran once.

| Test | Requirement |
|------|-------------|
| walls scroll past Ghosty so he progresses to the right | FR1.1 |
| Ghosty descends with no key pressed | FR1.2 |
| Ghosty rises on a flap and never rises without one | FR1.3 |
| walls come in pairs with a gap between top and bottom parts | FR2.1 |
| every gap has the same size | FR2.2 |
| gap heights vary and consecutive gaps stay reachable | FR2.3 |
| passing a pair of walls adds one point | FR3.1 |
| the score is drawn while playing | FR3.2 |
| touching a wall ends the round | FR4.1 |
| touching the ground ends the round | FR4.2 |
| the game over screen shows "game over" and the final score | FR4.3 |
| nothing moves before the first spacebar press | FR5.1 |
| a spacebar press after game over starts a new round with score 0 | FR5.2 |
| wall speed at score 10 is higher than at score 0 and stays within the cap | FR6.1 |
| gap size stays equal as speed rises | FR6.2 |
| gap height does not depend on the score | FR6.2 |
| the game draws Ghosty with ghosty.png and uses the three asset files | FR7.1 |
| index.html has a canvas and loads both scripts; a failed sound does not crash | NFR1 |

## Failure details

- None.

## Coverage report

- No coverage run. The `poc` scope sets no coverage floor and the Testing Contract names none.

## Where the checks ran

- All 18 tests ran in Node, using a fake canvas context. None ran in a real browser engine. Checks of the picture, the score text, the game over text, the keyboard and the sounds therefore show that the code calls the right things, not that they look and sound right in a browser.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|-----------|--------|----------|--------|----------|--------------|---------|
| T1-minimal-tests | `code-generation-plan.md` Testing Contract, Minimal strategy | One test per requirement and a happy-path test per component | 18 tests cover FR1.1 to FR7.1 and NFR1 | Command output above; `cross-unit-traceability.md` | build-and-test | Met |
| T2-suite-green | `code-generation-plan.md` Testing Contract, poc scope floor | The existing test suite stays green | 18 of 18 pass; there was no earlier suite | Command output above | build-and-test | Met |
| T3-ci-before-merge | Testing Contract CI obligation | Not applicable | The plan runs no CI Pipeline | `aidlc-state.md` stage list | build-and-test | N/A |
| T4-browser-play | NFR1 in `requirements.md`: the game loads and is playable with the keyboard in a web browser | Plays in a real browser | Checked in Node with a fake canvas; not run in a browser engine | Command output above | build-and-test | Unverified |

T4 is `Unverified` only because no real browser engine ran the game. The approval gate says so.

## Loop-Back Log

None. No loop-back was needed.
