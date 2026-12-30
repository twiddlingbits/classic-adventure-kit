# Test an adventure

Classic Adventure Kit includes a regression test runner for TypeScript and JSON rules games. Each walkthrough is a JSON file containing a sequence of moves and their expected results. `cak test` replays each file from a fresh start and reports the first failing step in each walkthrough.

Test the winning path, alternate solutions, refusals, losses and recovery. Check the reply and the resulting game state. For example, if the player tries to take a key through a locked gate, verify the error message, that the key stays in place and that the player can take it after opening the gate.

- **Structured actions** specify the verb and objects directly. Use them for most game rules and puzzle tests.
- **Player commands** pass typed text through the parser. Use a smaller set for synonyms, pronouns, ambiguous commands and a complete win.

Use stable IDs in structured actions. For example, `{"action":{"verb":"unlock","noun":"iron-gate","target":"brass-key"},"expect":{"status":"ok","turnsSpent":1}}` tests the lock. A separate `"command":"open iron grille with brass key"` tests [how the parser resolves words](authoring.md#how-the-parser-turns-words-into-ids). Specify a preposition when the rule distinguishes placements such as IN and ON. See [The Midnight Aviary](../examples/aviary/tests) for two complete walkthroughs.

You can mix both in one walkthrough. If a command fails, try the equivalent structured action to isolate a parser problem.

## A walkthrough example for The Orchard

In *The Orchard*, the kit’s sample game, a closed gate separates the player from a brass key. This five-step walkthrough checks the refusal, takes the key after opening the gate, undoes both moves and then follows the winning route.

[Install the kit and copy The Orchard](authoring.md#install-a-local-build). Save the following walkthrough as `orchard/tests/recovery.json`.

```json
{
  "name": "The gate blocks the key until opened",
  "steps": [
    { "action": {"verb":"take","noun":"brass-key"},
      "expect": {"status":"blocked","textContains":"bars","turn":0,"inventory":[],
                 "placements":{"brass-key":{"location":"courtyard"}}} },
    { "actions": [{"verb":"open","noun":"gate"},{"verb":"take","noun":"brass-key"}],
      "expect": {"inventory":["brass-key"],"turnsSpent":2} },
    { "control": "undo",
      "expect": {"turn":0,"state":{"gateOpen":false},"inventory":[]} },
    { "command": "unlatch gate then get key then east",
      "expect": {"status":"ok","location":"orchard","turn":3} },
    { "action": {"verb":"go","noun":"south"},
      "expect": {"status":"ended","outcome":"victory"} }
  ]
}
```

From the folder containing `orchard/`, run this file against the TypeScript game.

```sh
npx cak test orchard/game.ts orchard/tests/recovery.json
```

For the JSON rules version, replace `orchard/game.ts` with `orchard/adventure.json`. A successful run reports `1/1 walkthroughs passed`.

## Run the full regression suite for a game

After changing a game, run all the JSON files in its `tests/` folder. Choose the command below that matches your game. The first runs the TypeScript version, the second runs the JSON rules version and the third tests both against the same files. `t` is short for `test`.

```sh
npx cak t orchard/game.ts
npx cak t orchard/adventure.json
npx cak t orchard --both
```

Each file starts a new session. If a check fails, the runner reports the step number, input, expected result and actual result. It continues with the next file and returns a nonzero exit code if any file failed.

### Repeat a random event

Omit `seed` for most tests. Walkthroughs use zero by default. In The Orchard, WAIT under the pear tree randomly prints one of two text replies, “A pear drops into the grass.” or “A branch taps the fence.” Set `"seed": 42` beside `"name"` to try a specific sequence. The same seed and moves repeat the same choices. Compare [the branch with seed 42](../examples/orchard/tests/gate-and-hives.json) and [the pear with seed 0](../examples/orchard/tests/windfall.json). Any integer from 0 through 4,294,967,295 works. Ordinary play starts with a random seed unless the host sets one.

## Write a walkthrough step

Each step specifies one input and, optionally, an `expect` object. Use `expect` to check the parts of the reply or game state that matter for this move. Omit it for setup moves that need no checks.

| Input | When to use it |
| --- | --- |
| `action` | Use for most moves. Check the result of one verb and its objects. |
| `actions` | Group moves on one line to test interruption or Undo. The runner attempts the next move only after `ok`. |
| `command` | Test how the parser handles the player's words. |
| `control` | Use `save`, `restore` or `undo`. The runner has one in-memory save slot. |

### Check the expected result

The runner compares only the fields you include in `expect`. For example, `"expect":{"status":"blocked","turnsSpent":0}` checks a free refusal without depending on its wording.

| Check | Meaning |
| --- | --- |
| `status` | The result of the last attempted action. See [action results](#action-results). |
| `outcome`, `score` | Ending or current score. Use `null` for an absent value. |
| `turn`, `turnsSpent` | Completed turns since the start and turns used by this line. |
| `location` | Current room ID. |
| `description`, `objective` | Exact current room description or objective. Use `null` for no objective. |
| `inventory`, `objects`, `exits` | All carried, visible or available IDs for that category. Order is ignored. |
| `placements` | Check named items only. Use `"carried"`, `"nowhere"`, `"in:chest"` or `{"location":"porch"}`. |
| `state` | Check only the named author variables. Booleans and integers are distinct. |
| `text` | Exact combined reply, including authored line breaks. |
| `textContains`, `textExcludes` | One phrase or an array. Check important clues and guard against revealing an answer. |

### Action results

Use `status` to check how the game handled the last attempted action. On a line with several commands, only `ok` lets the runner execute the next one. Any other status skips the rest of that line. The next walkthrough step can test the player's response.

| Status | What produced it | Example |
| --- | --- | --- |
| `ok` | The action completed normally. | The player takes the key. |
| `blocked` | An object could not be reached or a rule refused the attempt. | The gate is locked. |
| `unknown` | The parser or action engine could not interpret the input. | An unrecognized verb. |
| `clarify` | Resolving a reference produced several choices. The game saves the question. | “Which hive?” |
| `attention` | An authored rule or handler requests a new decision after the action. | The player jumps from a ledge. The game pauses in midair. |
| `ended` | The game finished. Check `outcome` for the ending. | The player escapes. |

Use `blocked` for a refusal test. If you get `unknown`, the test may never have reached the intended rule. Check `turnsSpent` separately. A refusal can cost time, while an observation can succeed for free.

## Check timing and interruptions

Assert `turnsSpent` for the current input and `turn` for the total. A refusal can change the world and spend a turn. A clarification costs nothing and keeps the question pending. Check a successful action with zero cost and a paid failure that stops the rest of a command line. A three-turn result runs one handler, while three WAIT commands run three. Test a warning partway through both and undo the entire line.

## Choose which paths to test

Use the winning route as a starting point. For each puzzle, add a short test for the most likely mistake and a way to recover.

1. Test every intended solution. Check what disappears from the room as well as what enters inventory.
2. Try the right verb too early, from the wrong room, with the wrong object and after the puzzle is solved. Test a compound command that fails in the middle.
3. Save during a question. Answer it, take a random action, restore and repeat. Compare the choices, next reply and resulting state. See [the TypeScript example](../examples/orchard/game.test.ts).
4. Try a deadline, loss and undo. Check the turn count on each side of the deadline. Verify that looking at a panel has no cost.
5. Run a short winning route with ordinary words in both shells. A transcript with the right outcome can still contain a misleading clue or an awkward command.

## Test saves and other session behavior in TypeScript

Use a TypeScript test when you need to compare two sessions or check how a save restores a question or a random event. Run the [Orchard example](../examples/orchard/game.test.ts) with `node --test orchard/game.test.ts`.

Use `session.snapshot()` to test persistence and `session.inspectWorld()` to inspect the complete state. A compact save omits unchanged items, including those the player can see.

## Use TypeScript coverage to test both versions

Use the TypeScript coverage report to find branches the walkthroughs missed. Add cases for those branches to the shared `tests/` folder and run them against both versions. This checks the corresponding JSON behavior even though code coverage cannot measure individual JSON rules.

For example, in *The Night Ferry* try GIVE PEAR TO FERRYMAN directly from the landing, then again with a carried pear. Each should charge one turn and remove the pear exactly once. OFFER SNACK should ask which snack when two qualify. Check that GIVE IT respects the same rules as a name.

These commands run from the kit source checkout after `npm ci` and `npm run build`.

1. Run `npm run test:walkthrough-coverage`. Node reports line, branch and function coverage for the TypeScript game files under `games/`. Use `npm run test:coverage` for the broader test suite, including engine and CLI code.
2. Pick a missed branch and find a sequence of moves that reaches it. For example, try a second payment or use the last unit of oil. Keep the route playable from a fresh start.
3. Write a short walkthrough. Use the puzzle design or the original game to establish the expected result. Copying an implementation’s current reply into the test can preserve a bug.
4. Run `npm run walk -- games/night-ferry --both`, substituting your game's folder. Investigate disagreements before editing expectations.
5. Repeat the coverage report. Check JSON-specific conditions separately, especially when several rules produce the same reply.

## Find messages the walkthroughs missed

A test can execute a line without displaying every reply it can produce. Run `npm run test:messages -- --missing` in the kit checkout to list the authored messages that never appeared during the walkthroughs.

The report lists distinct strings per game from JSON openings, descriptions, objectives, rule replies, container messages, random choices and touch descriptions. It checks both versions of each game, including The Orchard. After the opening and each step, it searches the reply, current room description and objective. Variable placeholders match numbers or booleans.

Identical wording counts once per game, including matches inside longer replies. The report excludes labels, generic engine replies and additional TypeScript-only text. Use `textContains`, `textExcludes`, `description` or `objective` to check that a clue appears at the right step.

## Run a blind playtest

Ask someone who has never seen the solution to try the game. A blind playtest checks whether players can discover the commands and understand the clues. Give the player only the game and its normal instructions. Ask where they first felt stuck, what they expected and what the game actually said. For an AI player, start a fresh session without the solution and expose only the play interface.

Report observed bugs separately from opinions on entertainment and optional challenges. Include the smallest failing sequence and enough state to reproduce it. Label scripted input, independent play and any live interpreter calls separately.
