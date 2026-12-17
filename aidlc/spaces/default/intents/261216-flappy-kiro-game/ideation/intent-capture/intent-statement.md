# Intent Statement: Flappy Kiro

## Problem Statement

- The person wants to build a Flappy Bird clone called Flappy Kiro. [desc]
- It is an arcade-style game where the player controls a ghost called Ghosty, who moves persistently to the right. [desc]
- The player navigates Ghosty through a series of walls that have equally sized gaps placed at random heights. [desc]
- Ghosty descends automatically and only ascends when the player taps the spacebar. [desc]
- Each successful pass through a pair of walls awards one point. [desc]
- Colliding with a wall or the ground ends the gameplay. [desc]

## Target Customer

- The game is for everybody, adults and kids. [Q1]

## Success Metrics

- The core loop works: Ghosty falls, flaps on a spacebar tap, passes through wall gaps for points, and the game ends on a collision with a wall or the ground. This is the minimum requirement. [Q2]
- After the minimum is reached, a final phase adds extra things to the game. The person decides what the extras are once the minimum is working. [Q2]

## Initial Scope Signal

- Workflow-selected scope: `poc` (workflow-selected). [scope]
- Product boundary: nothing is excluded from the first version. [Q5]
- Platform: players use the game in a web browser. [Q3]
- Assets: the three files already in the `assets/` folder (`ghosty.png`, `jump.wav`, `game_over.wav`) are used, and more files may be needed for the extras. [Q4]

## Assumptions & Open Questions

None.
