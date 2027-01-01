---
title: Write in JSON
description: Edit a working text adventure in JSON. Change what players see in The Orchard, add vocabulary and test your changes as you play.
---

# Write in JSON

A JSON game is a list of places, objects and rules. Start by changing what a player can read and say. Then find the rule that keeps the gate closed.

Use your own copy of [The Orchard](../examples/orchard/adventure.cak.json). If you haven’t played the opening, [install the kit and try the gate](authoring.md#install-the-kit) first. Work inside the `orchard` folder. Edit `adventure.cak.json` there and run the following commands in the same folder.

## Give the player a clue

Find the gate in `objects`. Keep the first sentence that the walkthrough checks and add a hint to `description`. Keep the comma between this entry and the next object.

```json
{
  "id": "gate",
  "name": "Iron gate",
  "at": "courtyard",
  "aliases": ["grille", "latch", "gate latch", "brass latch", "iron gate"],
  "description": "A brass latch holds the gate shut. A small arrow points up."
}
```

The gate already has `latch` as an alias and OPEN accepts `lift`. Your clue suggests a move the game understands.

## Accept a new name for the key

The player sees a bee stamped into the brass. Add `bee key` to the key’s existing aliases. Keep `at` set to `nowhere` so the key stays out of sight until the player lifts the roof.

```json
{
  "id": "brass-key",
  "name": "Brass key",
  "at": "nowhere",
  "portable": true,
  "aliases": ["shed key", "ribbon", "red ribbon", "ribbon end", "strand", "bee key"],
  "description": "A bee is stamped into the brass. A torn red ribbon hangs from the ring."
}
```

## Follow TAKE

In `actions.take`, GET is an alias of TAKE. Try `GET ROOF`. The rule for the roof lifts it just enough to see underneath. A [shared event](json-actions.md#share-the-discovery-across-commands) places the key in the orchard. Now try `GET KEY`. The key’s rule moves it to `carried`.

The Orchard supplies its own TAKE rules for the roof and the three portable items. If you add another portable item here, add its pickup rule too. In a new game, you can leave TAKE to the kit when the [standard behavior](json-reference.md#actions-and-time) fits.

KEY and BEE KEY now refer to the same object ID. You didn’t need a second puzzle rule.

## Try the change and test the game

Save the file. Run `npx cak check --json` to check that the game opens, then `npx cak play --json` to play. Try each command on its own.

| Command | Expected result |
| --- | --- |
| `EXAMINE GATE` | Your new description mentions the upward arrow. |
| `LIFT LATCH`, then `EAST` | The gate opens and you reach the orchard. |
| `TAKE BEE KEY` | The key is still hidden. |
| `EXAMINE HIVE`, then `RED` | The damaged hive gives you a clue. |
| `GET KEY` | You can see a glint of brass but can’t reach it yet. |
| `TAKE ROOF`, `GET ROOF` or `LIFT ROOF` | Choose one. The brass key appears and the roof stays in the orchard. |
| `TAKE BEE KEY` | You get the brass key. |
| `SOUTH`, then `GIVE KEY TO MRS FINCH` | Mrs Finch opens the shed and gives you a hammer. |
| `PEEK INSIDE SHED` | You see the tools and stay on the path. |
| `NORTH`, then `GET NAILS` | Mrs Finch has already started a nail in each corner. |
| `FIX ROOF` | You repair the red hive and earn a jar of honey. |

Type `QUIT` to return to your terminal. Run the original walkthroughs to make sure the old commands still work.

```sh
npx cak test --json
```

## Test the new clue and command

The four original walkthroughs check the puzzle. They don’t try your new name for the key. Save this walkthrough as `tests/bee-key.json`. Walkthroughs use JSON in both editions.

```json
{
  "name": "Read the arrow and take the bee key",
  "steps": [
    {"command":"examine gate","expect":{"textContains":"arrow points up"}},
    {"command":"lift latch","expect":{"status":"ok"}},
    {"command":"east","expect":{"status":"ok","location":"orchard"}},
    {"command":"take bee key","expect":{"status":"blocked","inventory":[]}},
    {"command":"take roof","expect":{"status":"ok","textContains":"brass key","inventory":[]}},
    {"command":"take bee key","expect":{"status":"ok","inventory":["brass-key"]}}
  ]
}
```

Run the same command again.

```sh
npx cak test --json
```

Expect `5/5 walkthroughs passed`. The first TAKE checks that the key stays hidden. The second proves that the new name works after discovery. The other edition shares this folder, so run `--both` only if you’ve made the same edits in both games.

Next, follow the change from a closed gate to an open one in [JSON actions and events](json-actions.md).
