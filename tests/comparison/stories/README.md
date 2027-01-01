# Comparing the paired games with their Classic originals

Use Node 24 from the kit root. The normal comparison reads only checked-in references and one version of each game at a time. Each case starts a fresh, seeded session. No scripts in this folder participate in gameplay.

```sh
npm run test:all
npm run compare
node tests/comparison/stories/compare.mjs
node tests/comparison/stories/compare.mjs --json
node tests/comparison/stories/compare.mjs one-heartbeat paper-moon --all
node tests/comparison/stories/compare.mjs night-ferry --commands
node --test tests/comparison/stories/branches.test.mjs
```

Run `npm run test:all` with a reviewed [UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog) checkout at `../universal-adventure-catalog` or set `AI_ADVENTURE_CATALOG` to its directory. This includes the published Hollow editions. Standalone `npm run compare` runs the four combinations of format and input for the ports in this checkout. The direct commands also use only these local games.

By default, the script executes structured actions in the TypeScript game. Use `--json` to select JSON rules. Compound orders go through `executeLine` so both actions share an undo point. The runner uses `session.undo()` for each recovery.

The ferry's `offer snack` leaves the choice of food open. Even in the structured run, the host uses `runCommand` for that input and the numbered reply. The parser asks which snack the player means, then gives the engine the chosen object ID.

Use `--all` to see every mismatch. By default each case reports the first failure per field. A mismatch or missing game sets a nonzero exit code.

With `--commands`, the host uses `runCommand` to parse the player's words. For six historical multi-action inputs, the runner checks that the parser declines the command without spending a turn or creating an undo point. It then replays the equivalent single commands from `singleInputs`. The original recordings stay unchanged. Every `text` entry preserves the words from the old case, including phrasing originally paired with simulated Game Master decisions. Entries marked `mechanics` have no recorded player words. The recorder gives those operations simple commands such as `put reed in chamber` or `open curtain then wind orchestra`. A parser miss can affect all subsequent commands in that case. Use the structured run to isolate differences in game behavior.

## Source coverage

The full comparison runs 41 cases across 12 games. The standalone comparison runs 37 cases across 11 games. The four Hollow references remain here, independent of the [catalog’s game sources](https://github.com/twiddlingbits/universal-adventure-catalog/tree/main/the-hollow-that-answers-classic). The original runner passed 43 cases. The two [retired Customs Shed cases](reference/retired/the-customs-shed.json) remain unchanged for historical reference. [Salt on the Horn](../../../games/salt-on-the-horn/tests/reopen-hatch.json) now tests those container interactions in both formats. Its new walkthrough runs separately from the historical comparison.

| Story folder | Cases | Entries | Player words | Mechanics | Undo | Wins | Defeats |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| cat-cinema | 3 | 23 | 21 | 0 | 2 | 2 | 0 |
| kite-line | 3 | 10 | 10 | 0 | 0 | 2 | 0 |
| last-proof | 1 | 9 | 9 | 0 | 0 | 1 | 0 |
| mouse-matinee | 4 | 24 | 12 | 12 | 0 | 2 | 0 |
| night-ferry | 6 | 24 | 24 | 0 | 0 | 3 | 0 |
| one-heartbeat | 2 | 17 | 5 | 9 | 3 | 2 | 3 |
| paper-moon | 8 | 64 | 0 | 62 | 2 | 6 | 0 |
| salt-on-the-horn | 4 | 32 | 1 | 30 | 1 | 3 | 0 |
| telling-the-bees | 3 | 57 | 57 | 0 | 0 | 3 | 0 |
| the-hollow-that-answers | 4 | 53 | 44 | 8 | 1 | 3 | 1 |
| the-last-tram | 1 | 6 | 6 | 0 | 0 | 1 | 0 |
| toll-bridge | 2 | 16 | 16 | 0 | 0 | 2 | 0 |
| **Active** | **41** | **335** | **205** | **121** | **9** | **30** | **4** |
| the-customs-shed (retired) | 2 | 9 | 2 | 7 | 0 | 2 | 0 |
| **Original** | **43** | **344** | **207** | **128** | **9** | **32** | **4** |

The active cases visit 34 of the 35 location IDs. The [extra branch tests](branches.test.mjs) cover the remaining bench seat in The Last Tram. They also check alternate solutions, held and dropped items, restored containers, timing after refusals, retracing a passage without light and a wrong attack from the ground. Those 16 checks are separate from the table. This is offline coverage. No live Game Master assessed issues, entertainment or optional challenges.

## What the references mean

The recorder checks the original case assertions through AI Adventure's offline `replay` function. It captures the original opening and the changes after every entry. For world fields, a missing key means the previous value still applies. A present value replaces the entire field. For example, an empty inventory clears all previous possessions. The input, status and text assertions apply only to their own entry.

- `proposals` retains the source actions and arguments, including unexecuted suffixes of interrupted orders. Local compass shortcuts are converted to the actual route ID. Journal and the numbered ferry answer have no recorded action call.
- [actions.mjs](actions.mjs) translates source actions without consulting expected results. In particular, leading zeros and the order of beats survive as literals. The two-ring tram request expands one counted action into two rings on one line.
- The comparison checks the location, inventory, public object and exit IDs, removed items, original properties including clocks, outcomes and awarded scores. Order within each set is immaterial. The `inside` check compares the complete map of nested items and their container IDs, even in closed containers and carried baskets.
- Original observations and successes map to `ok`. A refusal maps to `blocked`, a question to `clarify`, and an interrupted success or entry into danger to `attention`. A victory or defeat takes precedence over any of these.
- Text checks include the old cases' explicit present and absent phrases, newly found clues, the poster's appearance and disappearance in the journal, and the selected author's ending. The comparison does not require the simulated narrator's other wording. Time is checked through story counters such as fuel and remaining ledge actions. The old turn counter counted whole orders and has a different meaning from the kit's elapsed turns.

## Regenerating the fixtures

Regeneration needs the two historical source checkouts. Use AI Adventure `7eaa52e` and AI Adventure Catalog `9de3bce`. Review the diff before accepting a new reference. Each `sourceSHA256` covers the parsed adventure serialized as JSON followed by each sorted case file name and its parsed contents serialized as JSON.

```sh
node tests/comparison/stories/record.mjs ../ai-adventure-kit ../universal-adventure-catalog
```

The source folders are `examples/classic/*`, `authoring/classic/templates` and `docs/build-plans/03e22-classic-acceptance/independent/revised` in AI Adventure, plus `classic/the-hollow-that-answers` in the catalog.

### Salt on the Horn

This port uses revision 2. The older `first-working` edition and the revision have four cases each. Both pass with the original format 26 engine at `1dbf355`. The recorder changes the format number to 27 and removes only the former listing field `duration` in memory. An independent replay with both engines found identical locations, object positions, properties, clues, scores and outcomes across all 61 entries. Stock location descriptions listed visible items differently on three entries in each edition.

The original reed route won on entry 10 with the hatch open. In the revision the lever vents air on that attempt. Closing the hatch makes the second attempt succeed on entry 12. The recovery case also adds a hatch closure after undoing the removal of the reed. The empty and emergency cases retain their original outcomes. The iron weight works with the hatch open. The recorder verifies these differences separately and writes only the revised traces.
