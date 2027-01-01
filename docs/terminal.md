---
title: Play in a terminal
description: Run a Classic text adventure in your terminal. Choose a way to play, type commands and try the game as a player would.
---

# Play in a terminal

Classic Adventure Kit includes two ways to play a text adventure in a terminal. The game engine applies your rules. The **terminal host** reads commands and displays the results. The two displays also work with AI Adventure Kit. Classic Adventure Kit runs JSON and TypeScript adventures with its built-in command parser, so you can play without an internet connection or an AI service.

Choose **ANSI** for a title screen with optional color art and a live panel above the scrolling story. In *The Orchard*, open the gate, walk east, look under the fallen roof and pick up the key. Watch it move from *You see* to *Carrying*. Choose **plain text** for a scrolling transcript or to pipe commands into the game.

Inside your [Orchard project](authoring.md#install-the-kit), run `npx cak play` to start in plain text. The default is `adventure.cak.json`. To run `game.cak.ts`, review it and its imports first, then select `--typescript`. To choose an edition and display, use one of the commands below. Type `QUIT` to leave the game before trying another display.

**JSON in ANSI**

```sh
npx cak play --json --ansi
```

**JSON in plain text**

```sh
npx cak play --json --plain
```

**TypeScript in ANSI**

```sh
npx cak play --typescript --ansi
```

**TypeScript in plain text**

```sh
npx cak play --typescript --plain
```

## Choose a shell

Use `play` or `p` with an optional file or folder path, for example `npx cak p adventure.cak.json`. The CLI loads a JSON document or the default export of a trusted `.ts`, `.mts`, `.js` or `.mjs` module. A module can do anything the Node.js process can do. A standalone game may have a descriptive filename such as `orchard.cak.json` or `orchard.cak.ts`. An explicit module path runs code, just like `--typescript` and `--both`. Only run code you trust. Run `npx cak --help` for the command summary.

| Option | Effect |
| --- | --- |
| `--json`, `--typescript` | Choose one edition in the current folder or the folder you name. |
| `--plain` | Scrolling text, the default. Play starts immediately. |
| `--ansi` | Start on the title screen. Press Enter to begin. Requires an interactive terminal on both input and output. Redirecting either stream selects plain mode. |
| `--saves <folder>` | Choose a different directory for save slots. |
| `--log [file.log]` | [Record a private playtest](playtesting.md#record-a-playtest). Use a fresh file for each run or omit the filename to let the kit choose one. |

Choose only one display mode. ANSI also falls back to plain in a `TERM=dumb` environment outside Windows and Windows Terminal.

## Play and save

Enter one command per line. For example, enter `OPEN GATE`, read the reply and enter `EAST` on the next line. Both terminals use the offline parser. A compound command such as `OPEN GATE THEN EAST` asks you to rephrase and spends no turn.

Use [game commands](commands.md#commands-and-aliases) such as LOOK, INVENTORY or EXAMINE GATE. If the game asks “Which hive?”, answer with a distinguishing word like WHITE. The shells print the question without numbering the choices. Use each shell command below on its own line.

| Command | What happens |
| --- | --- |
| HELP | Lists enabled common verbs, the game’s optional `help` text and host controls. Authors can suggest useful verbs here without publishing puzzle answers. |
| SAVE or SAVE morning | Write the default slot or the named slot. Saving again replaces the previous save in that slot. |
| LOAD morning or RESTORE morning | Return to that save, including a pending question. Omit the name for the default slot. Loading clears Undo history. |
| UNDO | Reverse the last command that changed the game. |
| RESTART | Start again with the original session seed. Clear Undo history and keep saved files. |
| `/note <comment>` | [Annotate the previous command](playtesting.md#add-a-player-note) during a recorded playtest. The shell reserves this command even when recording is off. |
| QUIT | Exit the shell. Save first to keep progress. |

Slots use 1–40 ASCII letters, digits, dashes or underscores. Names are case-insensitive. Both shells share slots for the same game ID and format under `~/.classic-adventure-kit/saves/` unless you set `--saves`. TypeScript and JSON have separate saves. Neither a game ending nor a transcript replaces a save.

## ANSI controls and title art

| Key | Action |
| --- | --- |
| Up, Down | Recall earlier commands or return to your draft. |
| Left, Right, Home, End | Move through the current line. Use Backspace or Delete to edit it. |
| Page Up, Page Down | Scroll through recent play. |
| F2 | Copy the current scene into the transcript without spending a turn. Especially useful when the location panel collapses on a small screen. |
| Ctrl+C, Ctrl+D | Leave and restore the previous terminal display. |

The input editor accepts up to 1,000 characters. Scrollback is limited. Notes can remain in the on-screen history even if writing to disk fails. Use recording if you need a complete transcript.

Authors can include a multiline `titleArt` string with ANSI SGR styling, such as `\u001b[33m★\u001b[0m` in JSON. Keep the text title meaningful on its own. If the letters and digits in the picture spell the title exactly, ignoring case and spacing, the ANSI shell shows it only once. The ANSI host omits oversized art and the plain host uses the title alone. Use spaces for alignment. Ordinary prose loses tabs and terminal controls. Both interactive layouts wrap prose at spaces and split a token only when it exceeds the line width. Wide characters can vary by terminal.

Put essential goals in the opening or replies. Both terminals show the score at the ending when available. The ANSI panel also includes the current goal when the game supplies one.

Both terminals receive the same [structured reply](hosting.md#show-the-scene-and-the-story). The plain terminal prints the room in the transcript. The ANSI panel shows the current room. If a move has no other reply, the story shows the destination name under the command. Go east into the orchard and then west. The earlier move still says “The orchard.” When the panel cannot fit, the terminal shows the full replies, including automatic descriptions.

The plain terminal prints “Made with Classic Adventure Kit” once above the title. The ANSI terminal centers the same credit above “Press Enter to begin” when space permits. The credit stays out of the story and the playtest log.

In plain text, the introduction comes before the first room. Each room starts with a heading like `** The courtyard **`. The description comes next, followed by visible objects and exits. Empty lists are omitted.

When you win or lose, the plain terminal leaves the object and exit lists off the final automatic room display. In *The Orchard*, the last line about the rain on the hive roofs leads straight into `VICTORY`. Use `UNDO` to return to the full room and try a different move.

Open the gate in *The Orchard*. The courtyard changes, so the terminal prints the reply and the whole updated room, including `Exits: East through the gate`. Taking a pear changes only the object lists, so you see just the reply. Both terminals print the game’s answer to `LOOK`. The standard answer includes the full room. An author can write a different answer. See [what each host displays](hosting.md#what-each-host-displays).

## Pipe commands into a game

The plain shell reads one line at a time until QUIT or end of input. Piped output includes the credit, title, opening, replies and `> ` prompts. Redirected output preserves the game's line breaks. The terminal does not echo piped commands into redirected output.

```sh
printf 'open gate\neast\nlift roof\nget key\nsouth\ngive key\nnorth\nfix roof\n' | npx cak play --typescript
```

In PowerShell use `"open gate", "east", "lift roof", "get key", "south", "give key", "north", "fix roof" | npx cak p --typescript`.

An invalid launch or thrown command error in plain mode writes a diagnostic to standard error and sets a failing exit status. Ordinary refusals, unknown words and defeat are game results. For assertions on the outcome, use [walkthrough tests](testing.md#run-the-full-regression-suite-for-a-game).

## Publish a terminal game on npm

Players with Node.js 24 or newer can start your published game from a modern shell with one command. For example, a game published as `@your-name/the-orchard` would start with `npx @your-name/the-orchard`. The game opens in ANSI mode when the terminal supports it. Add `--plain` for scrolling text. Redirected output automatically uses plain text.

### Make the game package

Use a fresh folder for distribution. For the JSON edition of *The Orchard*, copy in just `adventure.cak.json` from your [Orchard project](authoring.md#install-the-kit). Keep the original project private. Anyone can read the files you publish, including puzzle solutions.

Save this as `package.json`. Replace `your-name` with your npm username or organization and choose your own game name.

```json
{
  "name": "@your-name/the-orchard",
  "version": "1.0.0",
  "type": "module",
  "engines": { "node": ">=24" },
  "bin": { "the-orchard": "play.mjs" },
  "files": ["play.mjs", "adventure.cak.json"]
}
```

Create `play.mjs` beside it. This is the executable npm starts. Passing its URL lets the kit find the game even if the player runs it from another folder.

```js
#!/usr/bin/env node
import { play } from 'classic-adventure-kit/player/terminal'
await play(import.meta.url)
```

Run `npm install --save-exact classic-adventure-kit` in that folder. This adds the kit as a dependency. npm installs it for your players. Run `node play.mjs` to try the game.

### Package a TypeScript game

For the TypeScript edition, copy in `game.cak.ts` and any local modules it imports. Compile them before packing. [Node.js restricts running TypeScript in installed dependencies](https://nodejs.org/api/typescript.html#type-stripping-in-dependencies).

```sh
npm install --save-dev typescript @types/node
npx tsc --ignoreConfig game.cak.ts --target es2023 --module nodenext --rewriteRelativeImportExtensions --outDir dist
```

Replace `adventure.cak.json` in `files` with `dist/`. Change the last line of `play.mjs` to `await play(import.meta.url, './dist/game.cak.js')`. Run the compiler again after each edit. Both editions use the same terminal player.

### Test and publish

1. Run `npm pack --dry-run`. Check every file. Leave out credentials, logs, saves, tests and private notes. Include a player README and any required licenses.
2. Run `npm pack`. In a separate empty folder, run `npm install /path/to/your-game.tgz` with the archive's actual path. Run `npx --offline the-orchard` and `npx --offline the-orchard --plain`. Use the command name from `bin`.
3. Try `SAVE`, quit and relaunch, then try `RESTORE`. Saves live under `~/.classic-adventure-kit/games/@your-name/the-orchard/saves/`. Add `--log` to record a private transcript under the sibling `playtests/` folder. The tilde stands for the player's home directory.
4. When ready, sign in with `npm login` and publish the reviewed archive with `npm publish /path/to/your-game.tgz --access public`. Share the full scoped `npx` command. For an update, bump the package version, repack and retest. Keep the package name and game ID stable and check [save compatibility](sessions.md) before release.
