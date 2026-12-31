# The Orchard playtest and verification

The two [Orchard sources](../examples/orchard/) use the same [walkthroughs](../examples/orchard/tests/). Save version 4 adds separate objects for the scrap of ribbon and the glint under the roof. Keep saves from the earlier puzzle separate.

## Independent review and play

An independent design review asked for two distinct pieces of ribbon, a roof that players can lift without examining it first, and a reason to compare the hives. The white hive shows how the roof should sit. The torn straps on the red hive explain why putting it back by hand will fail. The sparrow carries away a loose scrap. The longer piece is still tied to the key.

Three independent AI players tried the storm story before the repair stage was added. One used terse commands in TypeScript, one tried natural sentences in JSON and one experimented with objects, backtracking and undo in TypeScript. All three reached the original ending. They spotted a stale glint after retrieval, unclear repair requirements and missing ways to ask about the key, watch the bird, search the fountain and pull the ribbon. The game now responds to those attempts. The players liked the ribbon trail, the bee on the lock and the honey reward.

A subsequent human playtest showed that the gate appeared traversable, the fountain looked like a second pickup puzzle and the game ended before the player could repair the roof. Both editions now hide East until the latch lifts, explain the missing scrap and put the hammer in the player's hands. A separate review of the repair exposed overly broad object matches and an exit alias that followed the wrong character. The walkthroughs check those mistakes.

The next human run reached the repair and highlighted two replies that needed work. Taking the fountain produced a reply about a scrap, and the nails appeared without explanation. The scrap now leaves with the sparrow, and the return scene shows Mrs Finch starting the nails. The walkthroughs also cover reaching for the glint, peeking into the shed and trying to repair the wrong structure. Both editions accept `EXA` and reject `EX` and `X`. An independent review caught mismatched shed commands and ribbon prompts. Paired comparisons verified the corrections.

The pear, the climb and the changing sounds under the tree reward exploration. They have no bearing on victory. The storm gives the story urgency without imposing a turn limit. The blind players used the local parser. No live AI interpreter or AI Game Master ran the game, so there is no separate GM feedback.

## Repeatable checks

- Run `node cli/main.ts test examples/orchard --both`. Each edition has four walkthroughs with 250 steps in total. They check refusal and recovery, hidden exits, placement, showing and handing over the key, opening the shed, the wrong hive, a missing hammer and the final repair. After the handoff, both editions explain who holds the roof and reject attempts to put an object on itself.
- Try `HI` and `GRAB SPARROW` before leaving the courtyard. Close and reopen the gate from each side. At the red hive, `FIX ROOF WITH FINCH` lets you work together. Leave the hammer at the shed and repeat the command to check that you still need the tool.
- Run `node --test examples/orchard/game.test.ts`. Check all four parser setting combinations, undo of a single command, restoring a pending hive question, seeded WAIT and matching public replies and views. A direct assertion checks the repaired hive description. Play has ended by then, so it does not appear in the walkthrough transcript.
- Run `npm test`, `npm run test:browser` and `npm run test:package`. These cover original game comparisons, both formats in Chrome, the plain and ANSI shells and the installed guide examples.

In a separate local replay of the human route, both editions produced matching replies and views through the handoff. Nine repair phrasings then led to victory, including `FIX ROOF`, `DRIVE IN THE NAILS` and `USE HAMMER ON THE RED HIVE`. These were scripted checks. A later independent player won the JSON edition in 11 turns without outside hints. They enjoyed the sparrow, the climb and the honey. They tried `TAKE ROOF` to look underneath, but the reply sent them looking for tools. `PULL RIBBON` helped them recover. Both editions now accept `TAKE ROOF` and `GET ROOF` as lifts. Repair attempts still explain the need for tools. The walkthroughs check the first discovery, undo, repeated attempts and Mrs Finch holding the roof.

## Room descriptions and the transcript

Start a fresh game. Open the gate before examining the fountain, then try the opposite order. The bird stays in the courtyard until it takes the ribbon. The room then shows ripples, even after a trip east and back. Mrs Finch calls to you once at the shed. Returning to the hives shows her holding the roof and the nails ready for the hammer.

In the plain terminal, check that the introduction comes before `** The courtyard **`. Opening the gate should show the updated room with `Exits: East through the gate`. After giving Mrs Finch the key, check for the open shed and `Exits: North to the hives`. Taking the key should print only the pickup reply. With a full ANSI or web panel, the story keeps a quiet move’s destination name even after the next move.

Try `OPEN LID` after examining both hives. Answer `WHITE` and check that the key stays hidden. Repeat the command and answer `FALLEN`. Save and restore the question to check both choices. Try `PEEK INSIDE` on the path with the shed locked, then again after the handoff. Neither attempt should move the player or cost a turn.

Try `SEARCH`, then `LOOK UNDER TREE` with and without the windfall pear. Eat it and check that the other pears are out of reach. At the shed, `SHOW KEY` should leave the shed locked and the key where it was. After `GIVE KEY`, examine a rake and try taking a spade. The hammer should still be the only tool in your inventory. In plain play, the closing line about the bees should run straight into `VICTORY` with no object or exit list.

An independent replay checked both editions against saves from the previous game. Older saves can retain earlier descriptions and exit labels. If you resume in the orchard with no gate in sight, go west and return east. If you resume beside an already unlocked shed, examine the shed or revisit the path to see the garden rack. Start a fresh game to check the current wording.
