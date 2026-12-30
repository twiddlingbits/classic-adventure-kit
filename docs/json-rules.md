# Write in JSON

A JSON game is a list of places, objects and rules. Start by changing what a player can read and say. Then find the rule that keeps the key out of reach.

Use your own copy of [The Orchard](../examples/orchard/adventure.json). If you haven’t played the opening, [install the kit and try the gate](authoring.md#install-the-kit) first. Edit `orchard/adventure.json` and run the commands below from the folder containing `orchard/`.

## Give the player a clue

In `objects`, find the object whose `id` is `gate`. Keep the first sentence that the walkthrough checks. Extend the `description` so that EXAMINE GATE suggests a movement the player can try. The entry should look like this. Keep the comma separating it from the next object.

```json
{
  "id": "gate",
  "name": "Iron gate",
  "at": "courtyard",
  "aliases": ["grille", "latch", "gate latch"],
  "description": "A latch sits on your side. A small arrow points up."
}
```

Why does LIFT LATCH work? The gate already has `latch` as an alias and the OPEN action accepts `lift`. A clue is a promise that the game will understand those words.

## Accept a new name for the key

A player who examines the key sees a bee stamped into it. Give the player a way to refer to that detail. Add `aliases` to the `brass-key` object, keeping its original ID.

```json
{
  "id": "brass-key",
  "name": "Brass key",
  "at": "courtyard",
  "portable": true,
  "aliases": ["bee key"],
  "description": "A bee is stamped into the brass."
}
```

## Follow TAKE through the gate

Find `take` under `actions`. Its `blockers` list has one entry. Both parts of its `if` must match. The noun must be `brass-key` and `gateOpen` must be false. If so, the engine prints the refusal. Otherwise the standard TAKE action can pick up the key.

The parser turns both KEY and BEE KEY into the same ID. You can add a name without writing another rule.

## Try the change and test the game

Save the file and start a fresh game with `npx cak play orchard/adventure.json`. Try each command on its own.

| Command | Expected result |
| --- | --- |
| `EXAMINE GATE` | Your new description mentions the upward arrow. |
| `TAKE BEE KEY` | The bars still stop you. A question about which object you mean would be a different problem. |
| `LIFT LATCH` | The gate swings open. |
| `TAKE BEE KEY` | You get the brass key. |
| `EAST`, then `SOUTH` | The beekeeper gives you honey. You win. |

Type `QUIT` to return to your terminal. Run the original walkthroughs to make sure the old commands still work.

```sh
npx cak test orchard/adventure.json
```

## Test the new clue and command

The four original walkthroughs check the puzzle. They don’t try your new name for the key. Save this walkthrough as `orchard/tests/bee-key.json`. Walkthroughs use JSON in both editions.

```json
{
  "name": "Read the arrow and take the bee key",
  "steps": [
    {"command":"examine gate","expect":{"textContains":"arrow points up"}},
    {"command":"take bee key","expect":{"status":"blocked","textContains":"through the bars","inventory":[]}},
    {"command":"lift latch","expect":{"status":"ok","state":{"gateOpen":true}}},
    {"command":"take bee key","expect":{"status":"ok","inventory":["brass-key"]}}
  ]
}
```

Run the same command again.

```sh
npx cak test orchard/adventure.json
```

Expect `5/5 walkthroughs passed`. The first TAKE checks that the parser understood the new name even when the bars blocked the player. The second checks that the key changed hands. The other edition shares this folder, so run `--both` only if you’ve made the same edits in both games.

Next, follow the change from a closed gate to an open one in [JSON actions and events](json-actions.md).
