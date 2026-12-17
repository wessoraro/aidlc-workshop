# Requirements: Flappy Kiro

Upstream input: `intent-statement` (`ideation/intent-capture/intent-statement.md`). Answers are in `requirements-analysis-questions.md` and are cited as Q1 to Q5 below.

## Intent Analysis

- Goal: a Flappy Bird clone called Flappy Kiro, an arcade-style game where the player steers a ghost called Ghosty through walls. (intent-statement, Problem Statement)
- Audience: everybody, adults and kids. (intent-statement, Target Customer)
- Minimum version: the core loop works. The extras come later, after the minimum is reached and the person has tested the game; the person will say when. (intent-statement, Success Metrics; Q5)

## Functional Requirements

### FR1. Movement and control

- FR1.1. Ghosty moves persistently to the right for the whole round. (intent-statement, Problem Statement)
  - Given a round in progress, when time passes, then Ghosty's horizontal progress through the wall field increases.
- FR1.2. Ghosty descends automatically. (intent-statement, Problem Statement)
  - Given a round in progress and no key pressed, when time passes, then Ghosty's height decreases.
- FR1.3. Ghosty ascends only when the player taps the spacebar. (intent-statement, Problem Statement)
  - Given a round in progress, when the player taps the spacebar, then Ghosty rises.
  - Given a round in progress, when the player presses no key, then Ghosty never rises.

### FR2. Walls

- FR2.1. The game presents a series of walls, each a pair with a gap between its two parts. (intent-statement, Problem Statement)
- FR2.2. Every gap has the same size. (intent-statement, Problem Statement)
  - Given any two wall pairs in a round, when their gaps are measured, then the sizes are equal.
- FR2.3. The height of each gap is chosen at random. (intent-statement, Problem Statement)
  - Given 20 wall pairs in a round, when the gap heights are compared, then they are not all the same.

### FR3. Scoring

- FR3.1. Each successful pass through a pair of walls awards the player one point. (intent-statement, Problem Statement)
  - Given the score is N, when Ghosty passes through a wall gap without a collision, then the score becomes N + 1.
- FR3.2. The current score is shown on screen during play. (Q3)
  - Given a round in progress, when the score changes, then the displayed score shows the new value.

### FR4. Collision and game end

- FR4.1. A collision between Ghosty and a wall ends the round. (intent-statement, Problem Statement)
  - Given a round in progress, when Ghosty touches a wall, then the round ends.
- FR4.2. A collision between Ghosty and the ground ends the round. (intent-statement, Problem Statement)
  - Given a round in progress, when Ghosty touches the ground, then the round ends.
- FR4.3. When a round ends, the game shows "game over" and the final score. (Q2)
  - Given a round has just ended, when the game over screen appears, then it shows the text "game over" and the score reached.

### FR5. Round start and restart

- FR5.1. The game waits for the player's first spacebar press, and the round starts then. (Q1)
  - Given the game has just loaded, when no key has been pressed, then Ghosty and the walls do not move.
  - Given the game has just loaded, when the player presses the spacebar for the first time, then the round starts.
- FR5.2. After a round ends, a spacebar press starts a new round with the score reset to zero. (Q2)
  - Given the game over screen is shown, when the player presses the spacebar, then a new round starts and the score is 0.

### FR6. Rising difficulty

- FR6.1. The walls move faster as the score grows. This is part of the minimum version. (Q4, Q5)
  - Given a round in progress, when the score is 10, then the wall speed is higher than the wall speed at score 0.
- FR6.2. The gap size stays equal across all wall pairs while the speed rises. The gap height changes randomly from one wall pair to the next, and this change is not tied to the score or to the rising difficulty. Its purpose is to keep the game from being the same every round. (intent-statement, Problem Statement; feedback at the Requirements Analysis approval gate)
  - Given a round in progress at any score, when any two gaps are measured, then the sizes are equal.
  - Given 20 wall pairs in a round, when the gap heights are compared, then they are not all the same.
  - Given a round in progress, when the score rises from 0 to 10, then the gap heights follow no rule based on the score.

### FR7. Look and sound

- FR7.1. The game uses the three files already in the `assets/` folder: `ghosty.png`, `jump.wav` and `game_over.wav`. (intent-statement, Initial Scope Signal; Q4)
  - Given the game is running, when Ghosty is drawn, then it is drawn with `ghosty.png`.

## Non-Functional Requirements

- NFR1. The game runs in a web browser. (intent-statement, Initial Scope Signal; Q3)
  - Given a current web browser, when the player opens the game, then it loads and is playable with the keyboard.

## Constraints

- The workflow plan is `poc`, a quick proof of concept at Minimal depth. (intent-statement, Initial Scope Signal)
- The only input in the description is the spacebar. (intent-statement, Problem Statement)

## Assumptions

- The sound `jump.wav` plays when Ghosty rises and `game_over.wav` plays when a round ends. Reason: the file names point to those moments, and Q4 chose to use all three files, but no answer names the moment for each sound.
- The ceiling of the screen does not end a round. Reason: the description names only walls and the ground as collisions.

## Out of Scope

- The extras: these are added in the future, after the minimum is reached and the person has tested the game, and the person will say when. (Q5)
- Anything beyond the requirements above: no start screen, no saved high score, no menu. Reason: the person excluded nothing explicitly, so these are simply not requested. (intent-statement, Initial Scope Signal)

## Open Questions

- By how much the wall speed rises per point, and whether it has a maximum, is not decided. It needs a decision before Code Generation sets the values.
- The size of the gap, the wall speed at the start and the strength of a flap are not decided.
