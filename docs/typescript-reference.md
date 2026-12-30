# TypeScript game reference

Use this page to look up an operation while writing `game.ts`. For a complete game see [The Midnight Aviary](../examples/aviary/game.ts). For a step-by-step introduction see [Write a Classic adventure in TypeScript](typescript.md).

## Define the world

Import `defineGame` from `classic-adventure-kit` and export `defineGame({...})` as the default export. Its `register(g)` function runs once per new world. Register actions and events there. Read changing values through `g` inside each handler so the game still works after a restore or Undo.

| Field | What to supply |
| --- | --- |
| `id`, `title`, `start` | Stable game ID, title and starting room ID. Optional `opening` is text. Optional `titleArt` is terminal art. |
| `rooms` | Each room has `id`, `name` and `description`. Optional `exits` list entries have `id` and destination `to`. Add `name`, `aliases` or `hidden` if needed. |
| `objects` | Each object has `id`, `name` and `at`. Add `aliases`, `description`, `portable`, `hidden` or `distant` as needed. Fixed by default. |
| `initial` | Declare the game's integer or boolean variables here, even if the object is empty. Read and write them through `g.state`. |
| `containers` | Map object IDs to [container options](typescript.md#containers). Only portable objects fit inside. Containers cannot nest. |
| `parser` | Optional independent switches `twoWords` and `threeLetters` restrict input length and word matching. |
| `saveVersion` | Increase this positive integer if an old save would be unsafe with the new definition. |

## Register a verb

Use `g.action(names, handler, options)`. The first name is the verb ID. Separate synonyms with `|`. Return a result on every path. The [parser](authoring.md#how-the-parser-turns-words-into-ids) resolves words and pronouns before your handler runs.

```ts
g.action('ride|mount', ({ noun }) => {
  if (noun !== 'red-dragon') return g.fail('Choose the red dragon.')
  if (!g.state.saddled) return g.fail('The dragon needs a saddle.')
  return g.win('You fly over the ridge.')
}, { args: 'noun', meaning: 'Climb onto a mount.' })
```

This fragment goes inside `register(g)` with a `red-dragon` object and `initial: { saddled: false }`. The action has `verb` and optional `noun`, `preposition`, `target` and `literal`. The noun and target are object IDs, except that GO takes an exit ID. A literal replaces the noun. Check the preposition only when it changes what happens.

| Option | Behavior |
| --- | --- |
| `args` | `'none'` rejects arguments. `'noun'` disallows a preposition and target. Check for a missing noun in the handler. Omit for two objects. |
| `inventoryOnly` | Restrict the noun to directly carried items. Normally accept [items within reach](authoring.md#what-the-player-can-use). |
| `literal` | Keep an answer such as `0015` as text. |
| `magic` | Require the player to supply a special verb explicitly. |
| `meaning` | Give an optional AI parser a brief public description of the verb. Keep puzzle solutions private. |
| `turns` | Set the cost of resolved attempts, including refusals. A cost on the returned result takes priority. |

Use `g.phrase(pattern, parse)` to translate an idiom into an action. The function receives a regular expression match. Return an action and leave game changes to the handler. Set `g.unknown = word => ...` to return a custom message for an unknown verb.

## Choose standard verbs

TypeScript starts with no verbs. Use `g.standard()` for all applicable verbs or select a list, such as `g.standard(['examine', 'take', 'drop'])`. Use `g.standard(['look'], { turns: 1 })` to charge for LOOK. Leave a verb out of the list to register your own version.

- LOOK, EXAMINE and INVENTORY cost zero by default. GO, TAKE, DROP and WAIT cost one on success.
- Container games also get PUT. When a lid is defined they get OPEN and CLOSE. PUT requires a carried item and IN or INTO.
- In a custom handler, return `g.take(noun)`, `g.drop(noun)`, `g.examine(noun)` or `g.go(action)` to reuse that operation. The enclosing verb sets the timing.

## Return a result

The optional first argument is the final text. Print earlier lines with `g.say(text)`. The optional second argument overrides the cost, for example `return g.fail('The key bends.', { turns: 1 })`. Costs are whole numbers from 0 to 10,000.

| Return | Default turns | Effect |
| --- | ---: | --- |
| `g.ok(text)` | 1 | Success. The host can attempt the next action on the line. |
| `g.fail(text)` | 0 | Refusal. Keep any deliberate state changes and stop the line. |
| `g.attention(text)` | 1 | Success that stops the line for a new decision. |
| `g.win(text)`, `g.lose(text)`, `g.quit(text)` | 1 | End with victory, defeat or quit. |

Questions and unrecognized words cost nothing. The parser handles them. For a deadline use `g.on('turnEnd', handler)`. Events receive the current action and can return nothing or a result without a turn cost. Use `start` for setup, `leave` and `enter` for travel, `after` for successful actions while play continues, `turnEnd` for each elapsed turn and `end` for final effects. See [the order of events](architecture.md#from-one-line-to-one-action).

## Read and change the world

| Operation | Meaning |
| --- | --- |
| `g.room`, `g.location`, `g.rooms[id]` | Current room ID, current room and a room by ID. Update `g.location.description` to change what LOOK prints. |
| `g.exits`, `g.exit(id, room?)` | Visible exits here, or a declared exit by ID, including a hidden one. The room defaults to the current room. Use `g.exit('east').hidden = false` to reveal it. An unknown exit throws. |
| `g.move(roomId, action)` | Scripted travel without an exit. Runs movement events and returns a boolean. Check it before applying follow-up effects. |
| `g.objects[id]`, `g.place(id, at)` | Read an object or move it to a room ID, `'carried'`, `'nowhere'` or `'in:chest'`. |
| `g.held(id)`, `g.here(id)`, `g.inScope(id)` | Directly carried, here including accessible containers, or available to name. A distant object can be named and examined. |
| `g.inventory`, `g.visible`, `g.packed` | Visible items carried directly, in this room or accessible in carried containers. |
| `g.inside(id, box)`, `g.contents(box)` | Check placement or read all contents, even when hidden. |
| `g.describe()` | Build the standard room text with visible objects and exits. |
| `g.turn`, `g.random(n)` | Completed turns and an integer from 0 through `n - 1`. Saves and Undo preserve the random sequence. |
| `g.data.score`, `g.data.objective` | Set optional player-facing score and objective. |

See [testing](testing.md) for walkthroughs, [the host interface](architecture.md) for sessions and [JSON rules](json-rules.md) for the other format.
