# Requirements Analysis Questions

## Q1. [Product owner] What happens after a life is lost in the Acciaieria version?

Context: you chose three lives, where a collision costs one life and the round goes on after a short pause, and the round ends when the third life is lost. The first check of this intent found the rules for the pause, the restart position and the score are not defined. The Kiro ghost version keeps its one-collision rule.

A. After about one second, Ghosty returns to the starting height and the walls closest to him are cleared so he does not hit one again at once; the score and the wall speed are kept
B. After about one second, Ghosty returns to the starting height and the walls closest to him are cleared; the score is kept and the wall speed goes back to the start speed
C. After about one second, Ghosty returns to the starting height with the walls where they were; the score and the wall speed are kept
D. Not yet defined
X. Other (please specify)

[Answer]: X. Other: after a life is lost, player lose 1 life and the game continue.

## Q2. [Product owner] Where does the star appear, in which version, and how many points does it give?

Context: you chose a star that gives bonus points, with the number easy to change in one place. The earlier question said "this version", which is the Acciaieria version. The minimum game gives one point for each pair of walls passed.

A. Acciaieria version only; a star sits in the gap of every fifth pair of walls, and picking it up gives 5 bonus points
B. Acciaieria version only; a star sits in the gap of every third pair of walls, and picking it up gives 3 bonus points
C. Both versions get the star, with the same rules as A
D. Not yet defined
X. Other (please specify)

[Answer]: X. Other: the star bonus appear random sometimes and it's not fixed every n walls.

## Q3. [Product owner] How does the player pick the version in the start menu, and get back to the menu?

Context: you chose one game with a start menu where the player picks Kiro or Acciaieria. The menu shows the Acciaieria banner picture and the three hearts as decoration.

A. The Left and Right arrow keys move between "Kiro" and "Acciaieria", Space starts the chosen version, and the Escape key on the game over screen goes back to the menu
B. The keys 1 (Kiro) and 2 (Acciaieria) start the chosen version at once, and the Escape key on the game over screen goes back to the menu
C. The player clicks the choice with the mouse, and the Escape key on the game over screen goes back to the menu
D. Not yet defined
X. Other (please specify)

[Answer]: X. Other: ADD menu option to restart, go to menu ecc

## Q4. [Product owner] Which obstacle look appears in the Acciaieria version?

Context: there are three looks for the wall pairs: steel pipes, hot glowing pipes and cranes. All keep the same gap size and the same collision area, so the game plays the same whichever look shows.

A. Each pair of walls picks one of the three looks at random, with the same chance for each
B. Steel pipes are the most common look, and hot pipes and cranes each show on about one pair in five
C. Not yet defined
X. Other (please specify)

[Answer]: A. Each pair of walls picks one of the three looks at random, with the same chance for each

## Q5. [Product owner] After a life is lost, where does Ghosty continue from?

Context: your answer to the lives question was that the player loses one life and the game continues. Walls are close to Ghosty at the moment of a collision, so he would hit the same wall again at once if nothing changes.

A. After about one second, Ghosty returns to the starting height and the walls closest to him are cleared; the score and the wall speed are kept
B. Ghosty returns to the starting height at once, with no pause and the walls where they were
C. Ghosty stays where he is, with a short moment in which he cannot be hit, and the walls keep moving
D. Not yet defined
X. Other (please specify)

[Answer]: A. After about one second, Ghosty returns to the starting height and the walls closest to him are cleared; the score and the wall speed are kept

## Q6. [Product owner] How often does the star appear, and how many points does it give?

Context: your answer was that the star appears at random, sometimes, and not every set number of walls. A star is picked up by flying through it, and the points are set in one place so they can be changed later.

A. Each new pair of walls has about a 1 in 5 chance of carrying a star in its gap; a star gives 5 bonus points
B. Each new pair of walls has about a 1 in 4 chance of carrying a star in its gap; a star gives 3 bonus points
C. Each new pair of walls has about a 1 in 8 chance of carrying a star in its gap; a star gives 10 bonus points
D. Not yet defined
X. Other (please specify)

[Answer]: C. Each new pair of walls has about a 1 in 8 chance of carrying a star in its gap; a star gives 10 bonus points

## Q7. [Product owner] What does the in-game menu contain, and how is it opened?

Context: your answer to the start-menu question was to add a menu with options to restart, go to the menu and so on. This asks which options and how the player opens it while playing.

A. The Escape key opens a menu in the middle of a round, which pauses the game, with: Resume, Restart, Back to the menu; the same menu is also shown on the game over screen without Resume
B. The Escape key opens a menu in the middle of a round, which pauses the game, with: Resume, Restart, Back to the menu, Sound on or off; the same menu is also shown on the game over screen without Resume
C. The menu is shown only on the game over screen, with: Restart, Back to the menu
D. Not yet defined
X. Other (please specify)

[Answer]: B. The Escape key opens a menu in the middle of a round, which pauses the game, with: Resume, Restart, Back to the menu, Sound on or off; the same menu is also shown on the game over screen without Resume

## Q8. [Product owner] How does the player pick Kiro or Acciaieria in the start menu?

Context: your answer to the earlier menu question added in-game menu options but did not say how the version is picked on the start menu. The start menu is the screen shown when the game loads and after "Back to the menu".

A. The Left and Right arrow keys move between "Kiro" and "Acciaieria", and Space starts the chosen version
B. The keys 1 (Kiro) and 2 (Acciaieria) start the chosen version at once
C. The player clicks the choice with the mouse
D. Not yet defined
X. Other (please specify)

[Answer]: C. The player clicks the choice with the mouse

## Q9. [Product owner] What should happen if a Acciaieria picture or sound file cannot be loaded?

Context: all 23 files are in `assets/acciaieria/` now, but a file could be renamed, deleted or damaged later.

A. That one item is drawn in the Kiro look and the game keeps working
B. The "Acciaieria" choice in the start menu is switched off and only Kiro can be played
C. Not yet defined
X. Other (please specify)

[Answer]: A. That one item is drawn in the Kiro look and the game keeps working

## Q10. [Product owner] Should the collision area stay the same in the Acciaieria version?

Context: the minimum game checks collisions with a 34 px square for Ghosty and a fixed gap size. The Acciaieria bird picture may have other proportions, and your earlier prompt asked that decorative pictures never be used for collisions.

A. Yes, the collision area, gap size, speed and scoring stay exactly the same as in the Kiro version (except for the lives and the star)
B. No, the collision area follows the shape of the Acciaieria bird picture
C. Not yet defined
X. Other (please specify)

[Answer]: B. No, the collision area follows the shape of the Acciaieria bird picture

## Q11. [Product owner] How exactly does the collision area follow the Acciaieria bird picture?

Context: your answer to the collision question was that the area follows the shape of the Acciaieria bird picture. The picture has transparent edges, so there are two ways to do it, and the Kiro ghost version keeps its 34 px square.

A. A box that fits the visible bird, ignoring the transparent edges of the picture
B. The exact visible outline of the bird, pixel by pixel
C. Not yet defined
X. Other (please specify)

[Answer]: B. The exact visible outline of the bird, pixel by pixel

## Consolidated Summary Confirmation

- Start menu: the player clicks "Kiro" or "Acciaieria" with the mouse
- In-game menu: the Escape key opens a menu that pauses the game, with Resume, Restart, Back to the menu and Sound on or off; the game over screen shows the same menu without Resume
- Obstacle looks (Acciaieria): each pair of walls picks steel pipes, hot pipes or cranes at random with the same chance, with the same gap size
- Lives (Acciaieria, three lives): a collision costs one life; after about one second Ghosty returns to the starting height and the walls closest to him are cleared; the score and the wall speed are kept; the round ends when the third life is lost
- Star (Acciaieria only): each new pair of walls has about a 1 in 8 chance of carrying a star in its gap, and a star gives 10 bonus points, set in one place
- Missing files: an item whose picture or sound cannot be loaded is drawn in the Kiro look and the game keeps working
- Collisions: in the Acciaieria version they follow the exact visible outline of the bird picture, pixel by pixel; the Kiro version keeps its 34 px square and its one-collision rule

- Looks correct
- Request changes

[Answer]: Looks correct