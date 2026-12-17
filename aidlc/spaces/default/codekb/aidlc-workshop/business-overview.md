# Business Overview

## Purpose
Flappy Kiro is a single-player browser game, a Flappy Bird clone starring the Kiro mascot "Ghosty". Source: package.json description, README.md.

## Key Functionality
- Ghosty falls under gravity and flaps up on Space; walls with a fixed-size gap scroll left.
- One point per wall pair passed; speed rises with score up to a cap.
- Touching a wall or the ground ends the round; Space restarts after a short delay.
- Jump and game-over sounds.

Details of the rules and constants: see api-documentation.md.

## Users and Context
Players on a desktop browser with a keyboard. No accounts, no network, no persistence (no high score saved).

## Current Gap Relevant to the Active Intent (danieli-theme)
The game is drawn with flat colours and one sprite. assets/danieli_flappy/ holds 23 unused PNGs (bird frames, pipes, cranes, clouds, ground, hearts, stars, UI labels, factory background) that suggest a themed re-skin. Hearts and collectibles imply features the game does not have yet. See architecture.md for the plug-in points.
