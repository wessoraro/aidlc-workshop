# Code Generation Plan: Flappy Kiro

## Summary

- Builds: the Flappy Kiro browser game with Ghosty, walls, score, game over and restart, plus rising wall speed
- Touches: new files at the project root: `index.html`, `package.json`, `src/game.js`, `src/main.js`, `test/game.test.js`; the three files in `assets/` are only read
- Tests: 18 unit tests, one or more per requirement, run with the built-in Node test runner

## Approach

- Plain HTML, CSS and JavaScript on a canvas, with no build step and no libraries, so the game opens by double-clicking `index.html` in a web browser (NFR1).
- `src/game.js` holds the game rules and has no browser code, so the tests run in Node. `src/main.js` holds the drawing, keyboard input and sound. Both are plain scripts that also work with `require` in Node, so no server is needed.
- Ghosty stays at a fixed place on screen and the walls scroll to the left, which looks to the player like Ghosty moving to the right (FR1.1).
- Test ordering is test-after, from the Testing Contract: implement each layer, then write and run its tests. Data model, data access and API layers do not exist in this game and are left out.

## Assumptions

- Gap size, starting wall speed, speed rise per point, speed cap, flap strength and gravity are tuning values. They are named constants at the top of `src/game.js`, set to playable defaults for the person to adjust after testing. This settles the open questions in `requirements.md` for the first build, and the numbers are not a requirement. (FR6.1, FR6.2)
- A new gap's height is random but limited to a set distance from the previous gap's height, so two consecutive gaps can always be passed with the flap strength. Reason: the review noted that unlimited random heights can make a pair of gaps unreachable. This only limits the random range; the height is still random and never uses the score. (FR2.3, FR6.2)
- `jump.wav` plays when Ghosty flaps and `game_over.wav` plays when a round ends, as assumed in `requirements.md`. The ceiling of the screen does not end a round: Ghosty stops at the top edge. (FR7.1)
- A spacebar press that starts a round also flaps Ghosty, and a held key does not repeat the flap. A press on the game over screen is accepted after a short delay of 500 milliseconds, so the score is seen before a new round starts. (FR5.1, FR5.2)

No data-model elements are added.

## Steps

- [x] Step 1: Project structure and configuration skeleton. Create `package.json` (name `flappy-kiro`, script `test` running `node --test test/game.test.js`), `index.html` with a canvas element and the two script tags, and the `src/` and `test/` folders. (NFR1)
- [x] Step 2: Bootstrap the test runner. Use the Node built-in test runner (`node --test`), with no dependency to install. The exact command is recorded in `unit-test-instructions.md`. (all requirements)
- [x] Step 3: Business logic, implement. Write `src/game.js`: state (`ready`, `playing`, `over`), gravity and flap, scrolling walls, gap generation with an injectable random function, equal gap size, random gap height within the reachable range, scoring, collisions with wall and ground, speed rise with a cap, restart. (FR1.1, FR1.2, FR1.3, FR2.1, FR2.2, FR2.3, FR3.1, FR4.1, FR4.2, FR5.1, FR5.2, FR6.1, FR6.2)
- [x] Step 4: Business logic, write and run its tests in `test/game.test.js`. Tests: ghost moves forward past walls (FR1.1), falls with no key (FR1.2), rises on flap (FR1.3), walls come in pairs with a gap (FR2.1), all gaps equal (FR2.2), gap heights vary (FR2.3), score +1 on passing (FR3.1), wall collision ends round (FR4.1), ground collision ends round (FR4.2), nothing moves before the first press (FR5.1), restart resets score (FR5.2), speed at score 10 is above speed at score 0 and stays at or below the cap (FR6.1), gap size stays equal as speed rises (FR6.2), gap height does not depend on the score (FR6.2). (FR1 to FR6)
- [x] Step 5: Frontend behavior, implement. Write `src/main.js`: canvas drawing of Ghosty with `assets/ghosty.png`, walls, the current score during play, the "game over" text with the final score, spacebar input, and the `jump.wav` and `game_over.wav` sounds. (FR3.2, FR4.3, FR7.1, NFR1)
- [x] Step 6: Frontend behavior, write and run its tests in `test/game.test.js`, using a fake canvas context. Tests: the score is drawn while playing (FR3.2), the game over screen draws "game over" and the final score (FR4.3), the code uses the three asset files (FR7.1), `index.html` loads the scripts and has a canvas (NFR1). (FR3.2, FR4.3, FR7.1, NFR1)
- [x] Step 7: Environment and build configuration. None beyond Step 1; there is no build step. (NFR1)
- [x] Step 8: Documentation and traceability. Write `code-summary.md` with how to open and play the game and the tuning constants, and `traceability.json`. (all requirements)

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "poc",
  "test_strategy": "minimal",
  "project_type": "greenfield",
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
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
  "input_sha256": "sha256:97bdefa0b0dfb6681c9f98e73e805644f4626c8f85c567117b7e777775aad8b5",
  "contract_sha256": "sha256:5b658c44eb383d5747fa81753fb83939c48af9b94d9994160fbfa50ef3dd5240"
}
```
