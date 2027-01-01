---
title: Write in TypeScript
description: Start with a playable TypeScript text adventure. Edit The Orchard and learn how functions decide what happens when a player acts.
---

# Write in TypeScript

A TypeScript game uses ordinary functions to decide what happens when a player tries something. Start with the world at the top of the file. Then follow one command into the function that handles it.

Use your own copy of [The Orchard](../examples/orchard/game.cak.ts). If you haven’t played the opening, [install the kit and try the gate](authoring.md#install-the-kit) first. Work inside the `orchard` folder. Edit `game.cak.ts` there and run the following commands in the same folder.

## Give the player a clue

Find the gate in `objects`. Keep the first sentence that the walkthrough checks and add a hint to `description`. Keep the comma between this entry and the next object.

```ts
{ id:'gate', name:'Iron gate', at:'courtyard',
  aliases:['grille','latch','gate latch','brass latch','iron gate'],
  description:'A brass latch holds the gate shut. A small arrow points up.' }
```

The gate already has `latch` as an alias and OPEN accepts `lift`. Your clue suggests a move the game understands.

## Accept a new name for the key

The player sees a bee stamped into the brass. Add `bee key` to the key’s existing aliases. Keep `at` set to `nowhere` so the key stays out of sight until the player lifts the roof.

```ts
{ id:'brass-key', name:'Brass key', at:'nowhere', portable:true,
  aliases:['shed key','ribbon','red ribbon','ribbon end','strand','bee key'],
  description:'A bee is stamped into the brass. A torn red ribbon hangs from the ring.' }
```

## Follow TAKE

In `register(g)`, follow `GET ROOF` into the TAKE handler. It calls `liftRoof()`, just like `LIFT ROOF`. The roof stays in the orchard and the key comes into view. Now follow `GET KEY`. This time `g.take(noun)` checks reach and portability and moves the key into the player’s inventory.

KEY and BEE KEY now refer to the same object ID. You didn’t need a second puzzle rule.

## Try the change and test the game

Save the file. Run `npx cak check --typescript` to check that the game opens, then `npx cak play --typescript` to play. Try each command on its own.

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
npx cak test --typescript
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
npx cak test --typescript
```

Expect `5/5 walkthroughs passed`. The first TAKE checks that the key stays hidden. The second proves that the new name works after discovery. The other edition shares this folder, so run `--both` only if you’ve made the same edits in both games.

Next, follow the change from a closed gate to an open one in [TypeScript actions and events](typescript-actions.md).
