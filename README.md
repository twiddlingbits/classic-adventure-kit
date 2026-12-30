# Classic Adventure Kit

Classic Adventure Kit is a free, open-source toolkit for writing, testing and playing classic text adventures. You design the adventure. The kit helps you build it reliably with tested code for common tasks like moving between rooms, managing inventory and counting turns.

The kit includes two engines. Choose one for your adventure.

- Choose the **[JSON rules engine](docs/json-rules.md)** when you can list what must be true for each action, what changes and what the player reads.
- Choose the **[TypeScript engine](docs/typescript.md)** when you want the flexibility to write your own functions. Its framework gives you standard actions you can reuse or replace.

Both engines apply your rules one action at a time and track the game state. The **host** handles the user interface. Keeping the engine and host separate lets you change how players interact with the game without rewriting the adventure.

For example, you can play the same adventure in either of the two included [terminal hosts](docs/terminal.md) or [embed it in your own app or website](docs/architecture.md).

The host uses a **command parser** to turn the player’s words into actions the engine can run. For example, the parser recognizes “Pick up the brass key” as the action `TAKE` and identifies the brass key as the object. Both terminal hosts use the kit’s built-in parser and work without an internet connection.

In your own host, you can use an AI model as a **sophisticated natural-language parser**. If the player types “Go back to the lair,” the AI can use recent moves to [work out a route](docs/architecture.md#plan-several-actions-in-the-host). The same engine processes each move as if the player had typed it separately.

## Play a game

Start with *The Orchard*, a small sample adventure that lets you try the kit and check your setup. Your goal is to find a brass key and bring it to the beekeeper. There’s no time limit.

With Node.js 24 or newer installed, build the kit from the repository root.

```sh
npm ci
npm run build
```

Play the TypeScript edition in the ANSI terminal.

```sh
npm run play -- examples/orchard/game.ts --ansi
```

Press Enter to begin. Try `EXAMINE GATE` for a clue about how to reach the key. Watch the room and inventory change as you play. Type `HELP` for more commands or `QUIT` to return to the shell.

The Orchard comes in both TypeScript and JSON. Run the same [automated walkthroughs](docs/testing.md) against both editions to check that they behave as expected.

```sh
npm run walk -- examples/orchard --both
```

To try the plain text terminal, play the JSON edition.

```sh
npm run play -- examples/orchard/adventure.json
```

## Command reference

To write your own adventure, create a folder outside the kit repository for your game files and tests. [Install the kit in that folder](docs/authoring.md#install-a-local-build). From there, use `npx` to run the kit’s **`cak`** command.

| Command | What it does |
| --- | --- |
| `npx cak play game.ts` | Play in a scrolling terminal. Accepts piped commands. |
| `npx cak play game.ts --ansi` | Show the title with optional color art and keep the room, exits and inventory above the scrolling story. |
| `npx cak play game.ts --log` | Record a private transcript in either terminal. Use [`/note <comment>`](docs/testing.md#add-a-player-note) to annotate the last command. |
| `npx cak test game.ts` | Check the JSON walkthroughs beside the game. |
| `npx cak test game.ts tests/escape.json` | Run one walkthrough. |
| `npx cak test orchard --both` | Run the same walkthroughs against both formats. |

Use `p` for `play` and `t` for `test`. Substitute `adventure.json` for `game.ts` in either shell or the test runner. See [terminal controls and save slots](docs/terminal.md).

Separate commands with `THEN`. Use `UNDO` to reverse a whole line. Save with `SAVE morning` and continue in either shell with `LOAD morning`.

## Write an adventure

You can write and test your adventure yourself or ask an AI coding assistant to help. Start with the [shared authoring guide](docs/authoring.md) to choose a format and see how the parser turns words into object IDs.

For a complete one-room TypeScript game, start with [The Midnight Aviary](examples/aviary/game.ts). Run it from the repository root.

```sh
npm run play -- examples/aviary/game.ts
```

To compare both formats, try The Orchard. Its [JSON rules](examples/orchard/adventure.json) and [TypeScript source](examples/orchard/game.ts) share one [set of walkthroughs](examples/orchard/tests). Choose one format for your own game.

- Look up operations and results in the [TypeScript reference](docs/typescript-reference.md).
- [Design puzzles](docs/puzzle-design.md) and [test the adventure](docs/testing.md).
- [Record and review playtests](docs/testing.md#record-a-playtest) with human or AI players.

The source checkout includes 13 additional games under `games/`. Try *Paper Moon* for a theater puzzle with two solutions.

```sh
npm run play -- games/paper-moon/game.ts --ansi
```

Only load games whose code you trust. A TypeScript game has the permissions of the process running it.

## Test the kit

Run these commands from the repository root.

| Command | What it checks |
| --- | --- |
| `npm test` | The full offline test suite |
| `npm run test:package` | Installation and examples from the packed package |
| `npm run test:browser` | Browser play in a local copy of Chrome |
