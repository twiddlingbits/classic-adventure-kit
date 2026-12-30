# TypeScript and JSON rules verification

For current behavior and test counts see [direct actions and time](action-results.md). This earlier milestone implements the [two-format plan](dual-engine-plan.md). The [original TypeScript milestone](verification.md) records the earlier shell and playtest work.

## Changes to the requirements

- The same two hosts now run a TypeScript module or a standalone JSON rules document. Each of the [13 ports](ports.md) and The Orchard have both sources, side by side with shared tests.
- Both formats use one action structure, parser, clock, line runner, display and compact save mechanism. The host identifies a game by format and game ID. Only a normal success permits the next step on the same line.
- An action can offer a public `meaning` and accept a `literal`. Both formats let the optional AI parser recognize a registered magic verb while requiring explicit player input. All puzzle decisions and wording stay in the game.
- JSON uses ordered blockers, action rules, events, conditional descriptions and a limited set of effects. There is no general parameter dictionary, generated narration, arbitrary expressions or compatibility reader for earlier AI Adventure games. The JSON interpreter evaluates its own data directly. TypeScript remains available for more complex logic.
- The test runner supports both editions, room description and objective assertions. The [testing guide](testing.md) covers shared cases, coverage reports and blind playtests. Existing requirements for the future Take a Lantern host remain in [the requirements](../REQUIREMENTS.md).

## Reproducible checks

From a clean checkout, install dependencies with `npm ci`. These local results used Node.js 24. Coverage is diagnostic and can vary by Node version.

| Check | Observed result |
| --- | --- |
| `npm test` | Type checks and 195 tests passed. All 13 ports won through the scrolling shell in both formats. Reconstructed sessions matched continuous play on the tested winning routes. |
| `npm run compare`, also run by `npm test` | 43 original cases passed in each of four combinations of TypeScript or JSON rules and structured actions or player commands. Each run checked 344 entries including 32 wins, four losses and nine undos. |
| `npm run test:walkthrough-coverage` | Shared walkthroughs reached 100% of reported lines, 96.96% of branches and 90.31% of functions in the 13 TypeScript `game.ts` files. Before adding cases the figures were 96.10%, 74.59% and 82.99%. |
| `npm run test:coverage` | The broader suite reported 99.36% lines, 94.11% branches and 96.76% functions for the selected engine, CLI and game files. |
| `npm run test:messages -- --missing` | Each format displayed 429 of 430 distinct JSON-authored strings counted across the 13 games and The Orchard. The first run saw 222 in TypeScript and 223 in JSON. |
| `npm run test:browser` | Local Chrome played both versions of The Orchard through a question, storage, restore, victory and undo. |
| `npm run test:package` | Offline installation from the packed archive, both loaders, CLI aliases, single and shared tests, and the published-format guide examples passed. |

The 79 port walkthroughs and three starter walkthroughs total 793 steps per format. Of these, 752 use structured actions, 13 use typed commands and 28 use controls. Separate tests exercise the parser, including 624 reproducible nonsense lines across both editions of the 13 ports.

## What the checks found

Coverage exposed an untested branch in The Night Ferry. Both versions now explain why `offer snack` fails with empty hands. In Telling the Bees we restored the original wording for the painted hive. Other corrections cover false wins with the wrong object, verb targets, the clock during refusals, cave lighting and the dragon's jump.

One intermediate stage description in The Mouse Matinee never appears to the player. The second drum phrase raises the curtain halfway while the player is in the loft. The next timed move finishes raising it before the player reaches the stage. We preserved the original timing. The report counts visible wording, including matches within longer replies. It cannot establish that every rule ran or every clue appeared at the intended time.

Independent review included the plan, engine, hosts, game parity and message accounting. Additional local probes compared 2,961 attempts against the original engine and 19,797 attempts across the two new formats, with 41 targeted checks. Reruns found no remaining differences in the fields tested. These were supplemental checks. The checked-in [comparison suite](../tests/comparison/stories/README.md) is the reproducible reference.

All results here are scripted, offline checks. No live Game Master, entertainment feedback or independent human playtest was part of this pass. Both Colossal Cave ports and the Take a Lantern host remain outside this milestone. No npm release or website deployment was made.
