# Write in TypeScript

A TypeScript game uses ordinary functions to decide what happens when a player tries something. Start with the world at the top of the file. Then follow one command into the function that handles it.

Use your own copy of [The Orchard](../examples/orchard/game.ts). If you haven’t played the opening, [install the kit and try the gate](authoring.md#install-the-kit) first. Edit `orchard/game.ts` and run the commands below from the folder containing `orchard/`.

## Give the player a clue

In `objects`, find the object whose `id` is `gate`. Keep the first sentence that the walkthrough checks. Extend the `description` so that EXAMINE GATE suggests a movement the player can try. The entry should look like this. Keep the comma separating it from the next object.

```ts
{ id:'gate', name:'Iron gate', at:'courtyard',
  aliases:['grille','latch','gate latch'],
  description:'A latch sits on your side. A small arrow points up.' }
```

Why does LIFT LATCH work? The gate already has `latch` as an alias and the OPEN action accepts `lift`. A clue is a promise that the game will understand those words.

## Accept a new name for the key

A player who examines the key sees a bee stamped into it. Give the player a way to refer to that detail. Add `aliases` to the `brass-key` object, keeping its original ID.

```ts
{ id:'brass-key', name:'Brass key', at:'courtyard', portable:true,
  aliases:['bee key'],
  description:'A bee is stamped into the brass.' }
```

## Follow TAKE through the gate

In `register(g)`, find `g.action('take|get|pick up', …)`. All three spellings call the same function. When `noun` is `'brass-key'` and `g.state.gateOpen` is false, it returns `g.fail(…)`. Otherwise `g.take(noun)` handles the ordinary checks and moves the item if it can.

The parser turns both KEY and BEE KEY into the same ID. You can add a name without writing another rule.

## Try the change and test the game

Save the file and start a fresh game with `npx cak play orchard/game.ts`. Try each command on its own.

| Command | Expected result |
| --- | --- |
| `EXAMINE GATE` | Your new description mentions the upward arrow. |
| `TAKE BEE KEY` | The bars still stop you. A question about which object you mean would be a different problem. |
| `LIFT LATCH` | The gate swings open. |
| `TAKE BEE KEY` | You get the brass key. |
| `EAST`, then `SOUTH` | The beekeeper gives you honey. You win. |

Type `QUIT` to return to your terminal. Run the original walkthroughs to make sure the old commands still work.

```sh
npx cak test orchard/game.ts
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
npx cak test orchard/game.ts
```

Expect `5/5 walkthroughs passed`. The first TAKE checks that the parser understood the new name even when the bars blocked the player. The second checks that the key changed hands. The other edition shares this folder, so run `--both` only if you’ve made the same edits in both games.

Next, follow the change from a closed gate to an open one in [TypeScript actions and events](typescript-actions.md).
