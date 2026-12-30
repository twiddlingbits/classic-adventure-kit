# Classic Adventure Kit

Classic Adventure Kit is a free, open-source toolkit for writing, testing and playing classic text adventures. You design the world, write the story and decide how the game responds. You can work on your own or ask an AI coding assistant to help you build and test it.

Choose **[JSON rules](docs/json-rules.md)** when you can list what happens in each situation. Choose the **[TypeScript framework](docs/typescript.md)** when you want the flexibility to write your own functions. Both formats share a game engine that processes actions, moves the player between rooms, tracks inventory and counts turns.

The **host** handles the user interface. The two [terminal hosts](docs/terminal.md) use the kit’s built-in command parser, so you can play without an internet connection. Run [automated walkthroughs](docs/testing.md) to catch mistakes as you make changes.

You can also [embed the same adventure](docs/architecture.md) in a browser or a Node.js app. Your host can use the built-in parser, supply its own or ask an AI model to interpret unfamiliar wording. The engine applies your rules one action at a time.

## Play a game

Use Node.js 24 or newer. From the repository root, build the kit, play *The Orchard* in each format and run the same walkthroughs against both. Type `QUIT` to leave each game.

```sh
npm ci
npm run build
npm run play -- examples/orchard/game.ts --ansi
npm run play -- examples/orchard/adventure.json
npm run walk -- examples/orchard --both
```

For a separate author workspace, [install the local package](docs/authoring.md#install-a-local-build). Its command is **`cak`**.

| Command | What it does |
| --- | --- |
| `cak play game.ts` or `cak p game.ts` | Play in a scrolling terminal. Accepts piped commands. |
| `cak play game.ts --ansi` | Show the title with optional color art and keep the room, exits and inventory above the scrolling story. |
| `cak play game.ts --log` | Record a private transcript in either terminal. Use [`/note <comment>`](docs/testing.md#add-a-player-note) to annotate the last command. |
| `cak test game.ts` or `cak t game.ts` | Check the JSON walkthroughs beside the game. |
| `cak test game.ts tests/escape.json` | Run one walkthrough. |
| `cak test orchard --both` | Run the same walkthroughs against both formats. |

Substitute `adventure.json` for `game.ts` in either shell or the test runner. See [terminal controls and save slots](docs/terminal.md).

Try `LOOK`, `EXAMINE GATE`, `INVENTORY` and `HELP`. Separate commands with `THEN`. Use `UNDO` to reverse a whole line. Save with `SAVE morning` and continue in either shell with `LOAD morning`. Type `QUIT` to leave.

## Write an adventure

Start with the [shared authoring guide](docs/authoring.md) to choose a format and see how the parser turns words into object IDs.

For a complete one-room TypeScript game, start with [The Midnight Aviary](examples/aviary/game.ts). Play with `npm run play -- examples/aviary/game.ts` from the checkout. See the [TypeScript reference](docs/typescript-reference.md) for operations and results.

To compare both formats, try The Orchard. Its [JSON rules](examples/orchard/adventure.json) and [TypeScript source](examples/orchard/game.ts) share one [set of walkthroughs](examples/orchard/tests). Choose one format for your own game.

- [Design puzzles](docs/puzzle-design.md) and [test the adventure](docs/testing.md).
- [Record and review playtests](docs/testing.md#record-a-playtest) with human or AI players.

The source checkout includes 13 additional games under `games/`. Try `npm run play -- games/paper-moon/game.ts --ansi` for a theater puzzle with two solutions. Run `npm test` for the full offline suite, `npm run test:package` for the packed installation and `npm run test:browser` for a local Chrome check.

Only load games whose code you trust. A TypeScript game has the permissions of the process running it.

## Credits

See the [MIT license](LICENSE). The source checkout records game origins and comparison notes in `docs/ports.md`.
