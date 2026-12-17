# API Documentation

No external or network API. The internal APIs are module exports.

## src/game.js
- `CONFIG`: WIDTH 480, HEIGHT 640, GROUND_HEIGHT 80, GHOST_X 110, GHOST_SIZE 34, GRAVITY 1500, FLAP_VELOCITY -450, WALL_WIDTH 64, WALL_SPACING 240, FIRST_WALL_X 560, GAP_SIZE 180, GAP_MARGIN 50, MAX_GAP_SHIFT 150, START_SPEED 150, SPEED_PER_POINT 8, MAX_SPEED 320, RESTART_DELAY_MS 500.
- `createGame({random})` returns a game object with fields `config`, `state`, `score`, `distance`, `speed`, `ghost {x,y,vy,size}`, `walls [{x,gapY,gapSize,passed}]`, `overAt`.
- `game.press(nowMs)` returns `'start'`, `'flap'`, `'restart'` or `null` (null when over and within the restart delay).
- `game.update(dt, nowMs)` returns `'over'` on the round-ending update, else `null`; does nothing unless playing.
- `game.reset()` rebuilds ghost and 4 walls, state `ready`.

State machine: ready -press-> playing -collision-> over -press after delay-> playing (reset first).

## src/main.js
- `ASSETS`: `{ghost: 'assets/ghosty.png', jump: 'assets/jump.wav', gameOver: 'assets/game_over.wav'}`.
- `drawFrame(ctx, game, images)`: paints background, walls, ground, ghost (`images.ghost` or a white square), and state text.
- `playSound(audio)`: resets and plays, ignoring errors.
- `start()`: browser bootstrap (image/audio load, keydown handler, rAF loop).
