# Write a Classic adventure in TypeScript

Choose the **TypeScript framework** when you want the flexibility to write your own functions. For example, one function can decide whether a bridge will hold by adding up the weight of everything the player carries. You assign the weights. Classic Adventure Kit tracks which items the player holds and which are inside containers.

You choose which standard verbs to use and write handlers for the rest. If you can list what happens in each situation, [JSON rules](json-rules.md) are another option. Both formats use the same engine, [terminal hosts](terminal.md) and [walkthrough runner](testing.md).

Start with one place, a goal and one reason the player cannot reach it yet. Get the smallest version working in a terminal. Then add alternative solutions, descriptions and complications.

[Install the kit and copy The Orchard](authoring.md#install-a-local-build). Node's built-in TypeScript support runs erasable syntax in your local files. Use `import type` for type-only imports, and include `.ts` on relative TypeScript imports. Node executes your code without checking types. For type checking, install `typescript` and `@types/node` as development dependencies and run `npx tsc --ignoreConfig --noEmit --strict --target es2023 --module nodenext --allowImportingTsExtensions orchard/game.ts`.

## Read a one-room game

[The Midnight Aviary](../examples/aviary/game.ts) uses one action handler for two gates and a clock event for the deadline. Read the entire file, then try EXAMINE GRILLE and OPEN IT WITH THE BRASS KEY. Use [the reference](typescript-reference.md) to look up a call.

In the kit checkout run `npm run play -- examples/aviary/game.ts`. In a separate project copy the installed `examples/aviary` folder as you did for The Orchard and run `npx cak p aviary/game.ts`.

## Make one change

In [The Orchard](../examples/orchard/game.ts), try `TAKE KEY`. You can identify the key through the bars, but the gate prevents you from taking it. `EXAMINE KEY` still works. Change the refusal to suggest the latch. Run the walkthrough again. If the assertion fails, decide whether the new line still tells the player why the attempt failed.

Then give the key another name. Add `aliases: ['bee key']` to its object and try `OPEN GATE THEN TAKE BEE KEY`. Add a short typed test for the alias. Keep the rest of the puzzle tests independent of wording.

## Start a new game

Save The Parcel as `game.ts`. The player must open a door and bring a parcel inside. The OPEN handler checks the door and changes its description. GO checks the route before asking the kit to move the player. The `after` event checks for a win.

```ts
import { defineGame } from 'classic-adventure-kit'

export default defineGame({
  id: 'the-parcel',
  title: 'The Parcel',
  opening: 'Get the parcel indoors before it rains.',
  start: 'porch',
  initial: { doorOpen: false },
  rooms: [
    { id: 'porch', name: 'Porch', description: 'A door leads north.',
      exits: [{ id: 'north', to: 'hall' }] },
    { id: 'hall', name: 'Hall', description: 'It is warm and dry.',
      exits: [{ id: 'south', to: 'porch' }] }
  ],
  objects: [
    { id: 'parcel', name: 'Brown parcel', at: 'porch', portable: true },
    { id: 'door', name: 'Green door', at: 'porch', description: 'The latch lifts.' }
  ],
  register(g) {
    g.standard(['look', 'examine', 'inventory', 'take', 'drop', 'wait'])
    g.action('go|walk', a => {
      if (a.noun === 'north' && !g.state.doorOpen)
        return g.fail('The door is closed.')
      return g.go(a)
    }, { args: 'noun' })
    g.action('open|unlatch', ({noun}) => {
      if (noun !== 'door') return g.fail('Try opening the green door.')
      if (g.state.doorOpen) return g.fail('The door is already open.')
      g.state.doorOpen = true
      g.location.description = 'An open door leads north.'
      return g.ok('The latch lifts.')
    }, { args: 'noun', meaning: 'Open a door or lift its latch.' })
    g.on('after', () => {
      if (g.room === 'hall' && g.held('parcel'))
        return g.win('The first raindrop hits the porch.')
    })
  }
})
```

Run `npx cak p game.ts`. Walk through the door without the parcel. Can you get back to it? Test that route before you add rain.

## Give your assistant a brief

> Write a small Classic Adventure Kit game in TypeScript. Start with two rooms and one puzzle. Tell me what the player can see, which clues suggest the solution, and what happens on a plausible wrong attempt. List the different commands players might use for each move. Show me the plan before coding. Keep the solution out of public hints, aliases and parser meanings. After approval, implement the game and those commands. Test a win and a recovery, then ask a fresh player to try it without the answers.

A human author can use the same brief as a checklist. See [player wording](authoring.md#support-the-words-players-will-try), [fair puzzles](puzzle-design.md) and [playtesting](testing.md).

## Choose the right building block

| Need | How to do it |
| --- | --- |
| A permanent fixture | Leave `portable` false. It can still have a description and actions. |
| A distant object | Use `distant: true` for something visible but beyond reach. Use `hidden` or `at: 'nowhere'` for something absent. |
| Starting equipment | Use `at: 'carried'`. Call `g.place(id, roomId)` to move it. |
| A barred key | Refuse TAKE in the handler until the gate opens, then return `g.take(noun)`. |
| A special action | Register one handler for the verb and all its aliases with `g.action('ring|chime', handler)`. |
| A warning | Return `g.attention(text)` to finish this action and discard the rest of the line. |
| A failed attempt with an effect | Apply the effect, then return `g.fail(text, {turns: 1})` to charge a turn. |
| A clock | Read `g.turn` for completed turns. Use `turnEnd` for elapsed time. |
| A new ending | Set `g.data.score` if needed. Return `g.win(text)`, `g.lose(text)` or `g.quit(text)`. |
| A repeatable random event | Use `g.random(6)` for 0 through 5. The sequence survives saving and undo. |

Declare integer and boolean variables in `initial`. Keep changing facts there or in the kit's rooms and objects. Use `g.state`, `g.objects` and `g.rooms` inside each handler so you read the restored world. Use a fresh `id` for a different game. Increase `saveVersion` when a new build cannot continue an older save safely.

The kit saves changes relative to the original rooms and objects. Change `g.location.description` or `g.objects.bell.at` inside a handler. Treat the exported definition and imported setting data as read-only. If you change the starting map, an old save will inherit your new defaults wherever it had no changes. See [compact saves](architecture.md#compact-saves).

### Choose your verbs

A TypeScript game starts with no verbs. Call `g.standard()` for all applicable standard verbs, or pass a list as in The Parcel. To write your own TAKE, leave it out of that list and register it once. Put the checks, effects and reply together. For example, [The Orchard](../examples/orchard/game.ts) uses the kit to handle portability and inventory after checking the bars.

```ts
g.action('take|get|pick up', ({noun}) => {
  if (noun === 'brass-key' && !g.state.gateOpen)
    return g.fail('You can’t reach through the bars.')
  return g.take(noun)
}, {args: 'noun'})
```

You can also return `g.drop(noun)`, `g.examine(noun)` or `g.go(action)`. Each operation runs directly and returns a result. Use `g.say(text)` for intermediate lines. Return the final result so the kit can apply it once. In [JSON rules](json-rules.md#actions-and-time), use a blocker on the standard action.

### One handler for two gates

Give each verb and object one stable ID. List alternate words once. A verb's first spelling is its ID. An object's ID is independent of its display name. See [how the parser turns words into IDs](authoring.md#how-the-parser-turns-words-into-ids).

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

With containers, `g.standard()` supplies PUT and, when a lid is defined, OPEN and CLOSE. Closing the lid hides the ruby. The contents follow the chest without being counted twice in inventory. `g.contents('chest')` reads the contents for a rule, including hidden items. Check what the player can see before describing them. Omit `open` for an always accessible basket. Use `depositOnly: true` for a receptacle that needs a special recovery action. See the [shared container rules](authoring.md#containers) for capacity, accepted items, custom replies and incompatible options.

### Vocabulary and time

LOOK, EXAMINE and INVENTORY are free in the standard library. GO, TAKE, DROP and WAIT cost one turn on success. Use `g.standard(['look', 'examine'], {turns: 1})` to charge for observations. An optional `args: 'none'` rejects objects, while `args: 'noun'` allows one object. Omit it for actions that accept a target.

Return `g.ok(text)` for success and `g.fail(text)` for a refusal. Success, attention and endings normally cost one turn. Refusals normally cost zero. Override one result with `return g.ok('You listen.', {turns: 0})` or set `turns` on a verb for every resolved attempt. An explicit result cost takes priority. An unresolved name or a clarification costs nothing. An omitted noun can reach your handler.

Use `g.on('after', ...)` for a consequence of a successful action, including free ones. Use `g.on('turnEnd', ...)` for a lamp or deadline. A result with `turns: 3` runs the action once and advances up to three ticks. A timed warning can interrupt the wait. Event handlers may return a result without a cost or finish without returning anything. See [the order of events](architecture.md#from-one-line-to-one-action).

Set a short public `meaning` in the action options, such as `{meaning: "Offer a reachable object to someone."}`. An optional AI parser sees that explanation. Keep the solution and outcome in your handler.

Use `parser: { twoWords: true, threeLetters: true }` for a traditional two-word game. The switches are independent. Use `literal: true` for a code such as `ENTER 0015`, `magic: true` for a spoken verb, or `inventoryOnly: true` to restrict the noun to carried items. `g.phrase` can translate a game-specific expression into an action. Anchor its pattern, keep the translation free of side effects and let the action check all permissions.

See [ANSI controls and title art](terminal.md#ansi-controls-and-title-art) for the optional `titleArt` field and display behavior.
