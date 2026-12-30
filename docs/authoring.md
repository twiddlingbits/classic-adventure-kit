# Write a Classic adventure

Classic Adventure Kit lets you write a text adventure in JSON or TypeScript. You design the world, write the clues and decide what happens. Many games work equally well in either format, so choose the way you prefer to write. TypeScript gives you the flexibility of a full programming language.

Your first game is *The Orchard*. A storm is coming. Mrs Finch needs her tools to fix a damaged hive, but she’s lost the key to the shed. You’ll play the opening, change a clue and check that the puzzle still works. You can do this yourself or ask a coding assistant to help.

## Choose JSON or TypeScript

The gate in *The Orchard* opens the same way in both editions. In **JSON**, you can read the puzzle as a list of conditions and outcomes. In **TypeScript**, you can follow a function from the first check to the final reply.

The kit includes both [JSON](../examples/orchard/adventure.json) and [TypeScript](../examples/orchard/game.ts) copies of *The Orchard*. Pick **one** to follow along.

| Decision | JSON rules | TypeScript framework |
| --- | --- | --- |
| A good fit when… | You like seeing all the possible outcomes in a list. | You prefer writing functions or need to calculate an outcome. |
| File to edit | `orchard/adventure.json` | `orchard/game.ts` |
| How the gate works | An effect reveals the east exit when the gate opens. | The OPEN handler makes the east exit visible. |
| What to learn first | Objects, lists and a few rule fields. | Functions, conditions and return values. |

The same engine moves the player, tracks inventory and counts turns. You can play either edition offline. Each keeps its own saves. A coding assistant can help you write and test the game. During play, the terminal parser turns words into actions and your rules decide what happens.

## Install the kit

Use Node.js 24 or newer. Open a terminal in a new, empty folder. Run these commands once to install the kit and copy the example. Keep your edits in `orchard/`. Copying it again can overwrite your changes.

```sh
npm init -y
npm pkg set type=module
npm install classic-adventure-kit
node -e "require('node:fs').cpSync('node_modules/classic-adventure-kit/examples/orchard','orchard',{recursive:true})"
```

Choose the command for your edition.

**JSON**

```sh
npx cak play orchard/adventure.json --ansi
```

**TypeScript**

```sh
npx cak play orchard/game.ts --ansi
```

Press Enter at the title screen. If you prefer scrolling text, leave off `--ansi`. You can find the [terminal controls and save commands](terminal.md) whenever you need them.

## Play the opening

Try these commands one at a time. Watch the room and inventory as you play.

| Type | What to look for |
| --- | --- |
| `EXA FOU` | The parser accepts an abbreviation for EXAMINE FOUNTAIN. Watch the sparrow. |
| `GO GATE` | The latch keeps you in the courtyard. |
| `EXAMINE GATE` | A brass latch holds the gate shut. |
| `LIFT LATCH` | The gate opens and the courtyard description changes. |
| `EAST` | You can now reach the orchard. |
| `EXAMINE HIVE` | The game asks which one. Answer `WHITE`, then try `EXAMINE RED`. |

*The Orchard* enables [three-letter matching](commands.md#traditional-input-limits). You can also use full words and longer commands such as `GO THROUGH THE GATE`. If you want to solve the mystery yourself, play on before reading the tutorials.

Type `QUIT` to leave the terminal game. Now change the gate’s description in the edition you chose.

- **[Write in JSON](json-rules.md)** to edit a description and add a new name for the key.
- **[Write in TypeScript](typescript.md)** to make the same changes and follow the TAKE handler.

Each tutorial ends with a trip to the beekeeper and a command to test your work. You only need one tutorial.

## Explore the kit

| I want to… | Read |
| --- | --- |
| Start a game from scratch | [Write your own adventure in JSON](json-game.md) · [Write your own adventure in TypeScript](typescript-game.md) |
| Design a new puzzle | [Rooms, objects and time](world.md) · [Player commands](commands.md) · [Fair puzzles](puzzle-design.md) |
| Look up a field or function | [JSON reference](json-reference.md) · [TypeScript reference](typescript-reference.md) |
| Find out where players get stuck | [Automated walkthroughs](testing.md) · [Playtesting](playtesting.md) |
| Build a different interface | [Embed a game](hosting.md) · [Sessions and saves](sessions.md) · [Engine architecture](architecture.md) |

## Share your game on Take a Lantern

Playtest your game before you submit it. Follow the catalog’s [submission checklist](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/docs/contributing.md) and open one pull request with a complete folder named after your game ID followed by `-classic`.

- Include `listing.json` and `cover.webp`.
- For JSON, add `adventure.json`. For TypeScript, add `game.ts` and the local `.ts` files it imports beside it. You can include both editions.
- If you have [walkthroughs](testing.md), include them as `tests/*.json`. Both editions should pass the same tests. If you submit without walkthroughs, maintainers add them before publication.

Keep saves, private playtest logs and credentials out of the folder.

## Build the kit locally

For a local build, run `npm ci` and `npm pack` in the kit checkout. Substitute the path to the resulting `.tgz` file for the package name in the install command.
