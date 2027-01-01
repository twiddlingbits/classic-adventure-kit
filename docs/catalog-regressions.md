# Testing published Classic games with the kit

## Current catalog

Set `AI_ADVENTURE_CATALOG` to a reviewed `lantern-games` checkout and run `npm run test:catalog`. The runner follows each relative listing path in `package.json` under `uai.listings`. The listing’s `engine` selects Classic and its `id` identifies the game. Selectors and folder names can differ from that ID. It tests each listed `adventure.cak.json` and, when present in reviewed source, its paired `game.cak.ts` against the same walkthroughs. The public data package omits executable game source.

See the [shared walkthrough audit](../tests/uai/README.md#audit-every-classic-adventure) for player input coverage. The current message report finds 553 of 555 texts in each format. The Night Ferry checks a mistaken recipient and a missing ferryman. Two texts remain outside the player's view.

- In The Orchard, the repaired hive gets its new description in the action that ends the game. There is no later turn to examine it.
- In The Mouse Matinee, the curtain reaches its intermediate height while the player is in the loft. Returning to the stage raises it the rest of the way.

Keep both strings in the count. Inspecting internal state would not show that a player saw them.

## Original migration plan

1. Move both editions of *The Hollow That Answers* and the shared walkthroughs to [its catalog folder](https://github.com/twiddlingbits/universal-adventure-catalog/tree/8d5ed0943e22d7510cdbd4fb336ca3a648b018b2/the-hollow-that-answers-classic). Keep independent historical expectations in the kit. Keep *The Orchard* as the only npm teaching game.
2. Keep the kit testable on its own. For full regressions, read the reviewed Classic list in the catalog. Stage just the game sources, local TypeScript helpers and walkthroughs under the kit. This lets TypeScript imports resolve to the kit under test without installing anything into the catalog.
3. Require the complete suite for [releases](releasing.md). Run the pinned catalog in a separate job. Build the archive from a fresh kit checkout after that job succeeds.

## Local verification

The three source files and 27 walkthroughs in catalog commit `8d5ed09` have identical Git blob IDs to the files in kit commit `ab83d7b`. Engine code, game behavior, save versions and [historical references](../tests/comparison/stories/README.md) are unchanged.

| Check | Result |
| --- | --- |
| Standalone kit with an unavailable catalog path | 222 tests passed. All 37 historical cases across 11 local games passed in each of four modes. |
| Catalog walkthroughs | 27 files and 517 steps passed in each Hollow edition. |
| Combined game regressions | 236 tests passed, including the Hollow title, movement wording, travel in darkness, fuel, replica transfers and a plain shell win. The 41 historical cases covered 335 entries each time, as actions and commands in both formats. |
| Browser and package | Local Chrome ran both Orchard editions through save, restore, victory and undo. The packed kit installed offline and passed the shell, guide, example and README link checks. |
| Coverage | The Hollow walkthroughs reached 99.25% of TypeScript game lines and 96.13% of branches. Both editions displayed all 130 tracked Hollow messages. Across paired games, each format displayed 527 of 530 tracked messages. The three omissions were in The Orchard, The Mouse Matinee and The Night Ferry. |

The catalog runner tests include TypeScript-only and JSON-only games, a local helper, an unusable installed dependency, an unlisted folder, invalid paths, missing walkthroughs and a failing walkthrough. Independent review identified a risk of losing a port and its historical reference together. The comparison now checks minimum game and case counts as well as matching names.

These are offline scripted checks. No player study or live AI interpretation was involved.
