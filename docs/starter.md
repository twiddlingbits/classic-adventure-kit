# Playing and editing this adventure

Work in this folder. It contains two editions of *The Orchard* and shared walkthroughs in `tests/`. Ask which edition the author wants to change. Use `adventure.json` for JSON or `game.ts` for TypeScript. Edit only the chosen edition unless the author requests both.

Run `npx cak guide` and open the file it prints. Follow the links there for the chosen format. If the dependencies are missing after a fresh checkout, run `npm ci` here first.

| Task | JSON | TypeScript |
| --- | --- | --- |
| Play in an interactive terminal | `npx cak play --json --ansi` | `npx cak play --typescript --ansi` |
| Check that the game opens | `npx cak check --json` | `npx cak check --typescript` |
| Run the walkthroughs | `npx cak test --json` | `npx cak test --typescript` |

Omit `--ansi` for a scrolling terminal or piped commands. Only run TypeScript you trust. Ask before recording a human playtest and keep logs private.

Keep the game ID stable so saves stay separate. Check the chosen edition after each change. Try the new behavior, a failed attempt and a recovery. Use `npx cak test --both` when both editions should pass the same walkthroughs. The extra TypeScript tests run with `node --test game.test.ts`.

Before submitting, follow the [Take a Lantern checklist](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/docs/contributing.md). Copy only the requested game, listing, cover and walkthrough files. Leave project files, `game.test.ts`, logs and saves here.
