---
title: Write a Classic adventure
description: Create a text adventure with Classic Adventure Kit. Try The Orchard, choose JSON or TypeScript and make your first change to a working game.
---

# Write a Classic adventure

Classic Adventure Kit lets you write a text adventure in JSON or TypeScript. You design the world, write the clues and decide what happens. Many games work equally well in either format, so choose the way you prefer to write. TypeScript gives you the flexibility of a full programming language.

Your first game is *The Orchard*. A storm is coming. Mrs Finch needs her tools to fix a damaged hive, but she’s lost the key to the shed. You’ll play the opening, change a clue and check that the puzzle still works. You can do this yourself or ask a coding assistant to help.

Updating an existing project? See [the changes since 0.5](hosting.md#upgrade-an-existing-game-or-host).

## Choose JSON or TypeScript

The gate in *The Orchard* opens the same way in both editions. In **JSON**, you can read the puzzle as a list of conditions and outcomes. In **TypeScript**, you can follow a function from the first check to the final reply.

The kit includes both [JSON](../examples/orchard/adventure.cak.json) and [TypeScript](../examples/orchard/game.cak.ts) copies of *The Orchard*. Pick **one** to follow along.

| Decision | JSON rules | TypeScript framework |
| --- | --- | --- |
| A good fit when… | You like seeing all the possible outcomes in a list. | You prefer writing functions or need to calculate an outcome. |
| File to edit | `adventure.cak.json` | `game.cak.ts` |
| How the gate works | An effect reveals the east exit when the gate opens. | The OPEN handler makes the east exit visible. |
| What to learn first | Objects, lists and a few rule fields. | Functions, conditions and return values. |

The same engine moves the player, tracks inventory and counts turns. You can play either edition offline. Each keeps its own saves. A coding assistant can help you write and test the game. During play, the terminal parser turns words into actions and your rules decide what happens.

## Install the kit

Use Node.js 24 or newer. Start in the folder where you want to keep your adventures. If you’ve already created `orchard`, open it and skip to [choosing an edition](#choose-an-edition-to-play).

To have a coding assistant set up the game, give it this prompt.

```text
Run npx -y classic-adventure-kit create orchard. Follow AGENTS.md in the new folder. Ask me to choose JSON or TypeScript, then start the game in an ANSI terminal.
```

To do the same setup yourself, run these commands in a terminal.

```sh
npx -y classic-adventure-kit create orchard
cd orchard
```

`create` uses the new folder name as the game ID in both editions. It refuses to overwrite an existing folder. For your own adventure, choose a name of 1–40 characters starting with a lowercase letter. Use lowercase letters, digits and hyphens. Avoid `constructor` and reserved Windows names such as `con`.

The new folder is a private npm project. It contains both editable games, shared walkthroughs in `tests/`, a TypeScript test in `game.test.ts`, instructions for your assistant in `AGENTS.md` and a `.gitignore` file. The project installs the exact version of the kit that created it. If installation stopped before it finished, run `npm install` inside the new folder.

## Choose an edition to play

Run the remaining commands from inside `orchard`. Choose the command for your edition.

**JSON**

```sh
npx cak play --json --ansi
```

**TypeScript**

```sh
npx cak play --typescript --ansi
```

Press Enter at the title screen. Leave off `--ansi` for [scrolling text](terminal.md). With no edition specified, `npx cak play` opens `adventure.cak.json`. Select `--typescript` to run `game.cak.ts` after reviewing it and its imports.

Run `npx cak --help` to see the commands or `npx cak guide` to find this guide in your local installation.

## Play the opening

Try these commands one at a time. Watch the location and inventory as you play.

| Type | What to look for |
| --- | --- |
| `EXA FOU` | The parser accepts an abbreviation for EXAMINE FOUNTAIN. Watch the sparrow. |
| `GO GATE` | The latch keeps you in the courtyard. |
| `EXAMINE GATE` | A brass latch holds the gate shut. |
| `LIFT LATCH` | The gate opens and the courtyard description changes. |
| `EAST` | You can now reach the orchard. |
| `EXAMINE HIVE` | The game asks which one. Answer `WHITE`, then try `EXAMINE RED`. |
| `OPEN LID` | Both hives have lids. Answer `WHITE` to see what holds that one in place. |

*The Orchard* enables [three-letter matching](commands.md#traditional-input-limits). You can also use full words and longer commands such as `GO THROUGH THE GATE`. If you want to solve the mystery yourself, play on before reading the tutorials.

Type `QUIT` to leave the terminal game. Now change the gate’s description in the edition you chose.

- **[Write in JSON](json-rules.md)** to edit a description and add a new name for the key.
- **[Write in TypeScript](typescript.md)** to make the same changes and follow the TAKE handler.

Each tutorial ends with a trip to the beekeeper and a command to test your work. You only need one tutorial.

## Check your changes

After an edit, check that the game loads and runs its opening. Then [replay the walkthroughs](testing.md) to check that the puzzles still work.

| Edition | Check the opening | Run the walkthroughs |
| --- | --- | --- |
| JSON | `npx cak check --json` | `npx cak test --json` |
| TypeScript | `npx cak check --typescript` | `npx cak test --typescript` |
| Both, if you’ve made matching edits | `npx cak check --both` | `npx cak test --both` |

## Explore the kit

| I want to… | Read |
| --- | --- |
| Start a game from scratch | [Write your own adventure in JSON](json-game.md) · [Write your own adventure in TypeScript](typescript-game.md) |
| Design a new puzzle | [Locations, objects and time](world.md) · [Player commands](commands.md) · [Fair puzzles](puzzle-design.md) |
| Look up a field or function | [JSON reference](json-reference.md) · [TypeScript reference](typescript-reference.md) |
| Find out where players get stuck | [Automated walkthroughs](testing.md) · [Playtesting](playtesting.md) |
| Let players start a game with `npx` | [Publish a terminal game on npm](terminal.md#publish-a-terminal-game-on-npm) |
| Build a different interface | [Embed a game](hosting.md) · [Sessions and saves](sessions.md) · [Engine architecture](architecture.md) |

## Share your game on Take a Lantern

Playtest your game before you submit it. In the `lantern-games` repository, open one pull request with a complete folder named after your game ID followed by `-classic`.

- Include `listing.json` and `cover.webp`. Use `the-hollow-that-answers-classic/` as an example.
- Set the required `updated` field in `listing.json` to the last time you changed the game itself. Use the most precise date you can verify, in `YYYY-MM-DD`, `YYYY-MM` or `YYYY` format. For example, use `"updated": "2026-05"` if you know the month but not the day. Moving or repackaging the game leaves this date unchanged.
- The current Classic listing uses `classic-adventure-kit/engine` and `adventure.cak.json`. You can include the matching `game.cak.ts` and its local helpers for review and testing. Only JSON ships in the data package. A TypeScript-only release needs a separately approved engine export.
- If you have [walkthroughs](testing.md), include them as `tests/*.json`. Both editions should pass the same tests. If you submit without walkthroughs, maintainers add them before publication.

Leave `AGENTS.md`, `.gitignore`, `game.test.ts`, `package.json`, `package-lock.json` and `node_modules/` in your project. Keep saves, private playtest logs and credentials out of the submission.

## Build the kit locally

In the kit checkout, run `npm ci` and `npm run test:package` to build the package and try the printed examples in a temporary project. To use the build in an existing project, run `npm pack` in the checkout, then run `npm install` in your project with the path to the resulting `.tgz` file.
