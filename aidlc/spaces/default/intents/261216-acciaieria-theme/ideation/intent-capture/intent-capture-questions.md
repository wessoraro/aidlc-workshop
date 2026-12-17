# Intent Capture Questions

## Sources

- [desc] Initial description: "start the new one with acciaieria theme in this workspace keeping the kiro ghost version and the new one with acciaieria version that uses the same rules of the minimum version plus the extra present in the prompt that i gave you with acciaieria theme"
- [scope] Workflow-selected scope: `poc`.

## Q1. [Product owner] Which Acciaieria items should this version include?

Context: your earlier prompt lists 23 image files in `assets/acciaieria/`, and all 23 are in the folder now. They are a 4-frame bird, three obstacle looks (steel pipe, hot pipe, crane), a factory skyline, a sign, two clouds, a ground tile, an optional star with a glow, three hearts, and three plates (theme banner, game over, score).

A. All of them, as listed in the earlier prompt
B. Only the look of the game: bird, obstacles, skyline, sign, clouds, ground, and the three plates; no star and no hearts
C. Not yet defined
X. Other (please specify)

[Answer]: A. All of them, as listed in the earlier prompt

## Q2. [Product owner] How does the player choose between the Kiro ghost version and the Acciaieria version?

Context: the minimum game has no menu. You want to keep the Kiro ghost version and add the Acciaieria one, and your earlier prompt asks for a theme choice in a menu.

A. One game with a start menu where the player picks "Kiro" or "Acciaieria" before playing
B. Two separate pages in the same project: the current `index.html` for Kiro, and a second page for Acciaieria
C. Not yet defined
X. Other (please specify)

[Answer]: A. One game with a start menu where the player picks "Kiro" or "Acciaieria" before playing

## Q3. [Product owner] Should the optional star give a bonus?

Context: the minimum game has no collectibles. Your earlier prompt says the star is optional and the bonus should be configurable. A star is picked up by flying through it.

A. Yes, a star appears in some wall gaps and gives bonus points; the number of points is easy to change in one place
B. No, leave the star out of this version
C. Not yet defined
X. Other (please specify)

[Answer]: A. Yes, a star appears in some wall gaps and gives bonus points; the number of points is easy to change in one place

## Q4. [Product owner] What should the three heart images be used for?

Context: the minimum game has no lives, and you want the same rules as the minimum version. The earlier prompt says the hearts are life icons only if the game has lives, and otherwise decoration in the theme menu.

A. Decoration in the Acciaieria menu only; the game still has no lives
B. Add three lives to the Acciaieria version, shown with the hearts
C. Leave the hearts out
D. Not yet defined
X. Other (please specify)

[Answer]: B. Add three lives to the Acciaieria version, shown with the hearts

## Q6. [Product owner] How do the three lives work?

Context: Q4 added three lives to the Acciaieria version, but the minimum game ends the round on the first collision, and you also asked for the same rules as the minimum version. The lives change that rule, so this asks exactly how they work.

A. A collision with a wall or the ground costs one life and the round goes on after a short pause; the round ends when the third life is lost, and the Kiro ghost version keeps its one-collision rule
B. The lives replace the one-collision rule in both versions
C. Not yet defined
X. Other (please specify)

[Answer]: A. A collision with a wall or the ground costs one life and the round goes on after a short pause; the round ends when the third life is lost, and the Kiro ghost version keeps its one-collision rule

## Consolidated Summary Confirmation

- Items: all of the Acciaieria items in the earlier prompt (4-frame bird, three obstacle looks, skyline, sign, clouds, ground, star with glow, three hearts, and the three plates)
- Choice of version: one game with a start menu where the player picks Kiro or Acciaieria before playing
- Star: a star appears in some wall gaps and gives bonus points; the number of points is easy to change in one place
- Hearts and lives: the Acciaieria version has three lives shown with the hearts; a collision costs one life, the round goes on after a short pause, and the round ends when the third life is lost; the Kiro ghost version keeps its one-collision rule
- Left out: nothing beyond the items above: no new sounds, no new levels, no change to the rules of the minimum game

- Looks correct
- Request changes

[Answer]: Looks correct

## Q5. [Product owner] What does this version leave out?

Context: the plan is a quick proof of concept (`poc`), so this asks only what the Acciaieria version should not do. The Kiro ghost version is kept as it is.

A. Nothing beyond the items chosen above: no new sounds, no new levels, and no change to the rules of the minimum game
B. No change to the rules of the minimum game, but the Acciaieria version may use different sounds
C. Not yet defined
X. Other (please specify)

[Answer]: A. Nothing beyond the items chosen above: no new sounds, no new levels, and no change to the rules of the minimum game
