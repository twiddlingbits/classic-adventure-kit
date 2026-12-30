# Classic Adventure Kit

Classic Adventure Kit is a free, open-source toolkit for writing, testing and playing classic text adventures. You design the adventure. The kit helps you build it reliably with tested code for common tasks like moving between rooms, managing inventory and counting turns.

The kit gives you two ways to write your game — JSON rules or TypeScript functions. Many adventures work equally well in either format. Choose the way you prefer to write.

- With **[JSON rules](docs/json-rules.md)**, list what must be true for each action, what changes and what the player reads.
- With the **[TypeScript framework](docs/typescript.md)**, write functions to handle actions. You have the power and flexibility of a full programming language for calculations, branching and reusable puzzle logic.

Play Classic adventures built with this toolkit on [Take a Lantern](https://www.takealantern.com/#classic-shelf). See how we wrote *The Hollow That Answers* in [JSON](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/the-hollow-that-answers-classic/adventure.json) and [TypeScript](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/the-hollow-that-answers-classic/game.ts).

Both formats use the same engine. It applies your rules one action at a time and tracks the game state. The **host** handles the user interface. Keeping the engine and host separate lets you change how players interact with the game without rewriting the adventure. You can play it in either of the two included [terminal hosts](docs/terminal.md) or [embed it in your own app or website](docs/hosting.md).

The host uses a **command parser** to turn the player’s words into actions the engine can run. For example, the parser recognizes “Pick up the brass key” as the action `TAKE` and identifies the brass key as the object. Both terminal hosts use the kit’s built-in parser and work without an internet connection.

In your own host, you can use an AI model as a **sophisticated natural-language parser**. If the player types “Go back to the lair,” the AI can use recent moves to [work out a route](docs/hosting.md#plan-several-actions-in-the-host). The same engine processes each move as if the player had typed it separately.

Our sister project, [AI Adventure Kit](https://github.com/twiddlingbits/ai-adventure-kit), lets you build games with the **Thinking engine**, where an AI Game Master uses your plain-English adventure module to decide what happens.

## Play a game

The kit includes one adventure, *The Orchard*, in both JSON and TypeScript. Both editions use the same walkthroughs. You can play it, change the rules and test your changes as you follow the guides.

A storm is coming. Find the key to Mrs Finch’s tool shed and help her mend the damaged hive. Take your time. Try [three-letter commands](docs/commands.md#traditional-input-limits) like `EXA FOU` or write in full.

With Node.js 24 or newer, open an empty folder outside any existing npm project. Run these two commands to play the included JSON edition.

```sh
npm install classic-adventure-kit
npx cak play node_modules/classic-adventure-kit/examples/orchard/adventure.json --ansi
```

Press **Enter** to begin. Try `EXAMINE GATE` for a clue. Type `HELP` for more commands or `QUIT` to return to the shell. Omit `--ansi` for a plain scrolling terminal.

To change the game, [make an editable copy](docs/authoring.md#install-the-kit). The guide shows how to play either edition and run the same [walkthroughs](docs/testing.md) against both.

### From the source repository

If you cloned the [repository](https://github.com/twiddlingbits/classic-adventure-kit), run these commands from its root to play the TypeScript edition.

```sh
npm ci
npm run build
npm run play -- examples/orchard/game.ts --ansi
```

To test both editions and play the JSON edition in the plain terminal, run these commands after quitting the game.

```sh
npm run walk -- examples/orchard --both
npm run play -- examples/orchard/adventure.json
```

## Command reference

Run these commands in the folder where you installed the kit. Replace `game.ts` with the path to your game.

| Command | What it does |
| --- | --- |
| `npx cak play game.ts` | Play in a scrolling terminal or pipe in commands. |
| `npx cak play game.ts --ansi` | Keep the room, exits and inventory above the story. |
| `npx cak play game.ts --log` | Record a private transcript. Add [notes](docs/playtesting.md#add-a-player-note) with `/note`. |
| `npx cak test game.ts` | Check the JSON walkthroughs beside the game. |
| `npx cak test game.ts tests/escape.json` | Run one walkthrough. |
| `npx cak test orchard --both` | Test both editions after [copying The Orchard](docs/authoring.md#install-the-kit). |

Use `p` for `play` and `t` for `test`. For a JSON game, substitute `adventure.json` for `game.ts`.

In [either terminal](docs/terminal.md), enter one command per line. Use `UNDO` to reverse the last change. Save with `SAVE morning` and resume with `LOAD morning`.

## Write an adventure

[Start with The Orchard](docs/authoring.md). Change a clue, teach the game a new name for the key and check that you can still win. Work on your own or ask a coding assistant to help.

| Choose one format | First edit | Follow an action | Write your own adventure | Look up details |
| --- | --- | --- | --- | --- |
| JSON | [Write in JSON](docs/json-rules.md) | [Actions and events](docs/json-actions.md) | [Build the Orchard opening](docs/json-game.md) | [JSON reference](docs/json-reference.md) |
| TypeScript | [Write in TypeScript](docs/typescript.md) | [Actions and events](docs/typescript-actions.md) | [Build the Orchard opening](docs/typescript-game.md) | [TypeScript reference](docs/typescript-reference.md) |

- Design [rooms, objects and time](docs/world.md), [player commands](docs/commands.md) and [fair puzzles](docs/puzzle-design.md).
- [Play in a terminal](docs/terminal.md), [test the adventure](docs/testing.md) and [review playtests](docs/playtesting.md).
- [Build a host](docs/hosting.md), [save sessions](docs/sessions.md) or [explore the engine](docs/architecture.md).

Only load games whose code you trust. A TypeScript game has the permissions of the process running it.

## Share your adventure

To publish on [Take a Lantern](https://www.takealantern.com/), follow the catalog’s [submission checklist](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/docs/contributing.md). Open one pull request with the whole game folder. Include `listing.json`, `cover.webp` and your JSON or TypeScript game files. If you have walkthroughs, include them in `tests/`.

## Test the kit

See [what each game tests](https://github.com/twiddlingbits/classic-adventure-kit/blob/main/docs/ports.md) to find a walkthrough for a particular feature. Run these commands from the repository root.

| Command | What it checks |
| --- | --- |
| `npm test` | The kit, its examples, local games and their historical comparisons |
| `npm run test:catalog` | Every listed Classic game in the reviewed catalog, in each available format |
| `npm run test:all` | Both sets of games, all historical comparisons, coverage and message reports |
| `npm run test:package` | Installation and examples from the packed package |
| `npm run test:browser` | Browser play in a local copy of Chrome |

For catalog checks, put a reviewed [Take a Lantern Catalog](https://github.com/twiddlingbits/take-a-lantern-catalog) checkout at `../take-a-lantern-catalog` or set `AI_ADVENTURE_CATALOG` to its directory. These checks execute the catalog’s TypeScript games with this checkout’s kit. The tutorials and `npm test` work with the kit alone.
