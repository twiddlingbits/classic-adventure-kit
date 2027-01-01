---
title: JSON actions and events
description: Follow a command through a JSON game rule. Learn how actions, events and changes to the game world let players solve a puzzle.
---

# JSON actions and events

You’ve changed what the player reads in [The Orchard](json-rules.md). Now open `adventure.cak.json` and trace what changes in the world. An **action** responds to the player’s command. An **event** can respond to what happened, however the player made it happen.

## Follow LIFT LATCH

Find `gateOpen` under `initial`. It starts as `false`. Now read `actions.open` from top to bottom.

1. The alias `lift` selects OPEN. The gate’s alias `latch` identifies the object. The [three-letter parser](commands.md#traditional-input-limits) also maps UNLATCH and UNLOCK to OPEN.
2. The engine tries the `blockers` in order. Try `LIFT LATCH WITH FOUNTAIN`. The gate needs no tool. A separate check protects the padlock when a player tries the wrong key.
3. The first matching rule runs. For the gate it sets `gateOpen` to `true` and changes the gate label. For the roof it removes the pinned ribbon, which marks the spot as searched.

Read `details.courtyard`. It adds a sentence about the fountain based on which objects are there and another about the gate based on `gateOpen`. Open the gate before examining the fountain, then try the reverse order. The same two rules describe the open gate and the ripples either way.

Find the east exit in the courtyard. It starts with `"hidden":true`. Opening the gate reveals the exit so standard GO can use it. Try EAST before and after lifting the latch. Once you reach the orchard, try CLOSE GATE. The rule in `events.enter` puts the gate within reach on either side. The CLOSE rule hides both routes through it.

## Share the discovery across commands

Trace `TAKE ROOF`, `LIFT ROOF` and `LOOK UNDER ROOF` through `actions.take`, `actions.open` and `actions.search`. Each checks whether the ribbon is still pinned beneath the roof. The first successful lift removes the ribbon. One rule in `events.after` then reveals the brass key, updates the clues and prints the same discovery for all three actions.

Try `GET ROOF` again. You see only flattened grass. Once Mrs Finch is holding the roof, the game tells you that instead. Neither refusal runs the discovery event again.

## Recognize a win

Read `events.after`. After examining the fountain, the sparrow flies off with a torn ribbon. WAIT in the orchard chooses a random sound. Each event checks only the facts it needs.

Try going south without the key and talking to Mrs Finch. Come back with the key. Notice that the game is still running. Give it to her or open the shed. An event moves her to the orchard and puts the hammer in your hand. Go north and try `FIX ROOF`. The final event awards victory after a successful repair.

Try changing the text of the win and run `npx cak test --json`. If a test checks the old reply, decide which part of the promise to the player it should still check.

Next, [write your own adventure in JSON](json-game.md). Build the opening of *The Orchard* from scratch and test the route to the key.
