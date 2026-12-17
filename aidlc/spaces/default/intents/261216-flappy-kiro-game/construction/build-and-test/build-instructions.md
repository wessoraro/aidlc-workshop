# Build Instructions: Flappy Kiro

Inputs: `code-generation-plan`, `unit-test-instructions` and `code-summary` from Code Generation.

## Dependency installation

- None. The game has no libraries, and the tests use the test runner built into Node (version 18 or later; Node v24 was used here).

## Environment setup

- No environment variables, configuration files or local services.

## Build commands

- None. There is no compile, bundle or transpile step. `index.html` loads `src/game.js` and `src/main.js` directly.

## Build verification

- Run the unit tests from the project root: `node --test test/game.test.js` (or `npm test`). Expected: 18 tests, 18 passed.
- Play it: open `index.html` in a web browser and press the spacebar.

## Troubleshooting

- No sound: browsers block sound until the page has had a key press. The first spacebar press starts the sound.
- Ghosty shows as a white square: `assets/ghosty.png` did not load. Check that the `assets/` folder is next to `index.html`.
- `node: command not found`: install Node 18 or later. The game itself does not need Node, only the tests do.
