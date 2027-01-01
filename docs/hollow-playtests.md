# The Hollow That Answers playtest revisions

## Plan

Three independent players won the bonus ending in the TypeScript version. All three first tried valid solutions that the game rejected. Replaying their inputs in JSON reproduced the same problems. Keep private logs out of the repository.

1. Keep object names, puzzle language, tool choices and reply text in the two game definitions. Route equivalent requests through the same checks. Respect both objects and distinguish an unavailable supply from a wrong destination. Preserve the oil budget, danger, alternate routes and scoring.
2. Limit kit changes to general command boundaries and object grammar, public game help, actionable input errors and a count of skipped actions. Keep the existing action fields, result statuses, one undo per line and the separation between public help and the parser briefing.
3. Add shared walkthroughs for the first failed wording, a wrong object, state changes, time, recovery and both endings. Test the shared features independently. Preserve the original comparisons. Review implementation and parity independently.
4. Repeat the three [blind playtests](playtesting.md#three-independent-ai-players) with fresh players. Compare their first attempts and recoveries with the original reports. Replay the same lines in the other format and record findings separately from player opinions.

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

- **Trace an input before changing the parser.** FILL was already an alias for REFILL. The recorded action named the lamp and flask correctly. The game checked the drum first and ignored the explicit source. Both games now honor the chosen supply. POUR checks the receiving object before spending the oil. The [lamp tests](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/lamp-sources.json) check amounts, failed attempts, both supplies together and undo.
- **Use the words the player reads.** The games accept common ways to examine the notebook, play a rhythm, call out, throw a pebble and use the ladder. The [trail tests](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/trail-language.json) follow the room and object descriptions. HELP offers verbs without exposing answers.
- **Keep descriptions current.** The notebook, cricket, inventory and danger messages reflect the cover and bell. Repeating a warning once per relevant turn and reporting skipped commands helps players understand interrupted moves. The oil budget, hazard and two scores remain intact.
- **Keep shared changes general.** The parser recognizes two-object wording, distinguishes punctuation from literal signals, and can resolve MY against carried objects in a command or a clarification. The game owns the story vocabulary and every puzzle choice. See [authoring checks](commands.md#test-the-clue-and-the-wrong-object).

## A warning must stop the next move

Before the change to one command per line, a player tried WAIT FOR DRIP THEN EAST with the bell ringing. The first action spent a turn and said the echo was insufficient. It returned `ok`, so the game tried EAST anyway and used another turn. The [interrupted crossing test](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/interrupted-crossing.json) now verifies that the wait spends one turn, returns `attention` and skips EAST. The player remains in place with the same alert level. Waiting after muffling the bell still allows the crossing.

## Final blind playtest and focused recheck

Three new players made 149 submissions including 132 gameplay lines and left 27 notes. Each earned both the 10-point and 15-point endings and recovered from defeat. The experimental player also tested the new stop after a failed wait. All three sessions reproduced the same public views and replies in the two formats. After integrating room paragraph spacing and a shorter darkness warning, the same inputs produced the same results allowing for those text edits.

| Player | What worked | What needed attention |
| --- | --- | --- |
| Traditional | Short commands worked on the first bonus route. Undo and a second route worked after a loss. | Whistling the correct rhythm treated the notes as an object. |
| Natural language | Following the notebook sketch, pronouns and pouring from a named flask worked. | The complete ledge hint, another description of the rhythm and a way of describing the cover failed. |
| Experimental | The warning stopped a queued move. The player recovered, solved the slab in darkness and returned by a different route. | Removing the cover without articles failed. Undoing a whole line was a surprise. |

The same three players repeated their affected commands in parallel after the vocabulary corrections. The focused runs finished at 10, 10 and 15 points respectively. All 24 submissions, including shell controls, reproduced the recorded replies in both editions. These were informed rechecks. The new phrasing tests are in [listening](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/listening.json), [lamplight](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/reading-by-lamplight.json) and [rhythm](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/answering-the-slab.json).

**Player feedback.** Players liked discovering the same answer in a visual clue and an echo. The warning before death felt fair. They found the optional cricket, its answering chirp and the tight oil budget rewarding. There was no separate Game Master feedback.

**Remaining limits.** The local parser expects commands. A question, a typo or a request to sneak in time with another event may need rephrasing. HELP explains how to sequence moves. A response such as “Toss where?” still requires a complete command. Some suggested distractions, such as luring the flock back north from the pool, are outside the authored routes.

## Verification

Independent reviews covered the plan, the implementation and paired game behavior. Review caught different responses to several pebble commands and a failure to resolve MY in a clarification. Both have regression tests.

The Lantern follow-up verifies the named pickup and lamp timing on separate commands. A compound request now costs nothing offline. Both editions accept the pool tunnel as a route in either direction. Reaching for the stonewings gets a specific refusal and costs the same turn.

- Both editions pass all 25 shared walkthroughs. They reach 123 of 123 tracked Hollow messages in each edition. This measure excludes replies the tracker cannot enumerate and does not establish that every wording works.
- The TypeScript walkthroughs cover 100% of Hollow game lines, 96.96% of branches and 97.96% of functions in `game.ts`.
- The kit passes 221 tests. The 43 historical cases across 13 games pass as structured actions and as commands in both formats. The offline browser and installed package checks pass.
- Both editions show the same Echo Lantern artwork. The ANSI layout tests check that the title appears once in a normal terminal and falls back to text when the picture is too large.

## Earlier Lantern guest follow-up

A new player earned 15 points on turn 45. Replaying all 47 inputs in the other edition produced the same replies. The guest sessions used the local parser with no live interpreter or Game Master feedback.

- In the [roost](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/roost.json), GO EAST ON THE DRIP sounded like a request for a nonexistent exit. An earlier version explained when the drop had yet to strike. The attempt costs no oil and stops the line. Use WAIT and EAST on separate lines for the crossing. A [ringing bell](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/interrupted-crossing.json) still prevents a safe crossing.
- The [cover](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/muffled-cricket.json) can be examined on the wrapped cricket after leaving the notebook behind. When the player carries the notebook, removing its attached cover no longer suggests picking up the notebook.
- The [bonus objective](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/treasures.json) explains that the player must carry the cricket when signing. Leaving it on the hut floor still earns 10 points with the sunstone in hand. Carrying both earns 15.

After these changes, both editions passed all 25 shared walkthroughs and reached 129 of 129 tracked messages. A scripted comparison of 480 command and scene combinations matched replies, status, turns spent and player views across the two editions.

## Timing a crossing by sound

Both editions use WAIT to let the next drop fall and GO to move. The [offline walkthrough](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/timed-travel.json) checks a planned WAIT and GO SOUTH after a warning, recovery with Undo and a separately entered direction after WAIT. LISTEN describes the sound without preparing a crossing.

A host using AI can translate a player’s explicit request to move with the drip into the same actions. The room describes the recurring sound and says when the echo is already covering a step. The game decides whether the bell interferes, how much oil burns and whether movement is safe. The offline parser declines SOUTH ON THE DRIP and GO S WHEN DRIP MAKES NOISE without moving or spending oil.

[Last drop](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/last-drop.json) checks that the lamp can go out while waiting. [Interrupted crossing](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/the-hollow-that-answers-classic/tests/interrupted-crossing.json) checks that a warning stops the line before movement.
