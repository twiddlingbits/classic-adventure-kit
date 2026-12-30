# TypeScript actions and events

Open `orchard/game.ts` from [your first edit](typescript.md). Inside `register(g)`, each **handler** is a function that answers a command. An **event** lets you respond to what happened, however the player made it happen.

## Follow LIFT LATCH

1. Find the east exit in the courtyard. It starts with `hidden: true`. Try EAST before and after opening the gate.
2. Find the action beginning `open|pull|push`. OPEN, LIFT, UNLATCH and UNLOCK all reach this function. The [three-letter parser](commands.md#traditional-input-limits) can accept `UNL` because the handler uses the noun to decide which object to open.
3. Read the gate branch. It refuses an extra tool or an already open gate. Otherwise it sets `g.state.gateOpen`, reveals the exit with `g.exit('east').hidden = false`, updates the room and gate, then returns `g.ok(…)`.

## Reuse a function

`TAKE ROOF` and `GET ROOF` reach the TAKE handler. `LIFT ROOF` reaches OPEN, and `LOOK UNDER ROOF` reaches SEARCH. All three handlers call `liftRoof()`. The pinned ribbon tells the function the roof hasn’t been lifted yet. It removes the ribbon clue, reveals the key and leaves the roof in the orchard.

Try `TAKE ROOF THEN GET KEY`. Only the key goes into your inventory. A second lift leaves the key wherever you put it. Once Mrs Finch is holding the roof, the same commands tell you so.

## Recognize a win

Follow `g.on('after', …)`. Examining the fountain can set the sparrow in motion. Waiting in the orchard triggers a random sound. Reaching Mrs Finch gives the player a chance to talk. Giving her the key or opening the shed puts a hammer in your hand and moves her to the red hive. Go north and try `FIX ROOF`. The `repair` function checks the object and tool before calling `g.win(…)`.

Try reaching the path without the key and walking back for it. Run `npx cak test orchard/game.ts` to check the original routes.

## Check your types

Node's built-in TypeScript support runs erasable syntax in your local files. Use `import type` for type-only imports, and include `.ts` on relative TypeScript imports. Node executes your code without checking types. For type checking, install `typescript` and `@types/node` as development dependencies and run `npx tsc --ignoreConfig --noEmit --strict --target es2023 --module nodenext --allowImportingTsExtensions orchard/game.ts`.

## Choose the right building block

| Need | How to do it |
| --- | --- |
| A permanent fixture | Leave `portable` false. It can still have a description and actions. |
| A distant object | Use `distant: true` for something visible but beyond reach. Use `hidden` or `at: 'nowhere'` for something absent. |
| Starting equipment | Use `at: 'carried'`. Call `g.place(id, roomId)` to move it. |
| A fixed object | Give TAKE a specific reply for a hive, then let `g.take(noun)` handle portable items. |
| A special action | Register one handler for the verb and all its aliases with `g.action('ring\|chime', handler)`. |
| A warning | Return `g.attention(text)` to finish this action and discard the rest of the line. |
| A failed attempt with an effect | Apply the effect, then return `g.fail(text, {turns: 1})` to charge a turn. |
| A clock | Read `g.turn` for completed turns. Use `turnEnd` for elapsed time. |
| A new ending | Set `g.data.score` if needed. Return `g.win(text)`, `g.lose(text)` or `g.quit(text)`. |
| A repeatable random event | Use `g.random(6)` for 0 through 5. The sequence survives saving and undo. |

Declare integer and boolean variables in `initial`. Keep changing facts there or in the kit's rooms and objects. Use `g.state`, `g.objects` and `g.rooms` inside each handler so you read the restored world. Use a fresh `id` for a different game. Increase `saveVersion` when a new build cannot continue an older save safely.

The kit saves changes relative to the original rooms and objects. Change `g.location.description` or `g.objects.bell.at` inside a handler. Treat the exported definition and imported setting data as read-only. If you change the starting map, an old save will inherit your new defaults wherever it had no changes. See [compact saves](sessions.md#compact-saves).

### Choose your verbs

A TypeScript game starts with no verbs. Call `g.standard()` for all applicable standard verbs, or pass a list as in The Parcel. To write your own TAKE, leave it out of that list and register it once. Put the checks, effects and reply together. For example, [The Orchard](../examples/orchard/game.ts) gives TAKE several special refusals before asking the kit to check reach and portability. Here is a shorter version.

```ts
g.action('take|get|pick up', ({noun}) => {
  if (noun === 'white' || noun === 'red')
    return g.fail('Several thousand bees would like you to reconsider.')
  return g.take(noun)
}, {args: 'noun'})
```

You can also return `g.drop(noun)`, `g.examine(noun)` or `g.go(action)`. Each operation runs directly and returns a result. Use `g.say(text)` for intermediate lines. Return the final result so the kit can apply it once.

### One handler for two gates

[The Midnight Aviary](../examples/aviary/game.ts) uses one action handler for two gates and a clock event for the deadline. Read the entire file, then try EXAMINE GRILLE and OPEN IT WITH THE BRASS KEY. Use [the reference](typescript-reference.md) to look up a call.

In the kit checkout run `npm run play -- examples/aviary/game.ts`. In a separate project copy the installed `examples/aviary` folder as you did for The Orchard and run `npx cak p aviary/game.ts`.

Give each verb and object one stable ID. List alternate words once. A verb's first spelling is its ID. An object's ID is independent of its display name. See [how the parser turns words into IDs](commands.md#how-the-parser-turns-words-into-ids).

| Declaration | ID | Other words the player can use |
| --- | --- | --- |
| `g.action('unlock\|open', handler)` | `unlock` | open |
| `{id:'iron-gate', name:'Iron gate', aliases:['grille'], at:'aviary'}` | `iron-gate` | iron gate, grille, iron grille |
| `{id:'wooden-gate', name:'Wooden gate', at:'aviary'}` | `wooden-gate` | wooden gate |

The parser uses the adjective to choose the object. If both gates are visible, UNLOCK GATE asks which one. After EXAMINE IRON GATE, UNLOCK IT WITH THE BRASS KEY identifies the same gate. The handler sees the ID each time. The host can also submit `{verb:'unlock', noun:'iron-gate', preposition:'with', target:'brass-key'}` directly.

The [complete handler](../examples/aviary/game.ts) uses TypeScript destructuring to give the IDs local names, `({ noun: gate, target: key })`. Both gates share the same checks and opening code. One line chooses the key. The game can rename a gate on screen without breaking its rules.

**Keep `preposition` optional. Read it only when it changes what the action does.** UNLOCK GATE WITH KEY and UNLOCK GATE USING KEY can share the code above. PUT COIN IN BOX and PUT COIN ON BOX describe different placements. The standard PUT accepts IN and INTO. For other relationships, write a handler that checks the preposition.

### Decide what has to be carried

For GIVE or UNLOCK, accept an item within reach, whether it is in the room or in inventory. The player can use a key on the rack in one action. Avoid inserting an automatic TAKE, which could spend an extra turn or change pronoun focus. Require `g.held(id)` or `inventoryOnly: true` only when carrying the item matters to the puzzle. Keep barriers and special restrictions in the game. If the key is behind bars, being visible alone should never make it usable.

### Containers

For a hinged box, declare a portable object with `at: 'in:chest'`, the chest itself in a room, and the following two fields on the definition.

```ts
initial: { lidOpen: false },
containers: { chest: { open: 'lidOpen', capacity: 1, accepts: ['ruby'] } },
```

With containers, `g.standard()` supplies PUT and, when a lid is defined, OPEN and CLOSE. Closing the lid hides the ruby. The contents follow the chest without being counted twice in inventory. `g.contents('chest')` reads the contents for a rule, including hidden items. Check what the player can see before describing them. Omit `open` for an always accessible basket. Use `depositOnly: true` for a receptacle that needs a special recovery action. See the [shared container rules](world.md#containers) for capacity, accepted items, custom replies and incompatible options.

### Vocabulary and time

LOOK, EXAMINE and INVENTORY are free in the standard library. GO, TAKE, DROP and WAIT cost one turn on success. Use `g.standard(['look', 'examine'], {turns: 1})` to charge for observations. An optional `args: 'none'` rejects objects, while `args: 'noun'` allows one object. Omit it for actions that accept a target.

Return `g.ok(text)` for success and `g.fail(text)` for a refusal. Success, attention and endings normally cost one turn. Refusals normally cost zero. Override one result with `return g.ok('You listen.', {turns: 0})` or set `turns` on a verb for every resolved attempt. An explicit result cost takes priority. An unresolved name or a clarification costs nothing. An omitted noun can reach your handler.

Use `g.on('after', ...)` for a consequence of a successful action, including free ones. Use `g.on('turnEnd', ...)` for a lamp or deadline. A result with `turns: 3` runs the action once and advances up to three ticks. A timed warning can interrupt the wait. Event handlers may return a result without a cost or finish without returning anything. See [the order of events](architecture.md#from-one-line-to-one-action).

Set a short public `meaning` in the action options, such as `{meaning: "Offer a reachable object to someone."}`. An optional AI parser sees that explanation. Keep the solution and outcome in your handler.

Use `parser: { twoWords: true, threeLetters: true }` for a traditional two-word game. The switches are independent. Use `literal: true` for a code such as `ENTER 0015`, `magic: true` for a spoken verb, or `inventoryOnly: true` to restrict the noun to carried items. `g.phrase` can translate a game-specific expression into an action. Anchor its pattern, keep the translation free of side effects and let the action check all permissions.

See [ANSI controls and title art](terminal.md#ansi-controls-and-title-art) for the optional `titleArt` field and display behavior.

Next, [write your own adventure in TypeScript](typescript-game.md). You’ll build a two-room game and test a player’s way back from a mistake.
