# Write a Classic adventure in TypeScript

Use TypeScript for custom behavior, formulas or simulations. For a standalone data file, see [Write a game in JSON](json-rules.md). The same hosts and tests support both formats.

Start with one place, a goal and one reason the player cannot reach it yet. Get the smallest version working in a terminal. Then add alternative solutions, descriptions and complications.

This guide adapts the [AI Adventure Classic introduction](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e/authoring/classic/README.md) to TypeScript. A game runs using the exported definition. The text comes directly from your adventure and the kit.

## Install a local build

Use Node.js 24 or newer. In the kit checkout, run `npm ci` and `npm pack`. The latter builds a tarball. In a new, empty author folder, use the path to that file. The commands below assume a checkout at `C:/classic-adventure-kit`.

```sh
npm init -y
npm pkg set type=module
npm install C:/classic-adventure-kit/classic-adventure-kit-0.1.0.tgz
node -e "require('node:fs').cpSync('node_modules/classic-adventure-kit/examples/orchard','orchard',{recursive:true})"
npx cak play orchard/game.ts
npx cak play orchard/game.ts --ansi
npx cak test orchard/game.ts
node --test orchard/game.test.ts
```

Copy the example into your own folder before editing it. Node's built-in TypeScript support runs erasable syntax in your local files. Use `import type` for type-only imports, and include `.ts` on relative TypeScript imports. Node executes your code without checking types. For type checking, install `typescript` and `@types/node` as development dependencies and run `npx tsc --ignoreConfig --noEmit --strict --target es2023 --module nodenext --allowImportingTsExtensions orchard/game.ts`.

To pipe a complete game from PowerShell, use the following command.

```powershell
"open gate", "get key", "east", "south" | npx cak p orchard/game.ts
```

In a POSIX shell use `printf 'open gate\nget key\neast\nsouth\n' | npx cak p orchard/game.ts`. Piped play skips the title keypress. To select a save directory, add `--saves ./my-saves`. Otherwise both shells share the user's `.classic-adventure-kit/saves` directory.

## Make one change

In [The Orchard](../examples/orchard/game.ts), try `TAKE KEY`. You can identify the key through the bars, but the gate prevents you from taking it. `EXAMINE KEY` still works. Change the refusal to suggest the latch. Run the walkthrough again. If the assertion fails, decide whether the new line still tells the player why the attempt failed.

Then give the key another name. Add `aliases: ['bee key']` to its object and try `OPEN GATE THEN TAKE BEE KEY`. Add a short typed test for the alias. Keep the rest of the puzzle tests independent of wording.

## Start a new game

Save this complete example as `game.ts`. Its portable object starts in the wrong room. Returning it to the house wins.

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
    g.check(a => a.verb === 'go' && a.noun === 'north' &&
      !g.state.doorOpen && 'The door is closed.')
    g.action('open|unlatch', () => {
      g.state.doorOpen = true
      g.location.description = 'An open door leads north.'
      g.say('The latch lifts.')
    }, { check: a => a.noun !== 'door' ? 'Open what?' :
      g.state.doorOpen && 'The door is already open.' })
    g.on('after', () => {
      if (g.room === 'hall' && g.held('parcel'))
        g.end('victory', 'The first raindrop hits the porch.')
    })
  }
})
```

Run `npx cak p game.ts`. Walk through the door without the parcel. Can you get back to it? Test that route before you add rain.

## Give your assistant a brief

> Write a small Classic Adventure Kit game in TypeScript. Start with two rooms and one puzzle. Tell me what the player can see, which clues suggest the solution, and what happens on a plausible wrong attempt. Show me the plan before coding. Keep the solution out of public hints, aliases and parser meanings. After approval, write the game and tests, play both a win and a recovery, then ask a fresh player to try it without the answers.

A human author can use the same brief as a checklist. See [fair puzzles](puzzle-design.md) and [playtesting](testing.md).

## Choose the right building block

| Need | How to do it |
| --- | --- |
| A permanent fixture | Leave `portable` false. It can still have a description and actions. |
| A distant object | Use `distant: true` for something visible but beyond reach. Use `hidden` or `at: 'nowhere'` for something absent. |
| Starting equipment | Use `at: 'carried'`. Call `g.place(id, roomId)` to move it. |
| A barred key | Add a read-only `g.check` returning a refusal or a falsy value. The standard TAKE still moves it. |
| A special action | Register `g.action('ring|chime', handler, options)`. A new handler for a standard name replaces it. |
| A warning | `g.attention(text)` finishes this action and discards the rest of the line. |
| A failed attempt with an effect | Apply the effect, then `g.block(text)`. A turn already started is spent. Use an upfront check for ordinary refusals. |
| A clock | `g.turn` counts completed turns. Use `turnEnd` for elapsed time. A story-specific variable can advance at another rate. |
| A new ending | Set `g.data.score` if needed, then call `g.end('victory', text)` or `g.end('defeat', text)`. |
| A repeatable random event | Use `g.random(6)` for 0 through 5. The sequence survives saving and undo. |

Declare integer and boolean variables in `initial`. Keep changing facts there or in the kit's rooms and objects. Use `g.state`, `g.objects` and `g.rooms` inside each handler so you read the restored world. Use a fresh `id` for a different game. Increase `saveVersion` when a new build cannot continue an older save safely.

The kit saves changes relative to the original rooms and objects. Change `g.location.description` or `g.objects.bell.at` inside a handler. Treat the exported definition and imported setting data as read-only. If you change the starting map, an old save will inherit your new defaults wherever it had no changes. See [compact saves](architecture.md#compact-saves).

### Block a standard action

In `register(g)`, call `g.check` to add a condition to the game's standard checks. The engine passes the resolved action to your function. In [The Orchard](../examples/orchard/game.ts), typing `east` produces `{verb:'go', noun:'east'}`. This condition blocks movement until the gate opens.

```ts
g.check(a => {
  if (a.verb === 'go' && a.noun === 'east' && !g.state.gateOpen)
    return 'The gate is closed.'
})
```

The first check to return a nonempty string supplies the refusal. Otherwise the engine continues checking the action. The check can run again if events intervene, so leave state changes to the handler. In [JSON rules](json-rules.md#actions-and-time), use `actions.go.blockers` for the same purpose.

### Containers

For a hinged box, declare a portable object with `at: 'in:chest'`, the chest itself in a room, and the following two fields on the definition.

```ts
initial: { lidOpen: false },
containers: { chest: { open: 'lidOpen', capacity: 1, accepts: ['ruby'] } },
```

The kit supplies PUT, OPEN and CLOSE. Closing the lid hides the ruby. The contents follow the chest without being counted twice in inventory. `g.contents('chest')` reads the contents for a rule, including hidden items. Check what the player can see before describing them. Omit `open` for an always accessible basket. Use `depositOnly: true` for a receptacle that needs a special recovery action. There is one level of storage.

### Vocabulary and time

The supplied commands include LOOK, EXAMINE, INVENTORY, GO, TAKE, DROP and WAIT. A verb usually costs one turn on success. LOOK, EXAMINE and INVENTORY start free. Set `free: true` for another observation or `timedRefusal: true` for a costly attempt. For example, `g.timing('look', { free: false })` makes looking spend a turn. Reading the host's display stays free.

Set a short public `meaning` in the action options, such as `{meaning: "Offer a carried object to someone."}`. An optional AI parser sees that explanation. Keep the solution and outcome in your handler.

Use `parser: { twoWords: true, threeLetters: true }` for a traditional two-word game. The switches are independent. Use `literal: true` for a code such as `ENTER 0015`, `magic: true` for a spoken verb, or `inventoryOnly: true` to restrict the noun to carried items. `g.phrase` can translate a game-specific expression into an action. Anchor its pattern, keep the translation free of side effects and let the action check all permissions.

For a title picture add `titleArt` with line breaks and ANSI color codes. The plain shell uses the text title. The ANSI shell shows art when it fits. Use F2 to inspect the scene, Page Up and Page Down for the transcript, and the arrow keys to recall and edit commands.
