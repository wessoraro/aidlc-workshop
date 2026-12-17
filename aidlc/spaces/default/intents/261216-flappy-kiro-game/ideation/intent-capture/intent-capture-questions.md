# Intent Capture Questions

## Sources

- [desc] Initial description: "I want to build a Flappy Bird clone called Flappy Kiro. \nFlappy Kiro is an arcade-style game in which the player controls a ghost called Ghosty, which moves persistently to the right. They are tasked with navigating Ghosty through a series of walls that have equally sized gaps placed at random heights. \nGhosty automatically descends and only ascends when the player taps the spacebar. Each successful pass through a pair of walls awards the player one point. Colliding with a wall or the ground ends the gameplay."
- [scope] Workflow-selected scope: `poc`.

## Q1. [Product owner] Who is Flappy Kiro for, and why build it?

Context: the description says what the game does but not who plays it or what prompted building it. The answer shapes the problem statement and the stakeholder map.

A. A personal or hobby project; the builder is the player
B. A demo or showcase for others to try
C. A learning exercise for the team
D. Not yet defined
X. Other (please specify)

[Answer]: X. Other (please specify): It's for everybody, adults and kids.

## Q2. [Product owner] What would make this first version a success?

Context: success needs to be something that can be checked, since it is the pass/fail line for the finished game.

A. The core loop works: Ghosty falls, flaps on spacebar, passes walls for points, and the game ends on a collision
B. The core loop works and the score is shown on screen while playing
C. The core loop works and a player can restart after the game ends
D. Not yet defined
X. Other (please specify)

[Answer]: A. The core loop works: Ghosty falls, flaps on spacebar, passes walls for points, and the game ends on a collision. "1 is the minimum requisites but i want also a final phase to add extra things in the game (I'll decide at the end after the minimum is reached)"

## Q3. [Product owner] Where should people play it?

Context: this decides the kind of game that gets built, since a spacebar tap implies a keyboard.

A. In a web browser
B. As a desktop application
C. In the terminal
D. Not yet defined
X. Other (please specify)

[Answer]: A. In a web browser

## Q4. [Product owner] Should the sound and image files already in the `assets/` folder (`ghosty.png`, `jump.wav`, `game_over.wav`) be used?

Context: the folder already holds a Ghosty image and two sound effects. Using them affects how the game looks and sounds.

A. Yes, use all three files
B. Use the image only; no sound
C. Do not use them; draw simple shapes instead
D. Not yet defined
X. Other (please specify)

[Answer]: A. Yes, use all three files. "maybe will be required also some files for the extra things"

## Q5. [Product owner] What does this first version leave out?

Context: the plan is already chosen as a quick proof of concept (`poc`), so this asks only what the game should not do in this first version.

A. Nothing beyond the described game: no menus, no saved high score, no difficulty levels
B. No saved high score, but a start screen is wanted
C. No sound effects
D. None; nothing is excluded
E. Not yet defined
X. Other (please specify)

[Answer]: D. None; nothing is excluded

## Consolidated Summary Confirmation

- Audience: everybody, adults and kids
- Success: the core loop works (Ghosty falls, flaps on spacebar, passes walls for points, game ends on a collision), plus a final phase for extras that the person decides on after the minimum is reached
- Platform: a web browser
- Assets: use the three files in `assets/`; more files may be needed for the extras
- Left out of the first version: nothing is excluded

- Looks correct
- Request changes

[Answer]: Looks correct
