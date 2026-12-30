# First playable version

This is the original TypeScript milestone. For the current two-format suite see [paired engine results](dual-engine-results.md).

The [build plan](../PLAN.md) was committed at `bdb943f` before the first implementation. It was refined at `3f9e536` to emphasize structured tests and the personal playtest before either Cave port. The starting [requirements](../REQUIREMENTS.md) were at `ee77102`.

## Run the checks

From the repository root, use Node.js 24 or newer and a local Chrome installation for the browser check.

```sh
npm ci
npm test
npm run test:package
npm run test:browser
```

The verification run used Windows and Node.js 24.18. The package and browser checks are separate from `npm test`. The browser check uses an isolated Chrome session with local assets. Set `CHROME_PATH` if Chrome is installed in a nonstandard location.

| Check | Observed result |
| --- | --- |
| TypeScript, core, hosts, sample, branches and ports | 106 tests passed with no skips or failures. |
| [Adjacent game walkthroughs](ports.md) | 41 files. 315 single actions, seven action lists, nine controls and one typed answer. |
| [Original case comparison](../tests/comparison/stories/README.md) | All 43 cases passed once as actions and again through the parser. Each run covered 344 entries, 32 victories, four defeats during play and nine undos. |
| Plain shell | All 13 games reached victory from typed input in separate CLI processes. |
| ANSI and plain terminal tests | Shared save slots, title, opening, word wrapping, outcome display, questions, editing, scrolling, resize, undo, quit and error recovery passed. ANSI tests used simulated terminal input and output, including 40×12 and 80×24. |
| [Replica simulation](../tests/replicas.test.ts) | Fresh sessions after every command matched uninterrupted play in all 13 winning routes. Additional checks covered stale writes, repeat receipts, two overlapping evaluations with one commit, undo, parser state, shuffled JSON keys and a string save adapter. |
| [Offline package installation](../tests/package.mjs) | The tarball installed and ran `cak play`, `p`, `test` and `t`. The example tests, guide walkthrough, host example and first-game example ran. TypeScript checked the examples against the installed package. |
| [Browser execution](../tests/browser.mjs) | Chrome played The Orchard, stored a question in local storage, resumed in another session, answered it, won and undid the win. |

The original comparisons use 207 recorded player inputs and 128 commands reconstructed from mechanics, plus the nine undo operations. The two runs exercise the same cases. The original cases visit 36 of 37 rooms. Sixteen additional branch checks include the remaining tram bench, alternative solutions and recovery. The comparisons cover state, selected text and outcomes. They do not measure general language understanding or require every line of narration to match.

## Compact save verification

Across all 332 steps in the 41 port walkthroughs, a JSON round trip through version 2 restored the same full world and player view. Restoring the corresponding version 1 save produced the same compact snapshot. The test summed UTF-8 bytes of serialized snapshots after each step. These are uncompressed save sizes. Database metadata, transcripts, receipts and indexes are separate.

| Measure | Version 1 | Version 2 |
| --- | ---: | ---: |
| Total | 980,815 B | 249,763 B |
| Median | 2,222.5 B | 831 B |
| Largest | 6,048 B | 1,778 B |

An independent review loaded the previous engine at `309e69b` directly from Git and compared all 79 commands on the 13 winning routes, including reloads, undo and replay. The [snapshot tests](../tests/snapshots.test.ts) also cover removal of overrides, nested exit and alias edits, optional field deletion, rollback and malformed saves. See the [storage design](architecture.md#compact-saves).

## What changed from the requirements

- **Game and host.** The exported [host interface](../src/host-interface.ts) makes actions, display data, input results and engine-specific saves explicit. A host can keep undo in the database. The game clock is independent of request revisions.
- **Time and undo.** Actions cost one turn or are free. A refusal is free unless the author opts into timed refusals. A handler can stop an attempted action after spending its turn. Undo applies to a game-changing input line. The default history holds 100 lines. Loading a named save starts a new history.
- **World model.** Added one level of shared container rules for capacity, lids, acceptable items and deposits. A carried basket keeps its contents and shows accessible items separately. Saves carry a game-specific compatibility version. Restore preserves declaration order even after JSON key sorting.
- **Parser.** A single optional interpreter handles a command the local parser cannot interpret. A follow-up can resolve ambiguous items and destinations one at a time. The kit preserves the pending question and pronoun context. An explicit magic verb is available to the interpreter without revealing its effect.
- **Shell.** The runtime game path works with `cak play` and `cak test` or their `p` and `t` shortcuts. The terminal wraps prose at word boundaries, preserves piped line breaks, keeps the prompt near the reply and provides an expanded scene and transcript navigation.
- **Testing.** Most walkthroughs send actions. The runner also accepts a list of actions, typed input and undo or save controls. Assertions cover visible objects, exits, score, placements, important phrases and text that should stay hidden.

## Independent review and play

The plan review kept the engine focused on one action and placed line execution and undo around it. Source review and the comparison with original games exposed differences involving the tram bench and fare, paper drying and flight, the dragon's two ledge actions, held and dropped items, closed containers and travel in the dark. Corrections have regression coverage.

An independent player used the plain shell without the answers. They won The Last Tram and both Paper Moon solutions, including a 10-point finish and a 15-point encore. The playtest exposed phrases suggested by the prose that the parser had rejected, including TUG CORD, FLY MOON, TURN FOCUS RING and GET ON TRAM. Those phrases now work. Some background scenery such as the mice and lake is still descriptive only.

The player found the tram clues fair and the theater characters memorable. Their suggested extra challenge was to earn the encore using only the projected moon. These are player observations. No live AI Game Master or paid interpreter participated, so there is no GM feedback on bugs, entertainment or optional challenges.

## Remaining scope

The [replicated host design](architecture.md#a-replicated-host) has been tested in memory. No database, Turn Zero function, website host or JSON engine adapter has been deployed or implemented here. Physical terminal behavior on other platforms is unverified. The next decision follows the owner's personal playtest. Both Colossal Cave adventures remain in phase two.
