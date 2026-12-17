# Requirements: Acciaieria Theme for Flappy Kiro

Upstream inputs: `intent-statement` (`ideation/intent-capture/intent-statement.md`) and the code knowledge base of the existing game (`business-overview`, `architecture`, `code-structure` in `aidlc/spaces/default/codekb/aidlc-workshop/`). Answers are in `requirements-analysis-questions.md` (cited as A-Q1 to A-Q11) and in the intent capture questions (cited as I-Q1 to I-Q6).

## Intent Analysis

- Goal: a Acciaieria-themed version of Flappy Kiro, beside the unchanged Kiro ghost version, chosen from a start menu. (intent-statement, Problem Statement)
- Baseline: "the minimum version" is the game as it exists now in `src/game.js` and `src/main.js` (code-structure, Layout), whose requirements are in `aidlc/spaces/default/intents/261216-flappy-kiro-game/inception/requirements-analysis/requirements.md`. The Acciaieria version keeps those rules, with the changes listed below. (intent-statement, Problem Statement; architecture, System Overview)
- Items to include: all 23 Acciaieria pictures in `assets/acciaieria/`. (I-Q1)

## Functional Requirements

### FR1. Start menu and version choice

- FR1.1. When the game loads, it shows a start menu with two choices, "Kiro" and "Acciaieria", and the Acciaieria banner picture `ui_acciaieria.png`. (I-Q2; I-Q1)
  - Given the page has just loaded, when it is drawn, then the choices "Kiro" and "Acciaieria" and the banner are visible and no round is running.
- FR1.2. The player picks a version by clicking its choice with the mouse. The chosen version is then ready, and a round starts on the first spacebar press as in the minimum version. (A-Q8)
  - Given the start menu is shown, when the player clicks "Acciaieria", then the Acciaieria version is shown ready to play and Ghosty and the walls do not move until the first spacebar press.
- FR1.3. The Kiro version plays and looks as the game does now. (intent-statement, Problem Statement; I-Q6)
  - Given the player clicked "Kiro", when a round is played, then the pictures, the one-collision rule and the scoring are the same as in the minimum version.

### FR2. In-game menu

- FR2.1. The Escape key during a round opens a menu that pauses the game, with these entries: Resume, Restart, Back to the menu, Sound on or off. (A-Q7)
  - Given a round in progress, when the player presses Escape, then the menu is shown and Ghosty and the walls stop moving.
- FR2.2. The game over screen shows the same menu without the Resume entry. (A-Q7)
  - Given a round has ended, when the game over screen is shown, then the menu shows Restart, Back to the menu and Sound on or off, and no Resume.
- FR2.3. Resume continues the round from where it stopped. Restart starts a new round in the same version with the score at 0, and with three lives in the Acciaieria version. Back to the menu shows the start menu. (A-Q7)
  - Given the menu is open during a round at score 7, when the player picks Resume, then the score is 7 and play continues.
  - Given the menu is open, when the player picks Restart, then a new round is ready with the score at 0.
- FR2.4. Sound on or off switches the jump and game over sounds off or on, and the menu shows the current state. (A-Q7)
  - Given sound is on, when the player picks Sound on or off, then neither sound plays until it is switched on again.

### FR3. Acciaieria look

- FR3.1. The Acciaieria bird is drawn with `bird_flap_01.png` to `bird_flap_04.png`, cycled in order at 8 to 12 frames a second while a round is in progress. (I-Q1)
  - Given a round in progress in the Acciaieria version, when one second passes, then the bird frame changes between 8 and 12 times, in the order 01, 02, 03, 04.
- FR3.2. Each new pair of walls is drawn with one of three looks, chosen at random with the same chance for each: steel pipes (`pipe_steel_top.png`, `pipe_steel_bottom.png`), hot pipes (`pipe_hot_top.png`, `pipe_hot_bottom.png`) and cranes (`obstacle_crane_top.png`, `obstacle_crane_bottom.png`). The gap size and the collision area do not depend on the look. (A-Q4)
  - Given 300 new pairs of walls, when their looks are counted, then each look appears at least once and no look is the only one.
  - Given two pairs with different looks, when their gaps are measured, then the gap sizes are equal.
- FR3.3. The background is drawn with `background_factory.png` as a skyline that scrolls slowly, `sign_tomorrow.png` as decoration, and `cloud_large.png` and `cloud_small.png` as scrolling sky. (I-Q1)
  - Given a round in progress, when time passes, then the skyline and the clouds move to the left more slowly than the walls.
- FR3.4. The ground is drawn with `ground_tile.png` and scrolls. (I-Q1)
  - Given a round in progress, when time passes, then the ground moves to the left.
- FR3.5. The Acciaieria version draws the game over plate `ui_game_over.png` on the game over screen and the score panel `ui_score.png` with the live score written over it. (I-Q1)
  - Given the score is 12, when a frame is drawn, then the score panel is shown with the number 12 drawn on it.
- FR3.6. The layers are drawn in this order, from back to front: sky, clouds, skyline and sign, walls and stars, Ghosty, ground, then the score, hearts and other on-screen information. (I-Q1)
  - Given a frame is drawn, when the draw calls are listed, then each layer is drawn after the layers before it in this order.

### FR4. Lives (Acciaieria version only)

- FR4.1. A Acciaieria round starts with three lives, shown with `heart_01.png`, `heart_02.png` and `heart_03.png`, one heart for each life. (I-Q4; I-Q6)
  - Given a new Acciaieria round, when it is drawn, then three hearts are shown.
- FR4.2. A collision with a wall or the ground costs one life when more than one life is left. After about one second, Ghosty returns to the starting height and the walls closest to him are cleared. The score and the wall speed are kept. (I-Q6; A-Q5)
  - Given three lives and a score of 4, when Ghosty hits a wall, then the lives become two, and after about one second Ghosty is at the starting height, no wall overlaps him, and the score is still 4.
- FR4.3. The round ends when the third life is lost, and the game over screen is shown. (I-Q6)
  - Given one life left, when Ghosty hits a wall, then the round ends and the game over screen shows the final score.

### FR5. Star bonus (Acciaieria version only)

- FR5.1. Each new pair of walls has a chance of about 1 in 8 of carrying a star in its gap. (A-Q6; I-Q3)
  - Given 800 new pairs of walls, when the stars are counted, then there are between 60 and 140.
- FR5.2. Picking up a star, by flying through it, adds 10 bonus points to the score, and the picked star disappears. The number 10 is set in one place so it can be changed. (A-Q6; I-Q3)
  - Given the score is 3, when Ghosty flies through a star, then the score becomes 13 and the star is gone.
- FR5.3. When a star is picked up, `collectible_star_glow.png` is shown briefly at its place. The glow does not collide with anything. (I-Q1)
  - Given a star was just picked up, when the next frames are drawn, then the glow picture is drawn at the star's place for a short time and Ghosty's collisions are unchanged.

### FR6. Missing files

- FR6.1. When a Acciaieria picture or sound cannot be loaded, that one item is drawn or played in the Kiro look and the game keeps working. (A-Q9)
  - Given `pipe_hot_top.png` cannot be loaded, when a pair of walls with the hot pipe look is drawn, then it is drawn with the Kiro look and no error stops the game.

### FR7. Collisions and the unchanged rules

- FR7.1. In the Acciaieria version, collisions between Ghosty and walls, and between Ghosty and the ground, follow the exact visible outline of the Acciaieria bird picture, pixel by pixel. The Kiro version keeps its 34 px square. (A-Q10; A-Q11)
  - Given a transparent corner of the bird picture overlaps a wall edge, when collisions are checked, then no collision happens.
  - Given a visible pixel of the bird overlaps a wall, when collisions are checked, then a collision happens.
- FR7.2. Decorations never collide: the clouds, the skyline, the sign, the hearts, the plates and the star glow. (I-Q1)
  - Given Ghosty overlaps a cloud, when collisions are checked, then no collision happens.
- FR7.3. Apart from the lives, the star and the collision outline, the Acciaieria version keeps the rules of the minimum version: the gap size, the wall spacing and speed rules, one point for each pair of walls passed, the first spacebar press starting a round, a spacebar press after game over starting a new round after the same short delay, and the jump and game over sounds. (intent-statement, Problem Statement; I-Q5)
  - Given the same random numbers, when the same keys are pressed in the Kiro and Acciaieria versions with the star and look choices ignored, then the gap sizes, wall positions and scores are the same until the first collision.
- FR7.4. Kiro and Acciaieria versions can each be played again after Back to the menu with no leftover state from the earlier round. (A-Q7)
  - Given a Acciaieria round with 1 life left was played, when the player goes Back to the menu and picks "Kiro", then the Kiro round starts with a score of 0 and the one-collision rule.

## Non-Functional Requirements

- NFR1. The game runs in a web browser and opens from `index.html` without a server or an install. (code-structure, Layout; architecture, System Overview)
  - Given a web browser, when `index.html` is opened from disk, then the start menu loads and both versions can be played.
- NFR2. The 18 tests of the minimum game stay green, and each requirement above has at least one test of its own. (intent-statement, Success Metrics)
  - Given the change is built, when `node --test test/game.test.js` runs, then no earlier test fails.
- NFR3. Each Acciaieria picture and sound is loaded once and reused. (A-Q9)
  - Given a round of 60 seconds, when the picture requests are counted, then each file was requested once.

## Constraints

- The workflow plan is `poc`, a quick proof of concept at Minimal depth. (intent-statement, Initial Scope Signal)
- The rules code in `src/game.js` has no browser code and the tests run in Node, so the split between rules and drawing stays. (architecture, Key Design Decisions)
- No new sounds, no new levels and no change to the rules of the minimum game beyond FR4, FR5 and FR7.1. (intent-statement, Initial Scope Signal)

## Assumptions

- The pixel-by-pixel outline in FR7.1 is prepared ahead of time as a small data file made from the four bird pictures, because browsers can refuse to read picture pixels when a page is opened from disk (NFR1). Reason: no answer says how the outline is obtained, and reading pixels at run time can break NFR1.
- During the pause of about one second after a lost life, Ghosty and the walls do not move, and play then continues without a key press. Reason: the answer says only that the game continues.
- "The walls closest to him are cleared" means the pair Ghosty is inside and every pair within 200 px ahead of him. Reason: no answer gives a distance, so 200 px is a tunable value.
- A lost life's heart is hidden. Reason: the three heart pictures are individual pictures, one for each life.
- The Acciaieria bird does not rotate with its vertical speed. Reason: the Kiro version does not rotate Ghosty, and the earlier prompt asks for rotation only if the game already does it.
- The Acciaieria version uses `jump.wav` and `game_over.wav`. Reason: no new sounds are in scope (I-Q5).
- The in-game menu is available in both versions. Reason: the answer to A-Q7 does not limit it to one version.
- The bird frames are cycled only while a round is in progress, and the first frame is shown when the game is ready or over. Reason: no answer says what the bird shows at those times.
- Where a picture is wider or taller than its place, it is scaled to the existing size of the same item, keeping its shape. Reason: the earlier prompt asks to keep aspect ratios, and picture sizes are not yet known.

## Out of Scope

- New sounds, new levels and any rule change beyond those listed. (intent-statement, Initial Scope Signal)
- Changes to the look or rules of the Kiro version. (FR1.3)

## Open Questions

- The picture sizes and any clipped or blank edges of the 23 Acciaieria files are unknown, because they were not opened in the scan. They are to be checked in Code Generation, as the earlier prompt asks.
- The seam in the ground picture, whose right-hand logo panel may show when repeated, is to be settled in Code Generation: a static strip or a cropped repeatable middle part.
- The 200 px distance and the 1 second pause are tunable values and not yet tried in play.
- The existing FR7.1 test of the minimum game names the three Kiro asset files and stays valid only while those files are unchanged. (code-quality-assessment, Technical Debt)
