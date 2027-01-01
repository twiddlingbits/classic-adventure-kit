---
title: Write your own adventure in JSON
description: Build the opening of The Orchard in JSON, play through the missing key puzzle and test both a blocked move and the winning sequence.
---

# Write your own adventure in JSON

Build the opening of *The Orchard* from scratch. Mrs Finch has lost her shed key. The player must get through an iron gate, follow a red ribbon and pick up the key. This exercise ends there. In the [complete game](../examples/orchard/adventure.cak.json), you go on to help Mrs Finch repair the hive.

## Set up your project

If you already [created The Orchard](authoring.md#install-the-kit), open the `orchard` folder. Otherwise, use Node.js 24 or newer and run these commands from the folder where you keep your adventures.

```sh
npx -y classic-adventure-kit create orchard
cd orchard
```

Inside `orchard`, create a subfolder named `orchard-start` with a `tests/` folder of its own. Stay in `orchard` to run the commands below. The file paths select the exercise, and its own game ID keeps its saves separate from the complete game.

## Write the game

Save this as `orchard-start/adventure.cak.json`. Start by finding the gate, the roof and the key. The key begins at `nowhere`, so guessing its name won’t reveal it.

```json
{
  "id": "orchard-start",
  "title": "The Orchard",
  "opening": "Find Mrs Finch’s shed key. A red ribbon is tied to it.",
  "start": "courtyard",
  "initial": {"gateOpen":false},
  "locations": [
    {"id":"courtyard","name":"Courtyard","description":"An iron gate bars the way east.",
     "exits":[{"id":"east","destinationId":"orchard","hidden":true}]},
    {"id":"orchard","name":"Orchard","description":"A roof lies beside a red hive. The gate is west.",
     "exits":[{"id":"west","destinationId":"courtyard"}]}
  ],
  "objects": [
    {"id":"gate","name":"Iron gate","at":"courtyard","aliases":["latch","brass latch"],
     "description":"A brass latch holds the gate shut."},
    {"id":"roof","name":"Fallen roof","at":"orchard","aliases":["lid","wooden roof"],
     "description":"A strand of red ribbon sticks out from under one edge."},
    {"id":"brass-key","name":"Brass key","at":"nowhere","portable":true,"aliases":["shed key"]}
  ],
  "actions": {
    "open": {
      "aliases":["lift","raise","unlatch"],
      "args":"noun",
      "meaning":"Open or lift something by hand.",
      "blockers":[
        {"if":{"noun":"gate","state":{"gateOpen":true}},"text":"It is already open."},
        {"if":{"noun":"roof","not":{"placed":{"brass-key":"nowhere"}}},"text":"You already moved the roof."}
      ],
      "rules":[
        {"if":{"noun":"gate"},"text":"The latch lifts. The gate swings open.",
         "effects":[
           {"set":{"gateOpen":true}},
           {"location":"courtyard","exit":"east","hidden":false},
           {"location":"courtyard","description":"The gate stands open to the east."},
           {"object":"gate","description":"The latch is up."}
         ]},
        {"if":{"noun":"roof"},"text":"You lift the roof and uncover a brass key.",
         "effects":[
           {"moveObject":"brass-key","to":"orchard"},
           {"object":"roof","description":"The roof lies on its side."}
         ]},
        {"text":"Open what?","result":"blocked"}
      ]
    }
  },
  "events": {
    "after":[{"if":{"carrying":"brass-key"},"text":"You found Mrs Finch’s key.","result":"victory"}]
  }
}
```

## Play through the puzzle

```sh
npx cak play orchard-start/adventure.cak.json
```

Try `EAST` before opening the gate. Then type `EXAMINE GATE`, `LIFT LATCH` and `EAST`. Try `WEST` and `EAST` again. The gate should stay open. Type `EXAMINE ROOF`, `LIFT ROOF` and `TAKE KEY` to finish. Type `QUIT` to leave the terminal.

Use the full commands here. The complete game also accepts abbreviations such as `EXA` and other approaches such as `TAKE ROOF` and `LOOK UNDER ROOF`.

### How the rules fit together

- **One action handles several commands.** The latch belongs to the gate. The parser turns `LIFT LATCH` into `open` with the noun `gate`. The same action handles `RAISE LID` with the noun `roof`.
- **The gate controls movement.** The first rule sets `gateOpen`, reveals the east exit and updates the courtyard and gate descriptions. The kit handles travel through the exit.
- **A clue becomes an object.** The `moveObject` effect brings the key into the orchard. The player can now take it. Checking that the key is still at `nowhere` prevents a second search from moving it out of the player’s hand or another location.
- **Finding and carrying are different.** The `after` event checks `carrying` after a successful action. Lifting the roof alone won’t win.

## Test the refusal and the win

Save this as `orchard-start/tests/key.json`. One command tests the two aliases together. The other steps use [structured actions](testing.md#write-a-walkthrough-step) to check the puzzle. Both editions run the same test.

```json
{
  "name": "Find the missing key",
  "steps": [
    {"action":{"verb":"go","noun":"east"},"expect":{"status":"blocked","turn":0,"exits":[]}},
    {"command":"lift latch","expect":{"state":{"gateOpen":true}}},
    {"action":{"verb":"go","noun":"east"},"expect":{"location":"orchard"}},
    {"action":{"verb":"examine","noun":"roof"},"expect":{"textContains":"red ribbon"}},
    {"action":{"verb":"open","noun":"roof"},"expect":{"inventory":[],"textContains":"brass key"}},
    {"action":{"verb":"take","noun":"brass-key"},"expect":{"inventory":["brass-key"],"outcome":"victory","turn":4}}
  ]
}
```

```sh
npx cak test orchard-start/adventure.cak.json
```

Expect `1/1 walkthroughs passed`. Six steps cost four turns because the blocked move and examination are free.

## Make it yours

Give the roof another name a player might use. Add it to the aliases and test it with a command. Then add the path to Mrs Finch. Change the winning condition so she has to receive the key. The old test should now fail on its last step. Extend it to cover the delivery.

See the [JSON reference](json-reference.md) for the fields you can use. Compare the same scene in [TypeScript](typescript-game.md).
