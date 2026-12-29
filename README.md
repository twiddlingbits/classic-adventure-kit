# Classic Adventure Kit

Classic Adventure Kit is a TypeScript library for writing, testing and playing turn-based text adventures. You write the story and decide what happens. The kit handles the parts that recur across games, including movement, inventory, containers, time, ambiguous commands, saves and undo.

A game is one TypeScript entry point. You can play it in either included terminal, use it in a browser or put it behind your own server. The default parser works offline. A host can optionally ask an AI to interpret unfamiliar phrasing. The game code always decides the outcome.

## Play a game

Use Node.js 24 or newer. In a checkout, run these commands from the repository root.

```sh
npm ci
npm run build
npm run play -- examples/orchard/game.ts --ansi
npm run walk -- examples/orchard/game.ts
```

For a separate author workspace, [install the local package](docs/authoring.md#install-a-local-build). Its command is **`cak`**.

| Command | What it does |
| --- | --- |
| `cak play game.ts` or `cak p game.ts` | Play in a scrolling terminal. Accepts piped commands. |
| `cak play game.ts --ansi` | Keep the room and inventory on screen while you play. |
| `cak test game.ts` or `cak t game.ts` | Check the JSON walkthroughs beside the game. |
| `cak test game.ts tests/escape.json` | Run one walkthrough. |

Try `LOOK`, `EXAMINE GATE`, `INVENTORY` and `HELP`. Separate commands with `THEN`. Use `UNDO` to reverse a whole line. Save with `SAVE morning` and continue in either shell with `LOAD morning`. Type `QUIT` to leave.

## Write an adventure

Start with [The Orchard](examples/orchard/game.ts), a complete one-file adventure. Read the [author guide](docs/authoring.md) for your first change, [puzzle design](docs/puzzle-design.md) for clues and pacing, and [testing](docs/testing.md) for structured walkthroughs and blind playtests. The [architecture guide](docs/architecture.md) explains what belongs in a game, the library and a host.

The source checkout includes 13 additional games under `games/`. Try `npm run play -- games/paper-moon/game.ts --ansi` for a theater puzzle with two solutions. Run `npm test` for the full offline suite, `npm run test:package` for the packed installation and `npm run test:browser` for a local Chrome check.

Only load games whose code you trust. A TypeScript game has the permissions of the process running it.

## Credits

The ported games and parts of the writing guides are adapted from [AI Adventure](https://github.com/twiddlingbits/ai-adventure) and its [adventure catalog](https://github.com/twiddlingbits/ai-adventure-catalog). The games use the TypeScript library directly. The older JSON interpreter is only needed to regenerate the original comparison data. [MIT license](LICENSE).
