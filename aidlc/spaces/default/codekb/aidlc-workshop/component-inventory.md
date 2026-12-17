# Component Inventory

## game.js
Rules engine: physics, wall generation, scoring, speed ramp, collision, state machine. Depends on nothing. API in api-documentation.md.

## main.js
Browser shell: `drawFrame` rendering, `playSound`, `start` loop and input, `ASSETS` paths. Depends on game.js, Canvas 2D, Image, Audio.

## index.html
Page shell and script loader. Depends on game.js and main.js (order matters).

## game.test.js
Node tests for rules (FR1-FR6), rendering with a fake context (FR3.2, FR4.3, FR7.1) and page wiring (NFR1). Depends on game.js, main.js, node:test.

## Assets
ghosty.png, jump.wav, game_over.wav (in use); assets/danieli_flappy/ 23 PNGs (unused). See code-structure.md.
