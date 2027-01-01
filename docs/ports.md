# What each Classic game tests

Use this index to find the game that exercises a particular rule. Each title links to its walkthroughs. The TypeScript and JSON editions run the same tests wherever both exist.

## Included in the npm package

| Game | What it tests |
| --- | --- |
| [The Orchard](../examples/orchard/tests) | The teaching example checks three-letter commands, ambiguous hives and lids, revealing the key, handing it over and finishing the repair. |

## Additional games in the source repository

These games run in the repository test suite. You can complete every authoring lesson with the npm package alone.

| Game | What it tests |
| --- | --- |
| [The Midnight Aviary](../examples/aviary/tests) | This TypeScript game checks two gates and two keys, a wrong key that costs a turn, a warning that interrupts a command and a four-turn deadline. |
| [One Night at the Cat Cinema](../games/cat-cinema/tests) | A code must keep its leading zeroes. Undo can remove the poster clue from the journal or lock the keypad again. |
| [The Kite Line](../games/kite-line/tests) | A gate blocks travel until opened. The player can return for the kite and wins only by bringing it back. |
| [A Whale in Blue](../games/last-proof/tests) | Printing requires an inked block and an aligned guide. A refused action preserves the previous meaning of IT. |
| [The Mouse Matinee](../games/mouse-matinee/tests) | One musical phrase leaves the curtain down. After the second, a refused action can advance the winch while checking inventory costs no time. |
| [The Night Ferry](../games/night-ferry/tests) | A snack can be offered from the landing or inventory. Ambiguity, pronouns and repeated payment must all behave consistently. |
| [The Dragon’s Small Lair](../games/one-heartbeat/tests) | The ledge and the leap have separate deadlines. An attack depends on timing and aim. Undo allows recovery after defeat. |
| [Paper Moon](../games/paper-moon/tests) | A physical moon and a projected moon both work. Tests cover drying time, changing plans and the optional encore. |
| [Salt on the Horn](../games/salt-on-the-horn/tests) | The hatch hides the reed when closed. Tests cover reopening, interrupted commands, undo, save and restore, and the emergency drive. |
| [Telling the Bees](../games/telling-the-bees/tests) | Different precautions protect the player. The swarm travels in a basket and must reach the right hive. |
| [The Last Tram](../games/the-last-tram/tests) | The token must be reachable from the bench. Paying twice cannot replace the two bell pulls needed to board. |
| [The Toll Bridge](../games/toll-bridge/tests) | Feeding the dog opens a route. The potion increases strength once, and lifting or throwing the boulder requires that strength. |

Run `npm test` from the source checkout to check the kit’s games. To run just one pair of editions, use the game’s folder.

```sh
npm run walk -- games/salt-on-the-horn --both
```

## Published games in the catalog

[The Hollow That Answers](https://github.com/twiddlingbits/universal-adventure-catalog/tree/main/the-hollow-that-answers-classic) tests how oil, darkness and previous visits affect travel. Its shared walkthroughs cover defeat, recovery, optional treasures and [commands from playtests](hollow-playtests.md).

Use a reviewed [catalog checkout](https://github.com/twiddlingbits/universal-adventure-catalog) beside the kit in `../universal-adventure-catalog` or set `AI_ADVENTURE_CATALOG` to its directory. Run `npm run test:catalog` for all listed Classic walkthroughs. Run `npm run test:all` for the combined regressions, including the full historical comparison. Both commands execute the reviewed TypeScript games against this kit. See the [migration plan and results](catalog-regressions.md).

## Where the games came from

Ten of the original thirteen games came from [AI Adventure at 7eaa52e](https://github.com/twiddlingbits/ai-adventure-kit/tree/7eaa52e/examples/classic). The other three came from the [starter template](https://github.com/twiddlingbits/ai-adventure-kit/tree/7eaa52e/authoring/classic/templates), the [revised independent acceptance adventure](https://github.com/twiddlingbits/ai-adventure-kit/tree/7eaa52e/docs/build-plans/03e22-classic-acceptance/independent/revised) and [the catalog at 9de3bce](https://github.com/twiddlingbits/universal-adventure-catalog/tree/9de3bce/classic/the-hollow-that-answers). All use the [MIT license](../LICENSE), copyright 2026 twiddlingbits.

Each port has a TypeScript map in `setting.ts`, TypeScript rules in `game.ts` and a standalone JSON edition in `adventure.json`. The games share no runtime dependency on the original interpreter or the test references.

## What the comparison measures

The [historical comparison](../tests/comparison/stories/README.md) replays 41 original cases across the 12 active ports. It runs each case as structured actions and as player commands in both formats. *Salt on the Horn* uses the revised rules that require closing the hatch for the air drive.

*Salt on the Horn* now covers the container tests from *The Customs Shed*. See the [hatch walkthrough](../games/salt-on-the-horn/tests/reopen-hatch.json), [save and restore test](../tests/comparison/stories/branches.test.mjs) and [test for an item that starts inside a closed container](../tests/containers.test.ts). The [two original cases](../tests/comparison/stories/reference/retired/the-customs-shed.json) are preserved separately.

The older engine used a Game Master to select actions and narrate. These games use the local parser, standard replies and authored messages. A counted order can become several actions on one line. The kit measures turns per action, so compare elapsed story resources such as lamp oil and actions left on the ledge. Compare observable facts, required clues, forbidden text and endings. Exact free-form narration, every possible synonym and identical save files are outside that comparison.

The two Colossal Cave adventures form the next stage after the owner's personal playtest. The earlier interpreter is preserved in AI Adventure’s Git history. See the [action results](action-results.md) for current evidence and intentional changes.
