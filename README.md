# Classic Adventure Kit

Classic Adventure Kit is a free, open-source toolkit for writing, testing and playing classic text adventures. You design the world and its puzzles. When a player types `TAKE THE RUBY`, you decide whether the ruby slips quietly into a pocket or the dragon wakes up.

The built-in parser turns the player’s words into actions. The engine counts turns and tracks where players go, what they carry and what they leave behind. Players can undo a move or save their game for later. You can turn a winning sequence of commands into an automated test.

**Choose how you want to run your game.** Classic Adventure Kit includes two terminal players. You can also use the same adventure in a desktop app or a browser.

- **Plain text (TTY)** — Play at a traditional `>` prompt in your shell, or [pipe in commands and capture the transcript](docs/terminal.md#pipe-commands-into-a-game).
- **ANSI terminal** — Play in a [full-screen terminal](docs/terminal.md) with a title screen and a live room panel above the scrolling story.
- **Publish on npm** — [Share a lightweight ANSI terminal game](docs/terminal.md#publish-a-terminal-game-on-npm) that players can launch from a modern shell with a single `npx` command.
- **Desktop app** — [Build your own player](docs/hosting.md) with Electron and ship it with your game.
- **Your own website** — [Embed the game](docs/hosting.md) so visitors can play in a browser.
- **Take a Lantern** — [Submit your adventure](docs/authoring.md#share-your-game-on-take-a-lantern) for review and publication.

Classic Adventure Kit gives you two ways to write your game — JSON rules or TypeScript functions. Many adventures work equally well in either format. Choose the way you prefer to write.

- With **[JSON rules](docs/json-rules.md)**, list what must be true for each action, what changes and what the player reads.
- With the **[TypeScript framework](docs/typescript.md)**, write functions to handle actions. You have the power and flexibility of a full programming language for calculations, branching and reusable puzzle logic.

Play Classic adventures built with this toolkit on [Take a Lantern](https://www.takealantern.com/#classic-shelf). See how we wrote *The Hollow That Answers* in [JSON](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/the-hollow-that-answers-classic/adventure.json) and [TypeScript](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/the-hollow-that-answers-classic/game.ts).

Both formats use the same engine. It applies your rules one action at a time and tracks the game state. The **host** handles the user interface. Keeping the engine and host separate lets you change how players interact with the game without rewriting the adventure.

The host uses a **command parser** to turn the player’s words into actions the engine can run. For example, the parser recognizes “Pick up the brass key” as the action `TAKE` and identifies the brass key as the object. Both terminal hosts use the built-in parser from Classic Adventure Kit and work without an internet connection.

In your own host, you can use an AI model as a **sophisticated natural-language parser**. If the player types “Go back to the lair,” the AI can use recent moves to [work out a route](docs/hosting.md#plan-several-actions-in-the-host). The same engine processes each move as if the player had typed it separately.

Our sister project, [AI Adventure Kit](https://github.com/twiddlingbits/ai-adventure-kit), lets you build games with the **Thinking engine**, where an AI Game Master uses your plain-English adventure module to decide what happens.

## Play a game

Classic Adventure Kit includes one adventure, *The Orchard*, in both JSON and TypeScript. Both editions use the same walkthroughs. You can play it, change the rules and test your changes as you follow the guides.

A storm is coming. Find the key to Mrs Finch’s tool shed and help her mend the damaged hive. Take your time. Try [three-letter commands](docs/commands.md#traditional-input-limits) like `EXA FOU` or write in full.

With Node.js 24 or newer, open a terminal where you want to keep your adventures. If `orchard` already exists, replace it with a new folder name in both of the first two commands.

```sh
npx -y classic-adventure-kit create orchard
cd orchard
npx cak play --ansi
```

Press **Enter** to begin. Try `EXAMINE GATE` for a clue. Type `HELP` for more commands or `QUIT` to return to the shell. Omit `--ansi` for a plain scrolling terminal.

The new `orchard` folder contains both editions, the tests and a local installation of Classic Adventure Kit. You can [edit the game](docs/authoring.md#install-the-kit) right there. TypeScript is the default. Use `npx cak play --json --ansi` for JSON or `npx cak play --typescript --ansi` for TypeScript.

If you’d like a coding assistant to set up the game, give it this prompt in the parent folder instead of running the commands yourself.

```text
Run npx -y classic-adventure-kit create orchard. Follow AGENTS.md in the new folder. Ask me to choose JSON or TypeScript, then start the game in an ANSI terminal.
```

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

Run these commands inside the folder you created. Classic Adventure Kit uses `game.ts` if present, otherwise `adventure.json`. Add `--json` or `--typescript` to `play`, `check` or `test` to choose an edition.

| Command | What it does |
| --- | --- |
| `npx cak play` | Play in a scrolling terminal or pipe in commands. |
| `npx cak play --ansi` | Keep the location, exits and inventory above the story. |
| `npx cak play --log` | Record a private transcript. Add [notes](docs/playtesting.md#add-a-player-note) with `/note`. |
| `npx cak check` | Load the game and run the opening. For a separate TypeScript check, see [Check your types](docs/typescript-actions.md#check-your-types). |
| `npx cak test` | Run the JSON [walkthroughs](docs/testing.md) in `tests/`. |
| `npx cak test game.ts tests/brass-key.json` | Run one walkthrough against the TypeScript edition. |
| `npx cak check --both`, `npx cak test --both` | Check both openings or run the walkthroughs against both editions. |
| `npx cak guide` | Print the path to the installed authoring guide. |
| `npx cak --help` | List commands and options. |
| `npx cak --version` | Show the installed version of Classic Adventure Kit. |

Use `p` for `play` and `t` for `test`. Explicit paths work too, for example `npx cak p adventure.json` or `npx cak t game.ts`.

The generated project also provides `npm start`, `npm run check` and `npm test` as shortcuts for `npx cak play`, `npx cak check` and `npx cak test` with their default settings.

In [either terminal](docs/terminal.md), enter one command per line. Use `UNDO` to reverse the last change. Save with `SAVE morning` and resume with `LOAD morning`.

## Write an adventure

[Start with The Orchard](docs/authoring.md). Change a clue, teach the game a new name for the key and check that you can still win. Work on your own or ask a coding assistant to help.

| Choose one format | First edit | Follow an action | Write your own adventure | Look up details |
| --- | --- | --- | --- | --- |
| JSON | [Write in JSON](docs/json-rules.md) | [Actions and events](docs/json-actions.md) | [Build the Orchard opening](docs/json-game.md) | [JSON reference](docs/json-reference.md) |
| TypeScript | [Write in TypeScript](docs/typescript.md) | [Actions and events](docs/typescript-actions.md) | [Build the Orchard opening](docs/typescript-game.md) | [TypeScript reference](docs/typescript-reference.md) |

- Design [locations, objects and time](docs/world.md), [player commands](docs/commands.md) and [fair puzzles](docs/puzzle-design.md).
- [Play in a terminal](docs/terminal.md), [test the adventure](docs/testing.md) and [review playtests](docs/playtesting.md).
- [Build a host](docs/hosting.md), [save sessions](docs/sessions.md) or [explore the engine](docs/architecture.md). Import game definitions from `classic-adventure-kit`, sessions and host types from `classic-adventure-kit/engine`, and parser and display helpers from `classic-adventure-kit/helpers`.

Only load games whose code you trust. A TypeScript game has the permissions of the process running it.

## Share your adventure

To publish on [Take a Lantern](https://www.takealantern.com/), follow the catalog’s [submission checklist](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/docs/contributing.md). Open one pull request with a [game folder](docs/authoring.md#share-your-game-on-take-a-lantern) containing `listing.json`, `cover.webp` and your JSON or TypeScript game files. You can include walkthroughs in `tests/`. Leave the npm project files, `AGENTS.md` and `game.test.ts` in your workspace.

Updating an existing game or host? [See what changed since 0.5](docs/hosting.md#upgrade-an-existing-game-or-host).

<a id="test-the-kit"></a>

## Test Classic Adventure Kit

See [what each game tests](https://github.com/twiddlingbits/classic-adventure-kit/blob/main/docs/ports.md) to find a walkthrough for a particular feature. Run these commands from the repository root.

| Command | What it checks |
| --- | --- |
| `npm test` | Classic Adventure Kit, its examples, local games and their historical comparisons |
| `npm run test:catalog` | Every listed Classic game in the reviewed catalog, in each available format |
| `npm run test:all` | Both sets of games, all historical comparisons, coverage and message reports |
| `npm run test:package` | Installation and examples from the packed package |
| `npm run test:browser` | Browser play in a local copy of Chrome |

For catalog checks, put a reviewed [Take a Lantern Catalog](https://github.com/twiddlingbits/take-a-lantern-catalog) checkout at `../take-a-lantern-catalog` or set `AI_ADVENTURE_CATALOG` to its directory. These checks execute the catalog’s TypeScript games with the local build of Classic Adventure Kit. The tutorials and `npm test` require only Classic Adventure Kit.
