# Classic Adventure Kit

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures. Write puzzles as **JSON rules** or **TypeScript functions**. The kit handles commands, movement, inventory, containers, time, saves and undo.

Both formats run in the included terminals, a browser or a Node.js server. The parser works offline. A host can also use an AI model as a sophisticated natural-language parser for unfamiliar phrasing. Your game decides what happens and what the player reads.

## Play a game

Use Node.js 24 or newer. In a checkout, run these commands from the repository root.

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
| `cak play game.ts --ansi` | Keep the room and inventory on screen while you play. |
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

- [Write a JSON game](docs/json-rules.md) for puzzles with conditions, actions and consequences.
- [Write a TypeScript game](docs/typescript.md) for custom mechanics or simulations.
- [Design puzzles](docs/puzzle-design.md) and [test the adventure](docs/testing.md).
- [Record and review playtests](docs/testing.md#record-a-playtest) with human or AI players.
- [Write a host](docs/architecture.md) that runs either format.

The source checkout includes 13 additional games under `games/`. Try `npm run play -- games/paper-moon/game.ts --ansi` for a theater puzzle with two solutions. Run `npm test` for the full offline suite, `npm run test:package` for the packed installation and `npm run test:browser` for a local Chrome check.

Only load games whose code you trust. A TypeScript game has the permissions of the process running it.

## Credits

See the [MIT license](LICENSE). The source checkout records game origins and comparison notes in `docs/ports.md`.
