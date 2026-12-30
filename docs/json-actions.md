# JSON actions and events

You’ve changed what the player reads in [The Orchard](json-rules.md). Now open `orchard/adventure.json` and trace what changes in the world. An **action** responds to the player’s command. An **event** can respond to what happened, however the player made it happen.

## Follow LIFT LATCH

Find `gateOpen` under `initial`. It starts as `false`. Now read `actions.open` from top to bottom.

1. The alias `lift` selects OPEN. The gate’s alias `latch` identifies the object.
2. The engine tries the `blockers` in order. A missing noun, the wrong object and an already open gate each get a different reply. Try `LIFT FOUNTAIN` to check the second one.
3. The first matching rule runs. Here the only rule sets `gateOpen` to `true`, replaces the courtyard description and tells the player the gate opened.

Look at `take` and `go` next. Both use `gateOpen` to block an otherwise ordinary action. Try EAST before and after opening the gate. These actions only need blockers. Adding `rules` would replace their standard behavior.

## Recognize a win

Read `events.after`. The first event chooses a sound or a falling pear when the player waits in the orchard. The second checks the player’s room and inventory. Reaching the south path with the key wins the game. Walking south without it leaves the player free to go back.

Try changing the text of the win and run `npx cak test orchard/adventure.json`. If a test checks the old reply, decide which part of the promise to the player it should still check.

## Optional exercise for a new game

[Install the kit](authoring.md#install-the-kit). In a new folder beside `orchard/`, save the following as `adventure.json`. The player can examine the parcel, but a delivery hatch prevents taking it until the latch is lifted.

```json
{
  "id": "delivery",
  "title": "The delivery hatch",
  "opening": "Collect the parcel.",
  "start": "porch",
  "rooms": [
    {"id":"porch","name":"Front porch","description":"A small hatch has a brass latch."}
  ],
  "objects": [
    {"id":"latch","name":"Brass latch","at":"porch","description":"It lifts straight up."},
    {"id":"parcel","name":"Parcel","at":"porch","portable":true}
  ],
  "initial": {"open":false},
  "actions": {
    "lift": {
      "meaning": "Raise an object.",
      "args": "noun",
      "blockers": [
        {"if":{"not":{"noun":"latch"}},"text":"Lift what?"},
        {"if":{"state":{"open":true}},"text":"The hatch is already open."}
      ],
      "rules": [
        {"effects":[{"set":{"open":true}}],"text":"The hatch swings open."}
      ]
    },
    "take": {
      "blockers": [
        {"if":{"noun":"parcel","state":{"open":false}},"text":"The latch holds the hatch shut."}
      ]
    }
  },
  "events": {
    "after": [
      {"if":{"carrying":"parcel"},"text":"The parcel is yours.","result":"victory"}
    ]
  }
}
```

From that new folder, run `npx cak play adventure.json`. Try `take parcel`, `examine latch`, `lift latch` and `take parcel`. The standard TAKE action handles moving the parcel. The game adds a refusal and a victory check.

Try adding RAISE as another spelling of LIFT. Check the [JSON reference](json-reference.md#actions-and-time) for the field to use, then try both spellings.
