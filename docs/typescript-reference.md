---
title: TypeScript game reference
description: Look up Classic Adventure Kit’s TypeScript API for game definitions, action handlers, game state and the results of player commands.
---

# TypeScript game reference

Use this page to look up an operation while writing `game.cak.ts`. For a complete game see [The Orchard](../examples/orchard/game.cak.ts). For a step-by-step introduction see [Write a Classic adventure in TypeScript](typescript.md).

## Define the world

Import `defineGame` from `classic-adventure-kit` and export `defineGame({...})` as the default export. The helper infers variable names and widens their initial values to `number` or `boolean`. Runtime checks begin when you create a session. Its `register(g)` function runs once per new world, including a reset. Register actions and events there. Read changing values through `g` inside each handler so the game still works after a restore or Undo.

Use the shared [ID and state rules](world.md#define-stable-ids-and-state). Read `g.game` for the original definition and `g.state` for current variable values.

| Field | What to supply |
| --- | --- |
| `id`, `title`, `start` | Stable game ID, title and starting location ID. Optional `opening` is text. Optional `help` is [public guidance for the player](terminal.md#play-and-save). Optional `titleArt` is terminal art. |
| `locations` | Each location has `id`, `name` and `description`. Optional `exits` list entries have `id` and `destinationId`. Add a `label` for display, `aliases` for the parser or `hidden` to conceal an exit. |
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

Use [verb and object aliases](commands.md#how-matches-are-chosen) for alternate wording. In *The Orchard*, GO SHED follows the south exit from the hives. On the path, the shed is an object. PEEK INSIDE SHED checks the lock and lets the player look in from the path. The only exit leads north to the hives.

Set `g.unknown = word => ...` to return a custom message for an unknown verb. Return a string and leave game data unchanged. Mutating the world in `g.unknown` throws and rolls back the line.

## Choose standard verbs

TypeScript starts with no verbs. Use `g.standard()` for all applicable verbs or select a list, such as `g.standard(['examine', 'take', 'drop'])`. Use `g.standard(['look'], { turns: 1 })` to charge for LOOK. Leave a verb out of the list to register your own version. Check the [standard aliases](commands.md#commands-and-aliases) for conflicts.

- LOOK, EXAMINE and INVENTORY cost zero by default. GO, TAKE, DROP and WAIT cost one on success.
- Container games also get PUT. When a lid is defined they get OPEN and CLOSE. PUT requires a carried item and IN or INTO.
- In a custom handler, return `g.take(noun)`, `g.drop(noun)`, `g.examine(noun)` or `g.go(action)` to reuse that operation. The enclosing verb sets the timing.

With standard LOOK and EXAMINE enabled, the parser turns `LOOK KEY` into an EXAMINE action. For an explicit LOOK, the engine sends a location reply to the story. Standard TAKE checks that the named object is in scope, within reach, portable and not already held. On success it places the object at `carried` and names it in the reply, such as “I got the brass key.” A trailing status in parentheses stays in the inventory label. DROP requires direct possession and returns the object to the location. See [restricting TAKE](typescript-actions.md#choose-your-verbs). EXAMINE uses the object's description or a generic reply. INVENTORY lists directly carried and accessible packed items separately. WAIT advances the clock.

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
| `g.locationId`, `g.location`, `g.locations[id]` | The player’s location ID, its record and any location by ID. Update `g.location.description` to change what LOOK prints. |
| `g.exits`, `g.exit(id, locationId?)` | Visible exits here, or a declared exit by ID, including a hidden one. Omit the second argument to use the current location. Use `g.exit('east').hidden = false` to reveal it. An unknown exit throws. |
| `g.move(locationId, action?)` | Scripted travel without an exit. Pass the current action to preserve its verb for hooks. Otherwise the event receives `{verb:"go"}`. Block it in `leave`. The player has already moved by `enter`. Check the boolean result before applying follow-up effects. Supply your own arrival text. |
| `g.objects[id]`, `g.place(id, at)` | Read an object or move it to a location ID, `'carried'`, `'nowhere'` or `'in:chest'`. |
| `g.held(id)`, `g.here(id)`, `g.inScope(id)` | Check [possession, presence or scope](world.md#placement-visibility-and-reach). Only the last is a visibility check. |
| `g.distant(id)` | Truthy if this object or its container is out of reach. |
| `g.inventory`, `g.visibleObjects`, `g.carriedContents` | Visible items carried directly, at this location or accessible in carried containers. |
| `g.inside(id, box)`, `g.contents(box)` | Check placement or read all contents, even when hidden. |
| `g.showLocation('reply')` | Add the current description, visible objects and exits to the reply. Standard LOOK already does this. |
| `g.turn`, `g.random(n)` | Completed turns and an integer from 0 through `n - 1`. Pass an integer from 1 through 4,294,967,296. Saves and Undo preserve the random sequence. |
| `g.data.score`, `g.data.objective` | Set an integer score or text objective. Both appear in the player view. Shells show the score at the ending. Include essential goals in the prose. |

For a custom host, read the public scene with `session.getPlayerView()`. [Parse input and display replies](hosting.md#the-host-interface) in the host. The game handles actions and events.

See [testing](testing.md) for walkthroughs, [the host interface](hosting.md) for sessions and [TypeScript actions and events](typescript-actions.md) for worked examples.
