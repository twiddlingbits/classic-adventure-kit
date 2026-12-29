# Test an adventure

Use structured actions for the puzzle rules. Use player commands when you want to test the parser. Finish with a playthrough by someone who has never seen the answers.

## Run a walkthrough

In an author workspace with the [example installed](authoring.md#install-a-local-build), put one JSON file per case in `orchard/tests/`. Try this one as `orchard/tests/recovery.json`.

```json
{
  "name": "The gate blocks the key until opened",
  "seed": 42,
  "steps": [
    { "action": {"verb":"take","noun":"brass-key"},
      "expect": {"status":"blocked","inventory":[],"turn":0,"textContains":"bars"} },
    { "actions": [{"verb":"open","noun":"gate"},{"verb":"take","noun":"brass-key"}],
      "expect": {"inventory":["brass-key"],"turnsSpent":2} },
    { "control": "undo",
      "expect": {"turn":0,"state":{"gateOpen":false},"inventory":[]} },
    { "command": "unlatch gate then get key then east",
      "expect": {"status":"ok","location":"orchard","turn":3} },
    { "action": {"verb":"go","noun":"south"},
      "expect": {"status":"ended","outcome":"victory"} }
  ]
}
```

```sh
npx cak test orchard/game.ts orchard/tests/recovery.json
npx cak t orchard/game.ts
node --test orchard/game.test.ts
```

The runner starts a fresh session for every file. The seed defaults to zero. A failed check reports the step, the attempted input and the discrepancy. The command exits unsuccessfully. Running from a source checkout also works with `npm run walk -- examples/orchard/game.ts` after building.

## What a step can assert

Each step takes one `action`, a list of `actions` sharing one undo point, a typed `command` or a `control`. The controls are `undo`, `save` and `restore`. The runner has one in-memory save slot. Named slots are a shell feature.

Use `expect` on every move where success matters. A step without it simply supplies input. A refusal can be exactly the result you want. The runner proceeds to the next step after a matching refusal.

| Check | Meaning |
| --- | --- |
| `status` | The last attempted action returned `ok`, `blocked`, `unknown`, `clarify`, `attention` or `ended`. |
| `outcome`, `score` | Ending or current score. Use `null` for an absent value. |
| `turn`, `turnsSpent` | Completed turns since the start and turns used by this line. |
| `location` | Current room ID. |
| `inventory`, `objects`, `exits` | All carried, visible or available IDs for that category. Order is ignored. |
| `placements` | Check named items only. Use `"carried"`, `"nowhere"`, `"in:chest"` or `{"location":"porch"}`. |
| `state` | Check only the named author variables. Booleans and integers are distinct. |
| `text` | Exact combined reply, including authored line breaks. |
| `textContains`, `textExcludes` | One phrase or an array. Check important clues and guard against revealing an answer. |

Keep an action test when a synonym changes. Add a separate command test for the synonym. A parser test should cover the wording a player actually tried, including an abbreviation or typo if the game intends to support it.

## Cover a win and a way back

1. Test the winning route and any alternate solutions. Check what disappears from the room as well as what enters inventory.
2. Try the right verb too early, from the wrong room, with the wrong object and after the puzzle is solved. Test a compound command that fails in the middle.
3. Save during a question. Answer it, take a random action, restore and repeat. Compare the choices, next reply and resulting state. See [the TypeScript example](../examples/orchard/game.test.ts).
4. Try a deadline, loss and undo. Check the turn count on each side of the deadline. Verify that looking at a panel has no cost.
5. Run a short winning route with ordinary words in both shells. A transcript with the right outcome can still contain a misleading clue or an awkward command.

Use `session.inspectWorld()` for direct TypeScript assertions about placements or other private facts. The JSON walkthrough runner does this for you. A compact save can omit an unchanged item even though that item is visible in the room. Use `session.snapshot()` to test save and restore.

## Ask for a blind playtest

Give the player the game and ordinary instructions only. Keep walkthroughs and source out of sight. Ask where they first felt stuck, what they expected and what the game actually said. For an AI player, start a fresh session without the solution and expose only the play interface.

Report observed bugs separately from opinions on entertainment and optional challenges. Include the smallest failing sequence and enough state to reproduce it. Label scripted input, independent play and any live interpreter calls separately. A successful scripted route cannot tell you whether a puzzle is fair.

Adapted from AI Adventure's [play guide](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e/authoring/PLAY.md) and [playtest review](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e/authoring/PLAYTEST.md).
