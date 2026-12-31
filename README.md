# Classic Adventure Kit

Classic Adventure Kit is a free, open-source toolkit for writing, testing and playing classic text adventures. Classic Adventure Kit gives you two ways to write your game — JSON rules or TypeScript functions. A clean interface separates the game engine from the host, so the same adventure can run in a terminal, a desktop app or a browser.

You can also publish your game to [takealantern.com](https://www.takealantern.com/) or even publish it on npm. With npm, players can launch your game from a shell with a single command, such as `npx my-fun-adventure`. On supported terminals, the game opens in retro ANSI mode.

**Choose how you want to run or distribute your game.**

- **Plain text (TTY)** — Play in your shell, or [pipe in commands and capture the transcript](docs/terminal.md#pipe-commands-into-a-game).
- **ANSI terminal** — Play in a [full-screen terminal](docs/terminal.md) with a location panel above the scrolling story.
- **Publish on npm** — [Package your adventure as a lightweight ANSI terminal game](docs/terminal.md#publish-a-terminal-game-on-npm).
- **Desktop app** — [Build your own player](docs/hosting.md) with Electron and ship it with your game.
- **Your own website** — [Embed the game](docs/hosting.md) so visitors can play in a browser.
- **Online game library** — [Submit your game](docs/authoring.md#share-your-game-on-take-a-lantern) for review and publication on [Take a Lantern](https://www.takealantern.com/), a website where people play text adventures in their browsers.

Many adventures work equally well in JSON or TypeScript. Choose the way you prefer to write.

- With **[JSON rules](docs/json-rules.md)**, list what must be true for each action, what changes and what the player reads.
- With the **[TypeScript framework](docs/typescript.md)**, write functions to handle actions. You have the power and flexibility of a full programming language for calculations, branching and reusable puzzle logic.

Play *The Hollow That Answers* on [Take a Lantern](https://www.takealantern.com/#classic-shelf) and compare the [JSON](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/the-hollow-that-answers-classic/adventure.json) and [TypeScript](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/the-hollow-that-answers-classic/game.ts) versions.

Both formats use the same engine. It applies your rules one action at a time and tracks the game state. The **host** handles the user interface. Keeping the engine and host separate lets you change how players interact with the game without rewriting the adventure.

The host uses a **command parser** to turn the player’s words into actions the engine can run. For example, the parser recognizes “Pick up the brass key” as the action `TAKE` and identifies the brass key as the object. Both terminal hosts use the built-in parser from Classic Adventure Kit and work without an internet connection.

In your own host, you can use an AI model as a **sophisticated natural-language parser**. If the player types “Go back to the lair,” the AI can use recent moves to [work out a route](docs/hosting.md#plan-several-actions-in-the-host). The same engine processes each move as if the player had typed it separately.

Our sister project, [AI Adventure Kit](https://github.com/twiddlingbits/ai-adventure-kit), lets you build games with the **Thinking engine**, where an AI Game Master uses your plain-English adventure module to decide what happens.

## Play a game

Classic Adventure Kit includes one simple adventure, *The Orchard*, in both JSON and TypeScript. With [Node.js 24 or newer](https://nodejs.org/) installed, run these commands to create a new `orchard` folder and play the TypeScript edition.

```sh
npx -y classic-adventure-kit create orchard
cd orchard
npx cak play --ansi
```

Press **Enter** to begin. Try `EXAMINE GATE`, then `HELP` for more commands. Type `QUIT` to return to the shell.

To play the JSON edition, run `npx cak play --json --ansi`. Omit `--ansi` for [plain text](docs/terminal.md).

If you prefer, give a coding assistant this prompt instead of running the setup commands yourself.

```text
Run npx -y classic-adventure-kit create orchard. Follow AGENTS.md in the new folder. Ask me to choose JSON or TypeScript, then start the game in an ANSI terminal.
```

## Write an adventure

[Start with The Orchard](docs/authoring.md). Change a clue or teach the game another name for the key. Both editions share the same [walkthroughs](docs/testing.md), so you can check that the puzzles still work after each edit.

| Format | First edit | Write your own game | Reference |
| --- | --- | --- | --- |
| JSON | [Edit `adventure.json`](docs/json-rules.md) | [Build the opening](docs/json-game.md) | [JSON rules](docs/json-reference.md) |
| TypeScript | [Edit `game.ts`](docs/typescript.md) | [Build the opening](docs/typescript-game.md) | [TypeScript API](docs/typescript-reference.md) |

Run these commands inside `orchard`. Add `--json` or `--typescript` to choose an edition.

| Command | What it does |
| --- | --- |
| `npx cak check` | Load the game and check the opening. |
| `npx cak test` | Run the walkthroughs in `tests/`. |
| `npx cak play --log` | Record a [private playtest](docs/playtesting.md). |

Use `npx cak --help` for all commands or `npx cak guide` to find the installed [authoring guide](docs/authoring.md#explore-the-kit).

Only run TypeScript games you trust. They run with your permissions.

<a id="test-the-kit"></a>

## Test Classic Adventure Kit

If you cloned the [source repository](https://github.com/twiddlingbits/classic-adventure-kit), run `npm ci` and `npm test` from its root. See [what each game tests](https://github.com/twiddlingbits/classic-adventure-kit/blob/main/docs/ports.md) and [how to run the catalog tests](docs/testing.md#run-all-games-from-the-source-checkout).
