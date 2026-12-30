# The Hollow That Answers playtest revisions

## Plan

Three independent players won the bonus ending in the TypeScript version. All three first tried valid solutions that the game rejected. Replaying their inputs in JSON reproduced the same problems. Keep private logs out of the repository.

1. Keep object names, puzzle language, tool choices and reply text in the two game definitions. Route equivalent requests through the same checks. Respect both objects and distinguish an unavailable supply from a wrong destination. Preserve the oil budget, danger, alternate routes and scoring.
2. Limit kit changes to general command boundaries and object grammar, public game help, actionable input errors and a count of skipped actions. Keep the existing action fields, result statuses, one undo per line and the separation between public help and the parser briefing.
3. Add shared walkthroughs for the first failed wording, a wrong object, state changes, time, recovery and both endings. Test the shared features independently. Preserve the original comparisons. Review implementation and parity independently.
4. Repeat the three [blind playtests](testing.md#three-independent-ai-players) with fresh players. Compare their first attempts and recoveries with the original reports. Replay the same lines in the other format and record findings separately from player opinions.

## What the first four rounds showed

| Round | Shell submissions | Player notes | What we learned |
| --- | ---: | ---: | --- |
| Original | 299 | 101 | All three players reached the bonus ending after rephrasing reasonable attempts. The original walkthroughs had missed them. |
| First revision | 276 | 33 | All three players won the bonus and recovered from a loss. LISTEN suggested calling out, yet CALL OUT failed. A revealed ladder and PICK IT UP also needed more coverage. |
| Second revision | 253 | 32 | Each player earned both scores. The game still missed phrases such as CLIMB UP THE SHAFT and REFILL THE LAMP FROM MY FLASK. |
| Third revision | 187 | 33 | All three won the bonus and recovered from defeat. One player saw a queued move run after the bell made a crossing unsafe. |

Each round used three new players in the TypeScript shell, with no source, walkthroughs or prior sessions. Players wrote commands, saw replies and used `/note` to record their intent. Both shells use the kit’s local parser. No AI interpreted commands or narrated the game. A submission can contain several actions or a shell control. These counts describe the sessions. Different players took different routes and wrote notes at their own discretion.

Replaying 240 gameplay inputs from the first revision and 227 from the second revision against their corresponding builds produced matching results in both formats. Comparisons covered status, replies, elapsed turns, location, inventory IDs, score and outcome. The runs also reproduced the recorded location, turn and action statuses. Save slots were recreated in memory. For the third revision, replaying the full shell sessions with disposable save directories matched every recorded reply and public view in both editions.

## What changed and why

Both ports inherited the same puzzle assumptions and shared the local parser. Many early tests supplied the intended action directly. They checked that the puzzle worked once the right command reached it. They rarely checked whether a player could get there using the descriptions.

- **Trace an input before changing the parser.** FILL was already an alias for REFILL. The recorded action named the lamp and flask correctly. The game checked the drum first and ignored the explicit source. Both games now honor the chosen supply. POUR checks the receiving object before spending the oil. The [lamp tests](../games/the-hollow-that-answers/tests/lamp-sources.json) check amounts, failed attempts, both supplies together and undo.
- **Use the words the player reads.** The games accept common ways to examine the notebook, play a rhythm, call out, throw a pebble and use the ladder. The [trail tests](../games/the-hollow-that-answers/tests/trail-language.json) follow the room and object descriptions. HELP offers verbs without exposing answers.
- **Keep descriptions current.** The notebook, cricket, inventory and danger messages reflect the cover and bell. Repeating a warning once per relevant turn and reporting skipped commands helps players understand interrupted moves. The oil budget, hazard and two scores remain intact.
- **Keep shared changes general.** The parser recognizes two-object wording, distinguishes punctuation from literal signals, and can resolve MY against carried objects in a command or a clarification. The game owns the story vocabulary and every puzzle choice. See [authoring checks](authoring.md#test-the-clue-and-the-wrong-object).

## A warning must stop the next move

One player tried WAIT FOR DRIP THEN EAST with the bell ringing. The first action spent a turn and said the echo was insufficient. It returned `ok`, so the game tried EAST anyway and used another turn. The [interrupted crossing test](../games/the-hollow-that-answers/tests/interrupted-crossing.json) now verifies that the wait spends one turn, returns `attention` and skips EAST. The player remains in place with the same alert level. Waiting after muffling the bell still allows the crossing.

## Verification

Independent reviews covered the plan, the implementation and paired game behavior. Review caught different responses to several pebble commands and a failure to resolve MY in a clarification. Both have regression tests.

- Both editions pass all 24 shared walkthroughs. They reach 122 of 122 tracked Hollow messages in each edition. This measure excludes replies the tracker cannot enumerate and does not establish that every wording works.
- The TypeScript walkthroughs cover 100% of Hollow game lines, 96.93% of branches and 95.92% of functions in `game.ts`.
- The kit passes 220 tests. The 43 historical cases across 13 games pass as structured actions and as commands in both formats. The offline browser and installed package checks pass.
- Both editions show the same Echo Lantern artwork. The ANSI layout tests check that the title appears once in a normal terminal and falls back to text when the picture is too large.
