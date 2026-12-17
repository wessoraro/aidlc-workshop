# Architecture

## Architecture Analysis

### System Overview
A static, client-only web page. index.html hosts one 480x640 canvas and loads two plain scripts. src/game.js holds all rules and state with no browser dependency. src/main.js owns drawing, input, audio and the frame loop.

### Architectural Style
Monolithic client app with a two-layer split: pure game logic (game.js) and a browser shell (main.js). Evidence: game.js exports through `module.exports` or `root.FlappyGame`; main.js requires it or reads the global.

### Component Relationships

```mermaid
flowchart LR
  HTML[index.html] --> GJ[src/game.js]
  HTML --> MJ[src/main.js]
  MJ -->|createGame, press, update| GJ
  MJ --> Canvas[Canvas 2D]
  MJ --> Audio[HTMLAudioElement]
  MJ --> Assets[assets/ghosty.png, jump.wav, game_over.wav]
  T[test/game.test.js] --> GJ
  T --> MJ
```

Text fallback: index.html loads game.js then main.js. main.js calls game.js, draws to the canvas, plays audio and loads the three assets. The tests import both modules.

### Data Flow
Space keydown -> `game.press(now)` -> state change and event string -> `playSound`. Each animation frame: `game.update(dt, now)` mutates state -> `drawFrame(ctx, game, images)` reads state and paints.

### Key Design Decisions
- Rules are separated from rendering so tests run in Node with a fake canvas context.
- Injectable `random` makes wall generation deterministic in tests.
- dt is capped at 0.05 s to avoid tunnelling after a tab pause.
- Sound failures are swallowed so audio never breaks the game.

### Improvement Opportunities
- Theme/sprite layer: replace `ASSETS` with a manifest, add a preloader, and give `drawFrame` image lookups per element (background, pipes, ground, bird frames). Hitbox and sizes stay in `CONFIG`.
- Keep `drawFrame` tolerant of missing images, since tests pass `{}`.

## Interaction Diagrams

```mermaid
sequenceDiagram
  participant P as Player
  participant M as main.js
  participant G as game.js
  P->>M: Space keydown
  M->>G: press(now)
  G-->>M: start / flap / restart / null
  M->>M: playSound(jump) if result
  loop each animation frame
    M->>G: update(dt, now)
    G-->>M: over or null
    M->>M: playSound(gameOver) on over
    M->>M: drawFrame(ctx, game, images)
  end
```

Text fallback: the player presses Space; main.js calls press and plays the jump sound on any result. Every frame main.js calls update, plays the game-over sound when it returns over, then draws.
