# Code Generation Plan: Acciaieria Theme for Flappy Kiro

## Summary

- Builds: a start menu and an in-game menu, the Acciaieria version (pictures, three lives, stars, pixel-outline collisions, fallback to the Kiro look), beside the unchanged Kiro version
- Touches: `src/game.js`, `src/main.js`, `index.html`, `package.json` (changed); new `src/theme.js`, `src/menu.js`, `src/bird-masks.js`, `tools/make-bird-masks.js`, `test/acciaieria.test.js`; the 23 pictures in `assets/acciaieria/` are only read
- Tests: about 32 new unit tests, one or more for each requirement in `requirements.md`, plus the 18 existing tests kept green

## Approach

- Keep the split the code already has: `src/game.js` holds the rules and has no browser code, so every rule is tested in Node. Drawing, input and sound stay in the browser files. All files stay plain scripts that also load with `require` in Node, so `index.html` still opens from disk with no server (NFR1).
- The Kiro version is the same game with the new options off. `createGame()` with no options behaves exactly as today, which keeps the 18 existing tests valid (FR1.3, FR7.3, FR7.4, NFR2). The Acciaieria version turns on three lives, stars and the outline collision through options.
- The pixel-by-pixel outline (FR7.1) is prepared ahead of time: `tools/make-bird-masks.js` reads the four bird pictures with Node's built-in `zlib`, scales each to its drawn size, and writes the visible pixels of each frame to `src/bird-masks.js`. The game uses the mask of the frame being shown, scaled with the drawn bird. No picture pixels are read in the browser.
- Test ordering is test-after, from the Testing Contract: implement each layer, then write and run that layer's tests. The data, data access and API layers do not exist in this game and are left out.

## Assumptions

- The Acciaieria bird is drawn 50 px wide by about 44 px high, scaled from the pictures with the aspect ratio kept (the pictures are 200 to 230 px wide and 200 px high). The Kiro ghost stays 34 px. The mask is made at the drawn size. These are tuning values in `CONFIG`.
- A pipe picture is drawn 64 px wide, the width of a wall, with its cap at the edge of the gap. When the picture is shorter than the wall, the rest of the wall is filled by repeating the picture's outer row. A crane picture is drawn 128 px wide, centered on the wall column. Walls still collide as the 64 px column, whichever look shows. Cranes and hot pipes use the same rule as steel pipes.
- The skyline `background_factory.png` (695 x 245) is drawn at the bottom of the sky above the ground and tiled sideways as it scrolls; the sign, clouds and ground scroll at their own slower speeds. The ground picture's logo panel is handled by drawing only a repeatable middle part of the picture; the part is chosen after the picture is viewed.
- The Acciaieria score panel `ui_score.png` is drawn at the top of the screen with the live score over it, and the game over plate `ui_game_over.png` at the middle of the screen. Hearts are drawn at the top left, one for each life left.
- The sound setting is kept for the page's lifetime, across rounds and Back to the menu, and starts on. The start menu has no Sound entry and no hearts.
- In the in-game menu, entries are chosen with the mouse, and the Escape key opens and closes the menu during a round. These are not in the requirements and are chosen to match the mouse-driven start menu (A-Q8).
- Lives: while the one-second pause after a lost life runs, Ghosty and the walls do not move, Ghosty cannot be hit and cannot pick up a star. The game over sound plays once, when the third life is lost. Cleared walls do not score.
- The star is drawn 40 px wide at the middle of the gap, and the glow picture is shown for 300 ms where the star was picked up. Both are `CONFIG` values.
- The existing FR7.1 test of the Kiro game still names the three Kiro asset files; those files stay as they are, so it stays valid.

No data-model elements are added.

## Steps

- [x] Step 1: Project structure and configuration. Change `package.json` so the `test` script runs `node --test test/game.test.js test/acciaieria.test.js`. Change `index.html` to load `src/game.js`, `src/bird-masks.js`, `src/theme.js`, `src/menu.js`, then `src/main.js`, and to show the page background as before. Create the `tools/` folder. (NFR1)
- [x] Step 2: Bootstrap the test runner. The Node built-in runner already runs the 18 existing tests. Add `test/acciaieria.test.js` with a first runnable test and record the exact command `node --test test/game.test.js test/acciaieria.test.js` in `unit-test-instructions.md`. (NFR2)
- [x] Step 3: Bird outline data, implement. Write `tools/make-bird-masks.js` (decodes the four bird PNGs with `zlib`, scales to the drawn size, keeps pixels with a visible alpha) and run it once to write `src/bird-masks.js`. (FR7.1)
- [x] Step 4: Bird outline data, write and run its tests: the masks exist for all four frames, each has visible pixels, and the mask follows the drawn scale. (FR7.1)
- [x] Step 5: Business logic, implement in `src/game.js`: options for lives, stars and outline collision; a life-loss pause; clearing the walls near Ghosty; star spawning at about 1 in 8 and pickup worth 10 points set in `CONFIG`; random wall look (steel, hot, crane) with equal chance; the outline hit test against walls and the ground; defaults that leave the Kiro rules unchanged. (FR3.2, FR4.1, FR4.2, FR4.3, FR5.1, FR5.2, FR7.1, FR7.2, FR7.3)
- [x] Step 6: Business logic, write and run its tests in `test/acciaieria.test.js` with a fixed random function: look chosen at about equal chance across 300 pairs, gap sizes equal across looks, life lost and play continues after about one second, round ends on the third life, walls cleared and score and speed kept, star chance between 60 and 140 in 800 pairs, star adds 10 and disappears, outline collision only on visible pixels, transparent corner does not collide, decorations never collide, Acciaieria and Kiro give equal gaps, walls and scores until the first collision. (FR3.2, FR4.2, FR4.3, FR5.1, FR5.2, FR7.1, FR7.2, FR7.3)
- [x] Step 7: Frontend behavior, implement. Write `src/theme.js` (picture and sound list, loading each file once, fallback to the Kiro look for an item that fails, Acciaieria drawing of the bird frames at 8 to 12 frames a second, wall looks, skyline, sign, clouds, ground, hearts, star and glow, score panel, game over plate, in the layer order) and `src/menu.js` (start menu with the banner and two clickable choices, in-game menu with Resume, Restart, Back to the menu and Sound on or off, which entries are shown on the game over screen, hit areas for the mouse). Change `src/main.js` to wire the menus, the Escape key, the sound setting, and the two versions. (FR1.1, FR1.2, FR1.3, FR2.1, FR2.2, FR2.3, FR2.4, FR3.1, FR3.3, FR3.4, FR3.5, FR3.6, FR4.1, FR5.3, FR6.1, FR7.4, NFR1, NFR3)
- [x] Step 8: Frontend behavior, write and run its tests in `test/acciaieria.test.js`, with a fake canvas and a fake picture loader: the start menu shows both choices and the banner, a click on Acciaieria readies that version, Kiro plays as before, Escape opens the menu and pauses, the game over menu has no Resume, Resume keeps the score, Restart resets, Back to the menu shows the start menu with no leftover state, the sound setting silences both sounds, bird frame order and rate, parallax and ground scroll, score drawn on the panel, layer order, hearts shown, glow drawn after pickup, a failed picture falls back to the Kiro look, each file requested once. (FR1.1 to FR3.6, FR4.1, FR5.3, FR6.1, FR7.4, NFR1, NFR3)
- [x] Step 9: Check the pictures. View each of the 23 pictures for clipping, blank edges and transparency, and note in `code-summary.md` what was found and how it is handled. (Open questions in `requirements.md`)
- [x] Step 10: Environment and build configuration. None beyond Step 1; there is still no build step. (NFR1)
- [ ] Step 11: Documentation and traceability. Write `code-summary.md` with how to play both versions, the tuning values and the mask tool, and `traceability.json`. (all requirements)

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "poc",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:b5e4d65f5800aa1399d2f9bd6bc2f805885840bf8f9faf9397d3fe5807088af1",
  "contract_sha256": "sha256:db464c3ba9d9d91b12bad902bab117a688bd6f9f9ca4d69ca7e8e7dba450b71d"
}
```
