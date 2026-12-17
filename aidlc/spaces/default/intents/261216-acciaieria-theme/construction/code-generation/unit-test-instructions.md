# Unit Test Instructions: Acciaieria Theme for Flappy Kiro

## Framework and setup

- The tests use the test runner built into Node (`node --test`). Node 18 or later is needed; nothing has to be installed.
- The 18 existing tests are in `test/game.test.js` and must stay green. The new tests are in `test/acciaieria.test.js`.
- The tests load the scripts in `src/` with `require` and use a fake canvas context, a fake picture loader and a fixed random function, so no browser is needed.

## How to run this unit's tests

Run from the project root:

```
node --test test/game.test.js test/acciaieria.test.js
```

The same command is behind `npm test`.

## Expected coverage targets

- About 32 new tests: one or more for each of FR1 to FR7 and NFR1 to NFR3 in `requirements.md`, plus the 18 existing tests, all passing.
- No line-coverage floor applies. The `poc` scope adds no extra new-test floor beyond the Minimal test strategy.

## Mocking and stubbing

- The random function is passed into the game, so tests give it a fixed sequence of numbers.
- The canvas context is replaced with a small fake that records the calls to `drawImage`, `fillRect` and `fillText` in order, which is how the layer order is checked.
- Pictures and sounds are replaced with stand-in objects. A failed load is simulated by a loader that rejects one named file.
- The bird outline tests use the generated `src/bird-masks.js` and small hand-made masks, so a transparent corner and a visible pixel can be placed exactly.

## Test data

- No data files besides the generated `src/bird-masks.js`. Each test builds a fresh game state.
