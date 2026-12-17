# Code Quality Assessment

## Tests
test/game.test.js, about 18 tests keyed to requirement ids, deterministic via a seeded random and a fake canvas context. Rules are well covered; `start()` and the real loop are untested. No coverage tooling. Tests were not run in this scan.

## Tooling
No linter, formatter, CI or coverage config.

## Documentation
README is minimal. Source files have header comments and commented CONFIG values.

## Technical Debt
- Hard-coded colours and asset paths in main.js; single-image loading without error handling or preloading.
- FR7.1 pins the three current asset names and will need updating if ghosty.png is replaced.
- Square hitbox (GHOST_SIZE 34) independent of any sprite shape.
- No Node version pin.
- 23 themed PNGs are unreferenced; their dimensions were not inspected.

## Overall
Small, readable and well separated; ready to extend with a sprite layer if `drawFrame` stays tolerant of missing images.
