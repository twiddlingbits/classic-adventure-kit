# The first thirteen ports

Run a game in the source checkout with `npm run play -- games/paper-moon/game.ts --ansi`. Use `npm run walk -- games/paper-moon --both` to check its adjacent walkthroughs. The [teaching example](../examples/orchard/game.ts) is separate from the ports.

## Where the games came from

The ten active examples come from [AI Adventure at 7eaa52e](https://github.com/twiddlingbits/ai-adventure-kit/tree/7eaa52e/examples/classic). The other three come from the [starter template](https://github.com/twiddlingbits/ai-adventure-kit/tree/7eaa52e/authoring/classic/templates), the [revised independent acceptance adventure](https://github.com/twiddlingbits/ai-adventure-kit/tree/7eaa52e/docs/build-plans/03e22-classic-acceptance/independent/revised) and [the catalog at 9de3bce](https://github.com/twiddlingbits/take-a-lantern-catalog/tree/9de3bce/classic/the-hollow-that-answers). All use the [MIT license](../LICENSE), copyright 2026 twiddlingbits.

Each `setting.ts` preserves the original starting map, objects and public wording. The neighboring `game.ts` implements the rules in TypeScript. Each `adventure.json` supplies a standalone second version. The session owns changes during play. Neither the original interpreter nor the test references are imported into the games. The package ships The Orchard in both formats and [The Midnight Aviary](../examples/aviary/game.ts) in TypeScript. The ports stay in the source checkout. The ports and parts of the guides draw on the original Classic examples and authoring material under the same license.

| Game | Source | Walkthroughs | What to check |
| --- | --- | ---: | --- |
| One Night at the Cat Cinema ([TS](../games/cat-cinema/game.ts), [JSON](../games/cat-cinema/adventure.json)) | Example | 5 | Codes with leading zeroes, the poster and undo. |
| The Kite Line ([TS](../games/kite-line/game.ts), [JSON](../games/kite-line/adventure.json)) | Template | 4 | Blocked access and return trips. |
| A Whale in Blue ([TS](../games/last-proof/game.ts), [JSON](../games/last-proof/adventure.json)) | Example | 3 | Press preparation and printing. |
| The Mouse Matinee ([TS](../games/mouse-matinee/game.ts), [JSON](../games/mouse-matinee/adventure.json)) | Example | 4 | Ordered musical signals and an alternate route. |
| The Night Ferry ([TS](../games/night-ferry/game.ts), [JSON](../games/night-ferry/adventure.json)) | Example | 9 | Payment from the landing or inventory, pronouns and repeat payment. |
| The Dragon's Small Lair ([TS](../games/one-heartbeat/game.ts), [JSON](../games/one-heartbeat/adventure.json)) | Classic example | 6 | Two ledge actions, a separate midair strike, defeat and undo. |
| Paper Moon ([TS](../games/paper-moon/game.ts), [JSON](../games/paper-moon/adventure.json)) | Example | 13 | Physical and projected moons, drying time, switching solutions and the encore. |
| Salt on the Horn ([TS](../games/salt-on-the-horn/game.ts), [JSON](../games/salt-on-the-horn/adventure.json)) | Archived revision 2 | 7 | An open hatch, recovery and the emergency route. |
| Telling the Bees ([TS](../games/telling-the-bees/game.ts), [JSON](../games/telling-the-bees/adventure.json)) | Example | 9 | Hive choice, carried contents and alternative precautions. |
| The Customs Shed ([TS](../games/the-customs-shed/game.ts), [JSON](../games/the-customs-shed/adventure.json)) | Example | 3 | Closing a container and interrupting a compound order. |
| The Hollow That Answers ([TS](../games/the-hollow-that-answers/game.ts), [JSON](../games/the-hollow-that-answers/adventure.json)) | Catalog | 25 | Darkness, oil, revisiting passages, defeat, optional treasures and [blind playtest regressions](hollow-playtests.md). |
| The Last Tram ([TS](../games/the-last-tram/game.ts), [JSON](../games/the-last-tram/adventure.json)) | Example | 3 | Payment, two bell pulls, the bench and boarding. |
| The Toll Bridge ([TS](../games/toll-bridge/game.ts), [JSON](../games/toll-bridge/adventure.json)) | Example | 3 | Feeding the dog, lifting the boulder and interrupting a compound command. |

## What the comparison measures

The [independent references](../tests/comparison/stories/README.md) cover 43 original cases. The first 41 walkthroughs combine duplicate player and mechanics variants of two Mouse Matinee cases. The reference comparison continues to run all four originals. The earlier Salt draft is separate revision evidence. Its reed solution worked with the hatch open. The revision requires closing it and trying again. This port uses the revision.

The older engine used a Game Master to select actions and narrate. These games use the local parser, standard replies and authored messages. A counted order can become several actions on one line. The kit measures turns per action, so compare elapsed story resources such as lamp oil and actions left on the ledge. Compare observable facts, required clues, forbidden text and endings. Exact free-form narration, every possible synonym and identical save files are outside that comparison.

The two Colossal Cave adventures form the next stage after the owner's personal playtest. The earlier interpreter is preserved in AI Adventure’s Git history. See the [action results](action-results.md) for current evidence and intentional changes.
