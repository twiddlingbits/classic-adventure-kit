# Write a Classic adventure

Start with one place, a goal and one obstacle. Decide what clues the player can find and what should happen on a plausible wrong attempt. Choose one way to write the game.

- **[JSON rules](json-rules.md)** express puzzles as ordered conditions, effects and replies in `adventure.json`. The kit supplies the standard verbs. Add a blocker to change when a verb works.
- **[TypeScript](typescript.md)** puts the checks, effects and reply in one function per verb in `game.ts`. Choose the standard verbs you want. TypeScript is useful for custom calculations, simulations or matching many variations of a phrase.

Both formats share the parser, world operations, clock, terminal hosts and [walkthrough tests](testing.md). To compare them, open The Orchard’s [JSON file](../examples/orchard/adventure.json) and [TypeScript file](../examples/orchard/game.ts). The same [walkthroughs](../examples/orchard/tests) check both editions.

## Install a local build

Use Node.js 24 or newer. In the kit checkout, run `npm ci` and `npm pack`. The latter builds a tarball. In a new, empty author folder, use the path to that file. The commands below assume a checkout at `C:/classic-adventure-kit`.

```sh
npm init -y
npm pkg set type=module
npm install C:/classic-adventure-kit/classic-adventure-kit-0.1.0.tgz
node -e "require('node:fs').cpSync('node_modules/classic-adventure-kit/examples/orchard','orchard',{recursive:true})"
npx cak play orchard/game.ts
npx cak play orchard/game.ts --ansi
npx cak test orchard/game.ts
npx cak play orchard/adventure.json
npx cak test orchard --both
```

Copy the example into your own folder before editing it. The Orchard includes both formats and one shared set of tests.

To pipe a complete game from PowerShell, use the following command.

```powershell
"open gate", "get key", "east", "south" | npx cak p orchard/game.ts
```

In a POSIX shell use `printf 'open gate\nget key\neast\nsouth\n' | npx cak p orchard/game.ts`. Piped play skips the title keypress. To select a save directory, add `--saves ./my-saves`. Otherwise both shells share the user's `.classic-adventure-kit/saves` directory.

## How the parser turns words into IDs

**The parser identifies the verb and objects. The game decides what happens.** Suppose the author registers RIDE and defines an object with `{"id":"red-dragon","name":"Red dragon","at":"cave"}`.

1. The player types `RIDE THE RED DRAGON`. The parser recognizes RIDE, removes THE and looks for a matching object in the current scene or inventory.
2. It compares “red dragon” with names, IDs and aliases. If exactly one object matches, the parser uses that object's declared ID. If its ID were `ember`, the parser would return `ember`. A hyphen has no special meaning.
3. The TypeScript handler or JSON rule receives `{"verb":"ride","noun":"red-dragon"}`. It can check whether the dragon has a saddle and decide what to tell the player.

With two visible dragons, `RIDE DRAGON` asks which one. Answering `RED` completes the action. After a successful ride, `EXAMINE IT` can refer to the same dragon if it is still in scope. The game never needs to parse the article, adjective or pronoun.

For `UNLOCK THE IRON GATE WITH THE BRASS KEY`, the parser resolves both objects. The action is `{"verb":"unlock","noun":"iron-gate","preposition":"with","target":"brass-key"}`. Read the optional preposition only when it changes the action, as in putting something IN a box or ON it.

A host or [walkthrough](testing.md#write-a-walkthrough-step) can supply the same IDs directly. The kit still checks whether the player can refer to the objects. An optional AI parser can propose an action when the local parser doesn't recognize the words. See [the host interface](architecture.md#the-host-interface).

## What the player can use

For GIVE and UNLOCK, usually accept an item within reach whether it is in the room or in inventory. Requiring an extra TAKE can spend a turn and change what IT refers to. Require possession when it matters to the puzzle. The game must enforce any special barriers, such as a visible key behind bars.

## Test the first puzzle

Use [puzzle design](puzzle-design.md) to check that the clues are fair. Write [a walkthrough](testing.md) for a win, a refusal and a recovery. Try the unfamiliar commands a new player might use, then ask someone to play without seeing the answers.
