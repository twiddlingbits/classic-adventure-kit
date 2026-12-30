# JSON actions and events

You’ve changed what the player reads in [The Orchard](json-rules.md). Now open `orchard/adventure.json` and trace what changes in the world. An **action** responds to the player’s command. An **event** can respond to what happened, however the player made it happen.

## Follow LIFT LATCH

Find `gateOpen` under `initial`. It starts as `false`. Now read `actions.open` from top to bottom.

1. The alias `lift` selects OPEN. The gate’s alias `latch` identifies the object.
2. The `args` value `noun` allows one object. Try `OPEN GATE WITH KEY`. The extra object stops the command before the gate can open.
3. The engine tries the `blockers` in order. A missing noun, the wrong object and an already open gate each get a different reply. Try `LIFT FOUNTAIN` to check the second one.
4. The first matching rule runs. Here the only rule sets `gateOpen` to `true`, replaces the courtyard description and tells the player the gate opened.

Look at `take` and `go` next. Both use `gateOpen` to block an otherwise ordinary action. Try EAST before and after opening the gate. These actions only need blockers. Adding `rules` would replace their standard behavior.

## Recognize a win

Read `events.after`. The first event chooses a sound or a falling pear when the player waits in the orchard. The second checks the player’s room and inventory. Reaching the south path with the key wins the game. Walking south without it leaves the player free to go back.

Try changing the text of the win and run `npx cak test orchard/adventure.json`. If a test checks the old reply, decide which part of the promise to the player it should still check.

Next, [write your own adventure in JSON](json-game.md). You’ll build a delivery hatch and test the solution.
