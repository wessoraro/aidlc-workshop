# Requirements Analysis Questions

## Q1. [Product owner] How does a round start?

Context: the description says Ghosty moves right and falls on its own. If the round starts the moment the page loads, a player may lose before they are ready.

A. The round starts as soon as the game loads
B. The game waits for the first spacebar press, then the round starts
C. A start screen is shown first, and a spacebar press starts the round
D. Not yet defined
X. Other (please specify)

[Answer]: B. The game waits for the first spacebar press, then the round starts

## Q2. [Product owner] What happens after the game ends?

Context: the description says a collision ends the gameplay. It does not say whether the player can play again without reloading the page.

A. The game shows "game over" and the final score, and stays stopped
B. The game shows "game over" and the final score, and a spacebar press starts a new round
C. The game restarts a new round automatically after a short pause
D. Not yet defined
X. Other (please specify)

[Answer]: B. The game shows "game over" and the final score, and a spacebar press starts a new round

## Q3. [Product owner] Should the score be visible during play?

Context: each pair of walls passed awards one point. The player can only see the points if the score is shown.

A. Yes, the current score is shown on screen during play
B. Only the final score is shown, on the game over screen
C. Not yet defined
X. Other (please specify)

[Answer]: A. Yes, the current score is shown on screen during play

## Q4. [Product owner] Should the difficulty stay the same throughout a round?

Context: the description gives walls with equally sized gaps at random heights, and Ghosty moves at a constant pace. It does not say whether walls speed up or gaps shrink as the score grows.

A. Yes, speed and gap size stay fixed for the whole round
B. No, the game gets harder as the score grows
C. Not yet defined
X. Other (please specify)

[Answer]: B. No, the game gets harder as the score grows

## Q5. [Product owner] What gets harder as the score grows, and is it part of the minimum version?

Context: Q4 said the game gets harder as the score grows. The description says every pair of walls has equally sized gaps and Ghosty moves at a constant pace, so it is unclear what changes. This also affects whether the minimum core loop you described earlier includes it.

A. Walls move faster as the score grows, and this is part of the minimum version
B. Walls move faster as the score grows, and this is one of the extras for the final phase
C. The gap gets smaller as the score grows, and this is part of the minimum version
D. The gap gets smaller as the score grows, and this is one of the extras for the final phase
E. Not yet defined; decide at the extras phase
X. Other (please specify)

[Answer]: A. Walls move faster as the score grows, and this is part of the minimum version. "I want to clarify that the extras will be added in future at the reachment of the minimum. when the minimum is reached I will tell you after the test of the game."

## Consolidated Summary Confirmation

- A round starts on the first spacebar press; the game waits for it
- After a collision the game shows "game over" and the final score, and a spacebar press starts a new round
- The current score is shown on screen during play
- The game gets harder as the score grows: walls move faster, and this is part of the minimum version
- The extras are not part of this work: they are added in the future, after the minimum is reached and you have tested it, and you will tell me when

- Looks correct
- Request changes

[Answer]: Looks correct
