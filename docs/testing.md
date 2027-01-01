---
title: Test an adventure
description: Turn a winning sequence of text adventure commands into an automated walkthrough. Check responses, timing and saved progress after an edit.
---

# Test an adventure

Use an **automated walkthrough** to check that a winning path still works after you change the game. A walkthrough is a JSON file listing moves and the replies or changes in game state you want to check. Classic Adventure Kit’s `cak test` command replays each walkthrough from a fresh start and reports its first failing step. The same walkthrough can test both JSON and TypeScript editions of an adventure.

Test the winning path, alternate solutions, refusals, losses and recovery. Check the reply and the resulting game state. In *The Orchard*, try taking the key before lifting the fallen roof. Check that the attempt fails, the inventory stays empty and the player can take the key once it comes into view.

- **Structured actions** specify the verb and objects directly. Use them for most game rules and puzzle tests.
- **Player commands** pass typed text through the parser. Use a smaller set for synonyms, pronouns, ambiguous commands and a complete win.

Use stable IDs in structured actions. For example, `{"action":{"verb":"open","noun":"gate"},"expect":{"status":"ok","turnsSpent":1}}` tests the gate. A separate `"command":"lift latch"` tests [how the parser resolves words](commands.md#how-the-parser-turns-words-into-ids). Specify a preposition when the rule distinguishes placements such as IN and ON. See [the complete Orchard walkthroughs](../examples/orchard/tests).

You can mix both in one walkthrough. If a command fails, try the equivalent structured action to isolate a parser problem.

## A walkthrough example for The Orchard

In *The Orchard*, a closed gate blocks the way east. This test opens the gate and enters the orchard with two structured actions. Undo should take the player back to the courtyard and close the gate. The test then checks that showing Mrs Finch the key leaves it in your inventory, giving it to her gets you a hammer and repairing the hive wins the game.

In your [Orchard project](authoring.md#install-the-kit), save the following walkthrough as `tests/recovery.json`.

```json
{
  "name": "Undo the crossing, then find the key and fix the roof",
  "steps": [
    { "action":{"verb":"go","noun":"east"},
      "expect":{"status":"blocked","exits":[],"turn":0} },
    { "actions":[{"verb":"open","noun":"gate"},{"verb":"go","noun":"east"}],
      "expect":{"location":"orchard","turnsSpent":2} },
    { "control":"undo",
      "expect":{"turn":0,"location":"courtyard","state":{"gateOpen":false}} },
    { "command":"unlatch gate", "expect":{"status":"ok"} },
    { "command":"go gate", "expect":{"status":"ok"} },
    { "command":"look under roof",
      "expect":{"status":"ok","location":"orchard","turn":3} },
    { "command":"take key", "expect":{"status":"ok"} },
    { "command":"south",
      "expect":{"status":"ok","location":"path","inventory":["brass-key"]} },
    { "command":"show key",
      "expect":{"status":"ok","turnsSpent":0,"inventory":["brass-key"],"state":{"shedOpen":false}} },
    { "command":"give key to keeper",
      "expect":{"status":"ok","outcome":null,"inventory":["hammer"],"turn":6} },
    { "command":"north", "expect":{"status":"ok"} },
    { "command":"fix roof",
      "expect":{"status":"ended","outcome":"victory","turn":8} }
  ]
}
```

From inside `orchard`, name the game file for your edition and the walkthrough you want to run.

**JSON**

```sh
npx cak test adventure.cak.json tests/recovery.json
```

**TypeScript**

```sh
npx cak test game.cak.ts tests/recovery.json
```

A successful run reports `1/1 walkthroughs passed`.

## Run the full regression suite for a game

After an edit, `npx cak check` loads the game and runs the opening. Then use `npx cak test` to run all the JSON walkthroughs in its `tests/` folder. Both default to `adventure.cak.json`. Use `--typescript` or `--both` only after reviewing `game.cak.ts` and its imports. You can shorten `test` to `t`.

To choose which edition to check or test, use one of these sets of commands.

**JSON**

```sh
npx cak check --json
npx cak test --json
```

**TypeScript**

```sh
npx cak check --typescript
npx cak test --typescript
```

**Both editions** — use this only when both games should pass the same tests. For example, the bee key walkthrough needs the new clue and alias in both copies of *The Orchard*.

```sh
npx cak check --both
npx cak test --both
```

Use `npx cak test <game-file-or-folder> [walkthrough-file-or-folder]` to give explicit paths. For example, `npx cak test . tests/brass-key.json --both` runs one walkthrough against both editions in the current folder. The default is the game's adjacent `tests/` folder. The runner reads the immediate `.json` files there in filename order. It skips nested folders. An empty directory is an error.

Each file starts a new session. A failed comparison reports the step number, input, expected result and actual result. The runner continues with the next file and returns a nonzero exit code if any file failed. With `--both`, the folder must contain `game.cak.ts`, `adventure.cak.json` and `tests/`. Each edition runs independently against the same expectations. To require agreement on a reply, cost or state change, assert that field explicitly.

### Repeat a random event

Omit `seed` for most tests. Walkthroughs use zero by default. In The Orchard, WAIT under the pear tree randomly prints one of two text replies, “A pear lands with a thump beyond the fence.” or “A branch taps the fence.” Set `"seed": 42` beside `"name"` to try a specific sequence. The same seed and moves repeat the same choices. Compare [the branch with seed 42](../examples/orchard/tests/gate-and-hives.json) and [the pear with seed 0](../examples/orchard/tests/windfall.json). Any integer from 0 through 4,294,967,295 works. Ordinary play starts with a random seed unless the host sets one.

## Write a walkthrough step

A walkthrough contains a nonempty `name`, an optional `seed` and a nonempty `steps` array. Each step specifies one input and, optionally, an `expect` object. Use `expect` to check the parts of the reply or game state that matter for this move. Without an expectation, even a blocked or unknown command can pass. Check the result of any setup move that later steps depend on.

| Input | When to use it |
| --- | --- |
| `action` | Use for most moves. Check the result of one verb and its objects. |
| `actions` | Group moves on one line to test interruption or Undo. The runner attempts the next move only after `ok`. |
| `command` | Use `runCommand(session, text)` with the built-in parser. This bypasses terminal controls such as HELP and /note. |
| `control` | Use `save`, `restore` or `undo`. The runner has one in-memory save slot. Save before restoring. Test named files and terminal input in the shell separately. |

### Check the expected result

The runner compares only the fields you include in `expect`. For example, `"expect":{"status":"blocked","turnsSpent":0}` checks a free refusal without depending on its wording.

| Check | Meaning |
| --- | --- |
| `status` | The result of the last attempted action. See [action results](#action-results). |
| `skipped` | Number of remaining actions the runner discarded after stopping. Zero when none were skipped. The shell displays the count separately from the engine reply. |
| `outcome`, `score` | Ending or current score. Use `null` for an absent value. |
| `turn`, `turnsSpent` | Completed turns since the start and turns used by this line. |
| `location` | Current location ID. |
| `description`, `objective` | Exact current location description or objective. Use `null` for no objective. |
| `inventory`, `objects`, `exits` | Complete lists of visible directly carried items, visible items at the location and available exits respectively. Use IDs. Order is ignored. |
| `placements` | Check named items only. Use `"carried"`, `"nowhere"`, `"in:chest"` or `{"location":"courtyard"}`. |
| `state` | Check only the named author variables. Booleans and integers are distinct. |
| `text` | Exact combined engine reply, including line breaks. Terminal styling, victory banners and end controls are excluded. |
| `textContains`, `textExcludes` | One phrase or a nonempty list. Every phrase must pass the case-sensitive substring check. |

Items in an accessible container here count in `objects`. Items in a carried container are absent from both `objects` and `inventory`. Test an exact placement with `"placements":{"ruby":"in:chest"}`. To check what the player can see inside a carried container, inspect `session.getPlayerView().carriedContents` in a TypeScript test.

### Action results

Use `status` to check how the game handled the last attempted action. On a line with several commands, only `ok` lets the runner execute the next one. Any other status skips the rest of that line. The next walkthrough step can test the player's response.

| Status | What produced it | Example |
| --- | --- | --- |
| `ok` | The action completed normally. | The player takes the key. |
| `blocked` | An object could not be reached or a rule refused the attempt. | The gate is locked. |
| `unknown` | The parser could not identify the command or the engine rejected an invalid action. | An unrecognized verb. |
| `clarify` | The parser found several matches. The host saves the question in the session. | “Which hive?” |
| `attention` | An authored rule or handler requests a new decision after the action. | The player jumps from a ledge. The game pauses in midair. |
| `ended` | The game finished. Check `outcome` for the ending. | The player escapes. |

Use `blocked` for a refusal test. If you get `unknown`, the test may never have reached the intended rule. Check `turnsSpent` separately. A refusal can cost time, while an observation can succeed for free.

## Check timing and interruptions

Assert `turnsSpent` for the current input and `turn` for the total. A refusal can change the world and spend a turn. A clarification costs nothing and keeps the question pending. Check a successful action with zero cost and a paid failure that stops the rest of a command line. A three-turn result runs one handler, while three WAIT commands run three. Test a warning partway through both and undo the entire line.

## Choose which paths to test

Use the winning route as a starting point. For each puzzle, add a short test for the most likely mistake and a way to recover. From the same starting state, try [different wordings of a key move](commands.md#support-the-words-players-will-try) with `command` steps. Check that each produces the intended reply, state change and turn cost. Try a wrong object too, to catch a rule that accepts too much.

1. Test every intended solution. Check what disappears from the location as well as what enters inventory.
2. Try the right verb too early, from the wrong location, with the wrong object and after the puzzle is solved. Check that a compound input spends no turn. Use an `actions` list to test a host plan that stops partway through.
3. Save during a question. Answer it, take a random action, restore and repeat. Compare the choices, next reply and resulting state. See [the TypeScript example](../examples/orchard/game.test.ts).
4. Try a deadline, loss and undo. Check the turn count on each side of the deadline. Check that reading the panel costs nothing. Test LOOK separately since an author can charge for that command.
5. Run a short winning route with ordinary words in both shells. A transcript with the right outcome can still contain a misleading clue or an awkward command.
6. [Play blind](playtesting.md#run-a-blind-playtest) before calling a puzzle discoverable. For example, if a walkthrough lifts the roof, try TAKE ROOF instead. Does the game discover the key and leave the roof in the orchard? Add a command test for the player's wording and keep the structured test for the rule.

## Test saves and other session behavior in TypeScript

For a host, check [structured replies](hosting.md#show-the-scene-and-the-story) directly. A standard arrival and a LOOK can describe the same location. Check that their `source` values are `automatic` and `reply` respectively. Compare the captured objects and exits with the player view. Check that the story keeps the author’s words even when they match a description.

Use a TypeScript test when you need to compare two sessions or check how a save restores a question or a random event. Run the [Orchard example](../examples/orchard/game.test.ts) separately with `node --test game.test.ts`. Some of its tests compare the two editions and need both game files. For static type checks, see [Check your types](typescript-actions.md#check-your-types).

Use `session.snapshot()` to test persistence and `session.inspectWorld()` to inspect the complete state. A compact save omits unchanged items, including those the player can see.

When your tests pass, [watch a new player try the puzzle](playtesting.md). They may think of commands that never occurred to you.

## Coverage in the kit repository

The following reports are for contributors running the kit’s own examples and games. For your own adventure, use `npx cak test` in your game folder as shown above.

### Run all games from the source checkout

`npm test` runs the kit’s own games and historical comparisons offline. For catalog checks, review the Lantern Games (`lantern-games`) revision first. A TypeScript adventure runs with your permissions. Use a checkout at `../lantern-games` or set `AI_ADVENTURE_CATALOG` to its directory.

- `npm run test:catalog` reads Classic entries from `uai.listings` in `lantern-games/package.json`. It checks TypeScript and runs every walkthrough against each available edition. It stages the game files in a temporary folder under the kit so imports use the current build. The catalog’s installed dependencies are unnecessary.
- `npm run test:all` also runs the kit tests, complete historical comparisons, TypeScript coverage and message reports. This is the full game regression suite for releases.

### Use TypeScript coverage to test both versions

Use the TypeScript coverage report to find branches the walkthroughs missed. Add cases for those branches to the shared `tests/` folder and run them against both versions. This checks the corresponding JSON behavior even though code coverage cannot measure individual JSON rules.

For example, in *The Orchard*, try LIFT ROOF before and after taking the key. Drop the key on the south path, return and lift the roof again. Verify that there is only one key and it stays where the player left it.

These commands run from the kit source checkout after `npm ci` and `npm run build`.

1. Run `npm run test:walkthrough-coverage`. Node reports line, branch and function coverage for The Orchard and the TypeScript game files under `games/`. Use `npm run test:coverage` for the broader test suite, including engine and CLI code.
2. Pick a missed branch and find a sequence of moves that reaches it. For example, try a second search or use the wrong tool on the roof. Keep the route playable from a fresh start.
3. Write a short walkthrough. Use the puzzle design or the original game to establish the expected result. Copying an implementation’s current reply into the test can preserve a bug.
4. Run `npm run walk -- examples/orchard --both`, substituting your game's folder. Investigate disagreements before editing expectations.
5. Repeat the coverage report. Check JSON-specific conditions separately, especially when several rules produce the same reply.

### Find messages the walkthroughs missed

A test can execute a line without displaying every reply it can produce. Run `npm run test:messages -- --missing` in the kit checkout to list the authored messages that never appeared during the walkthroughs.

The report lists distinct strings per game from JSON openings, descriptions, objectives, rule replies, container messages, random choices and touch descriptions. It checks both editions of paired games, including The Orchard. A JSON-only game gets its own count. A TypeScript-only game has no JSON strings to measure. After the opening and each step, it searches the reply, current location description and objective. Variable placeholders match numbers or booleans.

Identical wording counts once per game, including matches inside longer replies. The report excludes labels, generic engine replies and additional TypeScript-only text. Use `textContains`, `textExcludes`, `description` or `objective` to check that a clue appears at the right step.
