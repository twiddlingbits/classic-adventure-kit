# Direct actions and time

This completes the [direct action plan](action-plan.md) for the first thirteen [ports](ports.md) and The Orchard. The Midnight Aviary is a new one-room teaching example. Neither Colossal Cave edition nor the Take a Lantern host is part of this change.

For subsequent shell, parser and documentation checks see [playtest logging results](playtest-plan.md#verification).

## What changed for authors

- The [parser](commands.md#how-the-parser-turns-words-into-ids) supplies IDs in `noun` and `target`. It resolves articles, adjectives, aliases, pronouns and answers to questions. A host can also supply the IDs directly. A preposition is optional. Literal answers retain their spelling.
- In [TypeScript](typescript.md) a single function checks a verb, makes any changes and returns a result. Global checks, extra check callbacks, automatic verb registration, pre-action hooks and separate timing flags are gone. Choose standard verbs explicitly. Use `g.exit(id, room)` to identify a route even if the map is reordered.
- [JSON](json-rules.md) keeps standard actions by default. A blocker or action row can specify its cost. Both formats share the [lifecycle](architecture.md#from-one-line-to-one-action). A refusal normally costs zero. An accepted action normally costs one. An override on an individual result takes priority over the verb. The line runner only attempts the next action after `ok`.
- The [walkthrough format](testing.md#write-a-walkthrough-step) distinguishes an individual action from a sequence with a single undo boundary. The controller owns the line. A handler sees only its own action.

## Changes seen in play

The Night Ferry accepts a named snack within reach, whether carried or on the landing. An ambiguous offer asks which snack, including when one is held and the other is on the ground. After a refused attempt in A Whale in Blue, IT continues to refer to the previous successful noun. The Mouse Matinee prints a timed refusal before the curtain moves. The Hollow That Answers prints the oil warning before the updated room description. The Orchard accepts GRILLE as a name for the gate.

Independent reviewers checked the plan, action handling, game comparisons, sample readability and [design philosophy](architecture.md#design-philosophy). Findings led to checks for unreachable objects, command shapes, disabled verbs, clarification after restore, nested endings and movement hooks. JSON now refreshes conditional descriptions even after a free refusal changes state. Arrival tests for `to` and `darkDestination` keep the room just entered, including when two consecutive exits have the same ID.

The example review led to neutral room text that stays true after an owl escapes, clearer refusals and a shared gate handler with local names for the gate and key. The philosophy review favored retaining direct handlers and small declarative rules. A game with extensive custom phrase matching is more concise in TypeScript. The Dragon port still enumerates 72 strike phrases in each of two contexts in JSON.

## Offline verification

Run these commands with Node.js 24 from a checkout after `npm ci`.

| Command | Result |
| --- | --- |
| `npm test` | Type checks and 207 tests passed, including both shells, save and restore, interruptions, invalid inputs and all walkthroughs. |
| `npm run compare` | All 43 [original cases](../tests/comparison/stories/README.md) passed in each of four runs covering both formats with structured actions and typed commands. Each run checked 344 entries, including 32 wins, 4 losses and 9 undos. |
| `npm run test:walkthrough-coverage` | The thirteen TypeScript game files reached 100% lines, 97.50% branches and 87.84% functions. |
| `npm run test:coverage` | Across the measured games, engine and CLI, 99.40% lines, 94.76% branches and 96.51% functions. |
| `npm run test:messages -- --missing` | Both editions displayed 431 of 432 tracked messages across paired games. |
| `npm run test:browser` | Both Orchard editions ran offline in Chrome with clarification, save, restore, win and undo. |
| `npm run test:package` | Installed the archive offline, exercised both formats and command aliases, type-checked the TypeScript guide examples and ran the game, host, snippet and walkthrough examples. |

There are 88 walkthrough files with 844 input steps. The 86 paired walkthroughs run twice and the two Aviary walkthroughs run once, for 174 runs and 1,673 executed steps. The message report compares distinct authored strings per game with visible replies and panels. The Mouse Matinee’s “The velvet clears your toes.” describes the stage while the player is in the loft. The curtain finishes rising before the player returns. The original timing is preserved.

Supplemental local comparisons ran 19,523 paired probes across 191 states and 41 targeted checks with no differences in the tested fields. Seven of 2,961 comparisons with the old interpreter differed, all in The Night Ferry’s payment rule described above. The checked-in comparison suite is the reproducible baseline. No live AI evaluation or human entertainment rating was part of these scripted checks.

## Follow-up on host-owned parsing

The [parser requirement](../REQUIREMENTS.md#the-host-owns-parsing) supersedes game-supplied parsing. This is a breaking authoring change. Remove TypeScript `g.phrase` calls and JSON `phrases` and `phraseEndings` before loading an older adventure. Use verb and object aliases for synonyms, exit aliases for destinations, and ordinary action handlers or rules for consequences. A host can translate a longer request into a sequence. Keep a winning route playable with offline commands.

Disabling the old translations broke 14 walkthroughs in each format across five games. The migration also covered four games with expressions outside the failing walkthroughs. All 41 historical cases still pass as both actions and typed commands in each format, without changing the original references.

- [Parser boundary checks](../tests/parser-boundary.test.ts) exercise direct execution with parser methods disabled, local pronouns, AI proposals, restore and invalid game definitions. The legacy source marker in saved clarification questions remains readable.
- [Hollow](hollow-playtests.md#timing-a-crossing-by-sound) now uses the same two ordinary actions for ordinary terminal input and host-planned movement. A single offline direction with unrecognized extra words leaves the player in place.
- [The Orchard](../examples/orchard/tests/gate-and-hives.json) describes the ripples left by the scrap and handles the shed through its local exit. In The Night Ferry, PAY asks for a snack, and PAY SNACK lets the player choose one.
