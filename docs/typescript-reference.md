# TypeScript game reference

Use this page to look up an operation while writing `game.ts`. For a complete game see [The Orchard](../examples/orchard/game.ts). For a step-by-step introduction see [Write a Classic adventure in TypeScript](typescript.md).

## Define the world

Import `defineGame` from `classic-adventure-kit` and export `defineGame({...})` as the default export. The helper infers variable names and widens their initial values to `number` or `boolean`. Runtime checks begin when you create a session. Its `register(g)` function runs once per new world, including a reset. Register actions and events there. Read changing values through `g` inside each handler so the game still works after a restore or Undo.

Use the shared [ID and state rules](world.md#define-stable-ids-and-state). Read `g.game` for the original definition and `g.state` for current variable values.

| Field | What to supply |
| --- | --- |
| `id`, `title`, `start` | Stable game ID, title and starting room ID. Optional `opening` is text. Optional `help` is [public guidance for the player](terminal.md#play-and-save). Optional `titleArt` is terminal art. |
| `rooms` | Each room has `id`, `name` and `description`. Optional `exits` list entries have `id` and destination `to`. Add `name`, `aliases` or `hidden` if needed. |
| `objects` | Each object has `id`, `name` and `at`. Add `aliases`, `description`, `portable`, `hidden` or `distant` as needed. Fixed by default. |
| `initial` | Declare the game's integer or boolean variables here, even if the object is empty. Read and write them through `g.state`. |
| `containers` | Map object IDs to [container options](typescript-actions.md#containers). See [limits and deposit-only containers](world.md#containers). |
| `parser` | `parser: { threeLetters: true, twoWords: false }` accepts short spellings without limiting command length. Both switches default to false. See [word matching and command length](commands.md#traditional-input-limits). |
| `saveVersion` | Increase this positive integer if an old save would be unsafe with the new definition. |

## Register a verb

Use `g.action(names, handler, options)`. The first name is the verb ID. Names are normalized to lowercase with spaces collapsed. Register each verb once. Handlers are synchronous and receive a read-only action. Separate synonyms with `|`. Return a result on every path. The [parser](commands.md#how-the-parser-turns-words-into-ids) resolves words and pronouns before your handler runs.

```ts
g.action('shake|rattle', ({ noun }) => {
  if (noun === 'red' || noun === 'white')
    return g.fail('Several thousand bees would like you to reconsider.')
  if (noun !== 'tree') return g.fail('You can’t shake that.')
  return g.ok('A few leaves flutter down.')
}, { args: 'noun', meaning: 'Shake an object by hand.' })
```

This is a short version of the SHAKE handler in *The Orchard*. It belongs inside `register(g)`. Both hive IDs use the same refusal. The action has `verb` and optional `noun`, `preposition`, `target` and `literal`. The noun and target are object IDs, except that GO takes an exit ID. A literal replaces the noun. Check the preposition only when it changes what happens.

| Option | Behavior |
| --- | --- |
| `args` | `'none'` rejects arguments. `'noun'` disallows a preposition and target. Check for a missing noun in the handler. Omit for two objects. |
| `inventoryOnly` | Restrict the noun to directly carried items. Normally accept [items within reach](world.md#what-the-player-can-use). |
| `literal` | Keep an answer such as `0015` as text. |
| `magic` | Require the player to supply a special verb explicitly. |
| `meaning` | Give an optional AI parser a brief public description of the verb. Keep puzzle solutions private. |
| `turns` | Set the cost of resolved attempts, including refusals. A cost on the returned result takes priority. |

Use `g.phrase(pattern, parse)` to translate an idiom into an action. The function receives a regular expression match. Use an anchored, non-global expression such as `/^take a seat$/i`. See [matching order](commands.md#how-matches-are-chosen). Return an action or a nonempty array of actions. For example, a phrase can return `[{verb:'go',noun:'east'},{verb:'take',noun:'parcel'}]` to collect a delivery. The kit resolves the parcel after moving east. Only `ok` continues and Undo reverses the whole line. To include a comma in the expression, pass `{allowComma:true}` as the third argument. Anchor the entire expression so unrelated commands still split normally. Leave game changes to the handlers. Return `undefined` to let the parser try the remaining phrases and then the usual commands. In *The Orchard*, `GO SHED` lets the player peek inside from the south path. From the orchard the phrase returns `undefined` so GO follows the exit. Set `g.unknown = word => ...` to return a custom message for an unknown verb. Return a string and leave game data unchanged. Mutating the world in `g.unknown` throws and rolls back the line.

## Choose standard verbs

TypeScript starts with no verbs. Use `g.standard()` for all applicable verbs or select a list, such as `g.standard(['examine', 'take', 'drop'])`. Use `g.standard(['look'], { turns: 1 })` to charge for LOOK. Leave a verb out of the list to register your own version. Check the [standard aliases](commands.md#commands-and-aliases) for conflicts.

- LOOK, EXAMINE and INVENTORY cost zero by default. GO, TAKE, DROP and WAIT cost one on success.
- Container games also get PUT. When a lid is defined they get OPEN and CLOSE. PUT requires a carried item and IN or INTO.
- In a custom handler, return `g.take(noun)`, `g.drop(noun)`, `g.examine(noun)` or `g.go(action)` to reuse that operation. The enclosing verb sets the timing.

The standard LOOK with an object delegates to EXAMINE. Enable both for that shorthand. Standard TAKE checks that the named object is in scope, within reach, portable and not already held. On success it places the object at `carried` and names it in the reply, such as “I got the brass key.” A trailing status in parentheses stays in the inventory label. DROP requires direct possession and returns the object to the room. See [restricting TAKE](typescript-actions.md#choose-your-verbs). EXAMINE uses the object's description or a generic reply. INVENTORY lists directly carried and accessible packed items separately. WAIT advances the clock.

## Return a result

The optional first argument is the final text. Print earlier lines with `g.say(text)`. The optional second argument overrides the cost, for example `return g.fail('The key bends.', { turns: 1 })`. Costs are whole numbers from 0 to 10,000.

| Return | Default turns | Effect |
| --- | ---: | --- |
| `g.ok(text)` | 1 | Success. The host can attempt the next action on the line. |
| `g.fail(text)` | 0 | Refusal. Keep any deliberate state changes and stop the line. |
| `g.attention(text)` | 1 | Success that stops the line for a new decision. |
| `g.win(text)`, `g.lose(text)`, `g.quit(text)` | 1 | End with victory, defeat or quit. |

Questions and unrecognized words cost nothing. The parser handles them. For a deadline use `g.on('turnEnd', handler)`. Events receive the current action and can return nothing or a result without a turn cost. Use `start` for setup, `leave` and `enter` for travel, `after` for successful actions while play continues, `turnEnd` for each elapsed turn and `end` for final effects. See [the order of events](architecture.md#from-one-line-to-one-action).

Hooks registered with `g.on` run in registration order. Use `g.status` in `turnEnd` to distinguish a paid refusal from success and `g.data.outcome` in `end` to distinguish victory, defeat and quit. Returning a refusal does not automatically reverse earlier changes. A warning stops later actions and additional ticks. Other hooks for the same event can still run. Avoid recursive movement in travel hooks.

## Read and change the world

| Operation | Meaning |
| --- | --- |
| `g.room`, `g.location`, `g.rooms[id]` | Current room ID, current room and a room by ID. Update `g.location.description` to change what LOOK prints. |
| `g.exits`, `g.exit(id, room?)` | Visible exits here, or a declared exit by ID, including a hidden one. The room defaults to the current room. Use `g.exit('east').hidden = false` to reveal it. An unknown exit throws. |
| `g.move(roomId, action?)` | Scripted travel without an exit. Pass the current action to preserve its verb for hooks. Otherwise the event receives `{verb:"go"}`. Block it in `leave`. The player has already moved by `enter`. Check the boolean result before applying follow-up effects. Supply your own arrival text. |
| `g.objects[id]`, `g.place(id, at)` | Read an object or move it to a room ID, `'carried'`, `'nowhere'` or `'in:chest'`. |
| `g.held(id)`, `g.here(id)`, `g.inScope(id)` | Check [possession, presence or scope](world.md#placement-visibility-and-reach). Only the last is a visibility check. |
| `g.distant(id)` | Truthy if this object or its container is out of reach. |
| `g.inventory`, `g.visible`, `g.packed` | Visible items carried directly, in this room or accessible in carried containers. |
| `g.inside(id, box)`, `g.contents(box)` | Check placement or read all contents, even when hidden. |
| `g.describe()` | Build the standard room text with visible objects and exits. |
| `g.turn`, `g.random(n)` | Completed turns and an integer from 0 through `n - 1`. Pass an integer from 1 through 4,294,967,296. Saves and Undo preserve the random sequence. |
| `g.data.score`, `g.data.objective` | Set an integer score or text objective. Both appear in the player view. Shells show the score at the ending. Include essential goals in the prose. |

For custom host work, `g.view()`, `g.vocabulary()` and `g.briefing()` build the values exposed by the session. Use [session calls](hosting.md#the-host-interface) at the host boundary. Leave event dispatch, rule registration tables, result bookkeeping and pending questions to the engine.

See [testing](testing.md) for walkthroughs, [the host interface](hosting.md) for sessions and [TypeScript actions and events](typescript-actions.md) for worked examples.
