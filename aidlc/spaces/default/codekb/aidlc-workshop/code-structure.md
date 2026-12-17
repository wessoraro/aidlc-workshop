# Code Structure

## Layout
| Path | Class | Notes |
|---|---|---|
| index.html | entry/config | canvas#game 480x640, inline CSS, two script tags |
| package.json | config | name flappy-kiro 1.0.0, private, `test` script |
| src/game.js | service/model | 162 lines, rules and state machine |
| src/main.js | controller/view | 102 lines, drawing, input, audio, loop |
| test/game.test.js | test | 249 lines, about 18 tests tagged FR/NFR |
| assets/ | static | ghosty.png, jump.wav, game_over.wav |
| assets/danieli_flappy/ | static | 23 PNGs, unreferenced by code |
| img/example-ui.png, README.md, LICENCE.md | docs | |

The 23 PNGs: background_factory, bird_flap_01-04, cloud_large, cloud_small, collectible_star, collectible_star_glow, ground_tile, heart_01-03, obstacle_crane_bottom/top, pipe_hot_bottom/top, pipe_steel_bottom/top, sign_tomorrow, ui_danieli, ui_game_over, ui_score.

## Code Patterns
- IIFE modules with `'use strict'`, `var`, ES5 style, closures for private state.
- Dual export: CommonJS when `module` exists, otherwise a global (`FlappyGame`); main.js auto-starts when a `#game` element exists.
- State object with string states `ready`, `playing`, `over`.
