# Dependencies

## External
None. package.json declares no dependencies or devDependencies. Tests use Node built-ins only (see technology-stack.md).

## Internal
- main.js -> game.js (require or global `FlappyGame`)
- index.html -> game.js, main.js (load order game then main)
- game.test.js -> game.js, main.js, and reads index.html, src/main.js and the three asset files
- main.js -> assets/ghosty.png, assets/jump.wav, assets/game_over.wav
