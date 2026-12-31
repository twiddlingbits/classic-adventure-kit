---
title: Design a fair puzzle
description: Design a text adventure puzzle with a clear goal, clues players can follow and useful responses when they try the wrong thing.
---

# Design a fair puzzle

A fair puzzle gives the player a reason to act, a clue they can follow and a useful response to a mistake. In *The Orchard*, the white hive shows how the roof should be fastened. The red hive has torn straps. If the player tries to put the roof back by hand, the reply explains why Mrs Finch needs her tools.

Let the response reflect what the player has discovered. After `EXA RED` reveals a glint of brass, a player can reasonably guess `GET KEY`. A reply about fingertips falling short rewards the deduction and leaves the next move to the player. Once the roof moves, remove the glint and bring the real key into play.

Before writing a rule, describe what the player should learn from each attempt. Save those expectations for your tests. A test copied from the game’s current replies can repeat the same mistake.

## Give the player a reason to act

Mrs Finch needs the key to her shed. She remembers the ribbon tied to it. A scrap of ribbon floats in the courtyard fountain. Does it lead anywhere? If the player tries to take it, the reply should help them tell a loose scrap from the ribbon caught under the roof.

A player who spots brass under the roof has earned a reasonable guess. Let them try TAKE KEY. Tell them why they cannot reach it yet. Check the response both before and after they discover the glint.

## Follow the key in The Orchard

**Solution below.** These attempts check the puzzle in the [complete adventure](../examples/orchard/tests/brass-key.json). Each reply should give the player enough information to decide what to try next.

| Attempt | What the player learns | Rule to test |
| --- | --- | --- |
| EAST, then EXAMINE GATE | A latch holds the gate shut. | The blocked move leaves the player in the courtyard. |
| LIFT LATCH, then EAST | The gate opens and the player can enter. | Going west and east again works without lifting the latch twice. |
| EXAMINE HIVE | There are two hives. | Ask which one before revealing a clue. |
| RED, then TAKE KEY | Something glints under the roof, just out of reach. | The clue is visible. The key is not yet in the inventory. |
| LIFT ROOF, then TAKE KEY | The key has a torn red ribbon. | A second search cannot produce another key. |
| SOUTH, then SHOW KEY | Mrs Finch recognizes the key and asks you to open the shed. | Showing her the key costs no turn. You keep the key and the shed stays locked. |
| GIVE KEY TO MRS FINCH | She can now get her tools. | The key changes hands once. The hive still needs work. |
| NORTH, then FIX ROOF | Mrs Finch steadies the roof while the player secures it. | Repairing the roof wins. Finding the key alone does not. |

Keep a changing fact in one place. For instance, the roof can hide the key until a search moves it into the orchard. Dropping the key elsewhere should never make it reappear under the roof.

## Respect the words you put on screen

For each intended solution, [plan the commands a player might type](commands.md#support-the-words-players-will-try). Include other ways to describe the same move even when the clue never uses those words. If players can use an AI parser, [test the difference between naming a method and asking for a result](commands.md#help-the-ai-parser-understand-your-game).

If the description says a **latch** holds the gate shut, try LIFT LATCH as well as OPEN GATE. Both should reach the same action. If a player names a hive without specifying which one, ask for the color. A good clarification lets them answer RED without repeating the command.

Use literal input for a combination such as `0015`. Leading zeroes can matter. A magic word belongs in the parser vocabulary so the player can say it. Keep the word's effect and solution out of parser hints. Test that a request for advice cannot perform the action for the player.

## Let players use what they can reach

After reaching Mrs Finch, try GIVE KEY TO MRS FINCH with the key in hand. Then replay the scene and drop it at her feet first. The game should accept a reachable key in either case. Require a separate TAKE only when carrying the item matters to the puzzle. Leave the key in the orchard and check that the same request cannot fetch it from another location.

## Give mistakes consequences the player can understand

- Warn before a last chance. Use `attention` when the player needs to see a changed situation before a queued action can continue.
- Put a recoverable object somewhere the player can reach again. Check the path back after a fall, a closed gate or a lamp going out.
- If a mistake is fatal, signal the danger in advance. Test the loss, then undo it and try the winning move.
- Keep optional feats separate from the win condition. A difficult encore can reward exploration without requiring every player to discover it.

Try the puzzle with someone who has seen only the opening. Write down their first reasonable command that failed. Turn the smallest useful reproduction into a [walkthrough](testing.md).


Ready to implement a puzzle? Follow the gate in [JSON](json-rules.md) or [TypeScript](typescript.md).
