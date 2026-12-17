# Unit Test Instructions: Flappy Kiro

## Framework and setup

- The tests use the test runner built into Node (`node --test`). Node 18 or later is needed; nothing has to be installed.
- The tests live in `test/game.test.js`. They load `src/game.js` and `src/main.js` with `require`, and use a fake canvas context, so no browser is needed.

## How to run this unit's tests

Run from the project root:

```
node --test test/game.test.js
```

The same command is behind `npm test`.

## Expected coverage targets

- 18 tests: one or more for each of FR1 to FR7 and NFR1 in `requirements.md`.
- No line-coverage floor applies. The `poc` scope adds no extra new-test floor beyond the Minimal test strategy.

## Mocking and stubbing

- The random function is passed into the game, so tests give it a fixed sequence of numbers.
- The canvas context is replaced with a small fake that records the calls to `fillText` and `drawImage`.
- Images and sounds are replaced with stand-in objects. The test for FR7.1 reads `src/main.js` and checks that it names `assets/ghosty.png`, `assets/jump.wav` and `assets/game_over.wav`.

## Test data

- No data files. Each test builds a fresh game state.
