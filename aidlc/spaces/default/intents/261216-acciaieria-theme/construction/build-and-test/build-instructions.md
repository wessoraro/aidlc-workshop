# Build Instructions: Acciaieria Theme for Flappy Kiro

Inputs: `code-generation-plan`, `unit-test-instructions` and `code-summary` from Code Generation.

## Dependency installation

- None. The game has no libraries, and the tests and the picture tool use only what is built into Node (version 18 or later; Node v24 was used here).

## Environment setup

- No environment variables, configuration files or local services.

## Build commands

- None. There is no compile, bundle or transpile step. `index.html` loads `src/game.js`, `src/bird-masks.js`, `src/theme.js`, `src/menu.js` and `src/main.js` directly.
- Only when a picture in `assets/acciaieria/` changes: run `node tools/make-bird-masks.js` from the project root to rebuild `src/bird-masks.js`. A test fails if that file is out of date.

## Build verification

- Run the unit tests from the project root: `node --test test/game.test.js test/acciaieria.test.js` (or `npm test`). Expected: 56 tests, 56 passed.
- Play it: open `index.html` in a web browser, click "Kiro" or "Acciaieria", then press the spacebar. Press Escape during a round for the menu.

## Troubleshooting

- No sound: browsers block sound until the page has had a key press or a click. The sound setting is in the Escape menu.
- A Acciaieria item looks plain (green rectangles for pipes, a brown ground, a white box for the bird): that picture did not load, and the game uses the Kiro look for it. Check that `assets/acciaieria/` is next to `index.html` and the file names match exactly, including upper and lower case.
- The bird outline test fails with "out of date": run `node tools/make-bird-masks.js`.
- `node: command not found`: install Node 18 or later. The game itself does not need Node, only the tests and the picture tool do.
