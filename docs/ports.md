# The first thirteen ports

Run a game in the source checkout with `npm run play -- games/paper-moon/game.ts --ansi`. Use `npm run walk -- games/paper-moon/game.ts` to check its adjacent walkthroughs. The [teaching example](../examples/orchard/game.ts) is separate from the ports.

## Where the games came from

The ten active examples come from [AI Adventure at 7eaa52e](https://github.com/twiddlingbits/ai-adventure/tree/7eaa52e/examples/classic). The other three come from the [starter template](https://github.com/twiddlingbits/ai-adventure/tree/7eaa52e/authoring/classic/templates), the [revised independent acceptance adventure](https://github.com/twiddlingbits/ai-adventure/tree/7eaa52e/docs/build-plans/03e22-classic-acceptance/independent/revised) and [the catalog at 9de3bce](https://github.com/twiddlingbits/ai-adventure-catalog/tree/9de3bce/classic/the-hollow-that-answers). All use the [MIT license](../LICENSE), copyright 2026 twiddlingbits.

Each `setting.ts` preserves the original starting map, objects and public wording. The neighboring `game.ts` implements the rules in TypeScript. The session owns changes during play. Neither the original interpreter nor the test references are imported into the games. Only The Orchard ships in the npm example folder.

| Game | Source | Walkthroughs | What to check |
| --- | --- | ---: | --- |
| [One Night at the Cat Cinema](../games/cat-cinema/game.ts) | Example | 3 | Codes with leading zeroes, the poster and undo. |
| [The Kite Line](../games/kite-line/game.ts) | Template | 3 | Blocked access and return trips. |
| [A Whale in Blue](../games/last-proof/game.ts) | Example | 1 | Press preparation and printing. |
| [The Mouse Matinee](../games/mouse-matinee/game.ts) | Example | 2 | Ordered musical signals and an alternate route. |
| [The Night Ferry](../games/night-ferry/game.ts) | Example | 6 | Two suitable items, a numbered choice and repeat payment. |
| [The Dragon's Small Lair](../games/one-heartbeat/game.ts) | Classic example | 2 | Two ledge actions, a separate midair strike, defeat and undo. |
| [Paper Moon](../games/paper-moon/game.ts) | Example | 8 | Physical and projected moons, drying time, switching solutions and the encore. |
| [Salt on the Horn](../games/salt-on-the-horn/game.ts) | Archived revision 2 | 4 | An open hatch, recovery and the emergency route. |
| [Telling the Bees](../games/telling-the-bees/game.ts) | Example | 3 | Hive choice, carried contents and alternative precautions. |
| [The Customs Shed](../games/the-customs-shed/game.ts) | Example | 2 | Closing a container and interrupting a compound order. |
| [The Hollow That Answers](../games/the-hollow-that-answers/game.ts) | Catalog | 4 | Darkness, oil, revisiting passages, defeat and optional treasures. |
| [The Last Tram](../games/the-last-tram/game.ts) | Example | 1 | Payment, two bell pulls, the bench and boarding. |

## What the comparison measures

The [independent references](../tests/comparison/stories/README.md) cover 43 original cases. The 41 new walkthroughs combine duplicate player and mechanics variants of two Mouse Matinee cases. The reference comparison continues to run all four originals. The earlier Salt draft is separate revision evidence. Its reed solution worked with the hatch open. The revision requires closing it and trying again. This port uses the revision.

The older engine used a Game Master to select actions and narrate. These games use the local parser, standard replies and authored messages. A counted order can become several actions on one line. The kit measures turns per action, so compare elapsed story resources such as lamp oil and actions left on the ledge. Compare observable facts, required clues, forbidden text and endings. Exact free-form narration, every possible synonym and identical save files are outside that comparison.

The two Colossal Cave adventures form the next stage after the owner's personal playtest. The JSON engine itself remains in AI Adventure.
