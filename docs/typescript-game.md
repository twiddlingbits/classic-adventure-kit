# Write your own adventure in TypeScript

In *The Parcel*, rain is about to fall and a package is sitting on the porch. Can the player get it indoors? You’ll build two rooms, handle a closed door and make sure a player who forgets the parcel can go back for it.

## Set up your project

If you played *The Orchard*, use the folder that contains `orchard/`. You already have the kit. Otherwise, open a terminal in an empty folder with Node.js 24 or newer and run these commands once.

```sh
npm init -y
npm pkg set type=module
npm install classic-adventure-kit
```

Create a folder called `parcel` and a `tests` folder inside it. Keep the terminal in the parent folder, beside `parcel/`, for all the commands below.

## Write the game

Save this as `parcel/game.ts`. The game starts with a map and a single fact that can change, `doorOpen`. In `register(g)` you tell the kit how to use that fact.

```ts
import { defineGame } from 'classic-adventure-kit'

export default defineGame({
  id: 'the-parcel',
  title: 'The Parcel',
  opening: 'Get the parcel indoors before it rains.',
  start: 'porch',
  initial: { doorOpen: false },
  rooms: [
    { id: 'porch', name: 'Porch', description: 'A green door leads north.',
      exits: [{ id: 'north', to: 'hall' }] },
    { id: 'hall', name: 'Hall', description: 'It is warm and dry.',
      exits: [{ id: 'south', to: 'porch' }] }
  ],
  objects: [
    { id: 'parcel', name: 'Brown parcel', at: 'porch', portable: true,
      description: 'The paper is already damp at the corners.' },
    { id: 'door', name: 'Green door', aliases: ['latch', 'door latch'], at: 'porch', description: 'The latch lifts.' }
  ],
  register(g) {
    g.standard(['look', 'examine', 'inventory', 'take', 'drop', 'wait'])
    g.action('go|walk', a => {
      if (a.noun === 'north' && !g.state.doorOpen)
        return g.fail('The door is closed.')
      return g.go(a)
    }, { args: 'noun' })
    g.action('open|unlatch|lift|raise', ({noun}) => {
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

## Play through a mistake

```sh
npx cak play parcel/game.ts
```

Try `NORTH` before opening the door. Then `EXAMINE DOOR`, `LIFT LATCH` and go `NORTH` again. You’re in the hall. Where is the parcel? Go `SOUTH`, `TAKE PARCEL` and go `NORTH` to win. Type `QUIT` to return to the terminal.

### How the functions fit together

- **Leave routine actions to the kit.** The standard TAKE handler checks that the parcel is portable and puts it in the inventory.
- **Handle the exception.** GO refuses a northward move while the door is closed. Every other move goes through `g.go(a)`, including the way back.
- **Change the world.** OPEN checks the noun, sets `g.state.doorOpen` and rewrites the porch description. The door and its latch share one object ID.
- **Check the goal.** The `after` handler needs two facts at once. The player must be in the hall and holding the parcel. The rain adds urgency to the story. This first version has no timer.

## Test the way back

Save this as `parcel/tests/recovery.json`. Checking the first arrival in the hall catches a game that declares victory too early.

```json
{
  "name": "Go back for the forgotten parcel",
  "steps": [
    {"command":"north","expect":{"status":"blocked","location":"porch"}},
    {"command":"lift latch","expect":{"status":"ok","state":{"doorOpen":true}}},
    {"command":"north","expect":{"status":"ok","location":"hall","inventory":[]}},
    {"command":"south","expect":{"status":"ok","location":"porch"}},
    {"command":"take parcel","expect":{"status":"ok","inventory":["parcel"]}},
    {"command":"north","expect":{"outcome":"victory","turn":5}}
  ]
}
```

```sh
npx cak test parcel/game.ts
```

Expect `1/1 walkthroughs passed`. The kit reads `tests/` beside `game.ts`. Six commands took five turns because the first refusal was free.

## Make it yours

Move the scene to a pier and get a wet parcel into a boathouse. Give the game a new `id` and `title`. Change the public names and descriptions first, including the one OPEN writes. Leave the room IDs alone so the test can still follow the route.

For a second puzzle, decide what else needs shelter. Give that object a unique ID, make it portable and update the winning condition. Run the original test. Its final step should now fail. Extend the route to collect both objects before going north and check the new turn count.

Look up [world operations and events](typescript-reference.md) or [write another walkthrough](testing.md#write-a-walkthrough-step).

## Give your assistant a brief

> Write a small Classic Adventure Kit game in TypeScript. Start with two rooms and one puzzle. Tell me what the player can see, which clues suggest the solution, and what happens on a plausible wrong attempt. List the different commands players might use for each move. Show me the plan before coding. Keep the solution out of public hints, aliases and parser meanings. After approval, implement the game and those commands. Test a win and a recovery, then ask a fresh player to try it without the answers.

A human author can use the same brief as a checklist. See [player wording](commands.md#support-the-words-players-will-try), [fair puzzles](puzzle-design.md) and [playtesting](playtesting.md).
