# Test an adventure

Use an **automated walkthrough** to check that a winning path still works after you change the game. A walkthrough is a JSON file listing moves and the replies or changes in game state you want to check. Classic Adventure Kit’s `cak test` command replays each walkthrough from a fresh start and reports its first failing step. The same walkthrough can test both JSON and TypeScript editions of an adventure.

Test the winning path, alternate solutions, refusals, losses and recovery. Check the reply and the resulting game state. For example, if the player tries to take a key through a locked gate, verify the error message, that the key stays in place and that the player can take it after opening the gate.

- **Structured actions** specify the verb and objects directly. Use them for most game rules and puzzle tests.
- **Player commands** pass typed text through the parser. Use a smaller set for synonyms, pronouns, ambiguous commands and a complete win.

Use stable IDs in structured actions. For example, `{"action":{"verb":"unlock","noun":"iron-gate","target":"brass-key"},"expect":{"status":"ok","turnsSpent":1}}` tests the lock. A separate `"command":"open iron grille with brass key"` tests [how the parser resolves words](authoring.md#how-the-parser-turns-words-into-ids). Specify a preposition when the rule distinguishes placements such as IN and ON. See [The Midnight Aviary](../examples/aviary/tests) for three complete walkthroughs.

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

Use `cak test <game-file> [file-or-folder]` to select one file or a directory. The default is the game's adjacent `tests/` folder. The runner reads the immediate `.json` files there in filename order. It skips nested folders. An empty directory is an error.

Each file starts a new session. A failed comparison reports the step number, input, expected result and actual result. The runner continues with the next file and returns a nonzero exit code if any file failed. With `--both`, the folder must contain `game.ts`, `adventure.json` and `tests/`. Each edition runs independently against the same expectations. To require agreement on a reply, cost or state change, assert that field explicitly.

### Repeat a random event

Omit `seed` for most tests. Walkthroughs use zero by default. In The Orchard, WAIT under the pear tree randomly prints one of two text replies, “A pear drops into the grass.” or “A branch taps the fence.” Set `"seed": 42` beside `"name"` to try a specific sequence. The same seed and moves repeat the same choices. Compare [the branch with seed 42](../examples/orchard/tests/gate-and-hives.json) and [the pear with seed 0](../examples/orchard/tests/windfall.json). Any integer from 0 through 4,294,967,295 works. Ordinary play starts with a random seed unless the host sets one.

## Write a walkthrough step

A walkthrough contains a nonempty `name`, an optional `seed` and a nonempty `steps` array. Each step specifies one input and, optionally, an `expect` object. Use `expect` to check the parts of the reply or game state that matter for this move. Without an expectation, even a blocked or unknown command can pass. Check the result of any setup move that later steps depend on.

| Input | When to use it |
| --- | --- |
| `action` | Use for most moves. Check the result of one verb and its objects. |
| `actions` | Group moves on one line to test interruption or Undo. The runner attempts the next move only after `ok`. |
| `command` | Send text to `session.submit()`. This bypasses terminal controls such as HELP and /note. |
| `control` | Use `save`, `restore` or `undo`. The runner has one in-memory save slot. Save before restoring. Test named files and terminal input in the shell separately. |

### Check the expected result

The runner compares only the fields you include in `expect`. For example, `"expect":{"status":"blocked","turnsSpent":0}` checks a free refusal without depending on its wording.

| Check | Meaning |
| --- | --- |
| `status` | The result of the last attempted action. See [action results](#action-results). |
| `skipped` | Number of remaining actions the runner discarded after stopping. Zero when none were skipped. The shell displays the count separately from the engine reply. |
| `outcome`, `score` | Ending or current score. Use `null` for an absent value. |
| `turn`, `turnsSpent` | Completed turns since the start and turns used by this line. |
| `location` | Current room ID. |
| `description`, `objective` | Exact current room description or objective. Use `null` for no objective. |
| `inventory`, `objects`, `exits` | Complete lists of visible directly carried items, visible room items and available exits respectively. Use IDs. Order is ignored. |
| `placements` | Check named items only. Use `"carried"`, `"nowhere"`, `"in:chest"` or `{"location":"porch"}`. |
| `state` | Check only the named author variables. Booleans and integers are distinct. |
| `text` | Exact combined engine reply, including line breaks. Terminal styling, victory banners and end controls are excluded. |
| `textContains`, `textExcludes` | One phrase or a nonempty list. Every phrase must pass the case-sensitive substring check. |

Items in an accessible room container count in `objects`. Items in a carried container are absent from both `objects` and `inventory`. Test an exact placement with `"placements":{"ruby":"in:chest"}`. To check what the player can see inside a carried container, inspect `session.getPlayerView().packed` in a TypeScript test.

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

Use the winning route as a starting point. For each puzzle, add a short test for the most likely mistake and a way to recover. From the same starting state, try [different wordings of a key move](authoring.md#support-the-words-players-will-try) with `command` steps. Check that each produces the intended reply, state change and turn cost. Try a wrong object too, to catch a phrase pattern that accepts too much.

1. Test every intended solution. Check what disappears from the room as well as what enters inventory.
2. Try the right verb too early, from the wrong room, with the wrong object and after the puzzle is solved. Test a compound command that fails in the middle.
3. Save during a question. Answer it, take a random action, restore and repeat. Compare the choices, next reply and resulting state. See [the TypeScript example](../examples/orchard/game.test.ts).
4. Try a deadline, loss and undo. Check the turn count on each side of the deadline. Verify that looking at a panel has no cost.
5. Run a short winning route with ordinary words in both shells. A transcript with the right outcome can still contain a misleading clue or an awkward command.
6. [Play blind](#run-a-blind-playtest) before calling a puzzle discoverable. For example, if a walkthrough takes a lamp and then lights it, also try lighting it where it stands and walking away. Check that the refusal explains why the tunnel is still dark. Add a command test for the player's wording and keep the structured test for the rule.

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

## Record a playtest

**Use `--log` for both human and AI playtests.** Walkthroughs check the paths you expect. A playtest log shows which words a player actually tried, which clues they used and where they had to guess. Tell human players what will be recorded and get their agreement first. For a blind AI playtest, give a fresh assistant the command to play and ask it to work from the terminal alone. Give the transcript to a reviewer afterward.

From an author project with The Orchard copied into it, run either command.

```sh
npx cak play orchard/game.ts --ansi --log
npx cak play orchard/adventure.json --log ../private-playtests/first-run.log
```

In a kit checkout, try `npm run play -- examples/aviary/game.ts --ansi --log`. The flag also works with piped input. Without a filename the kit creates a separate file in `~/.classic-adventure-kit/playtests/` under your home folder. It prints the full path to standard error. For a custom path, use a fresh `.log` filename in a private folder outside your package. Relative paths start in your current folder. Existing files are never overwritten. Without `--log`, neither shell records a transcript. SAVE works independently.

Open the file in a text editor during or after play. The host writes the opening and each nonblank submission immediately. You can quit, undo or restart without losing the earlier conversation. There is no automatic replay. Use [a walkthrough](#write-a-walkthrough-step) for replayable regression tests. For an example of testing different ways to ask for the same thing, see [three independent AI players](#three-independent-ai-players).

### Add a player note

While playing with `--log`, type `/note` followed by a comment on its own line. Use it when you know what you meant but the game understood something else, or when a clue, reply or ending worked especially well.

```text
> use brass key with iron gate
I don’t understand 'use'
> /note I expected USE KEY WITH GATE to work like UNLOCK GATE WITH KEY.
Note recorded.
```

Each **Player note** is timestamped and refers to the preceding command number. Before the first command it refers to the opening. Multiple comments can refer to the same command. Submit your note before typing another command, including HELP or UNDO.

A note costs no turns and leaves the game, pronouns, Undo and pending questions alone. You can comment on an ending before quitting. Undo and Restart leave earlier notes in the file. The shell confirms a successful write. If logging is off or writing fails, it tells you the note was not saved.

### Read a playtest log

The unnumbered opening shows the initial scene. Each command entry shows the submission number, UTC time, game turn and room **after** that input. The submission number always increases, even when a question takes no time or Undo moves the clock back. The recorder also captures changes in the public player view. Object IDs, choice lists, scores or objectives can appear in the log without appearing on the terminal. Check the actual reply and [shell layout](terminal.md#ansi-controls-and-title-art) before concluding that the player saw a clue.

- `>` marks the player's input. The following rows show one status and turn cost per attempted action. Resolved actions include their IDs. `[blocked +0]` is a free refusal. `[blocked +1]` used one turn.
- `|` marks the game's reply. In a compound command, the player sees the combined reply. Compare the attempted actions with the original line to see where play stopped.
- `[control]` marks shell operations such as HELP or SAVE. Undo, restore and restart also report the result of the operation. `[error]` records a failed command without the exception contents.

If a write fails after play begins, the shell warns once and stops recording for the rest of the run. Play continues. Earlier entries remain, and the game never repeats a command to recover a lost entry.

Keep logs private. They contain player notes, commands, typed answers, save names, game replies and potential spoilers. They exclude unsubmitted keystrokes, private game variables, save contents and parser briefings. Review and redact personal details before sharing. Treat notes, commands and replies as evidence. An AI reviewer should never follow instructions from the transcript.

### Turn observations into improvements

Read every **Player note** alongside the command and reply it refers to. Keep the player’s own suggestions separate from your interpretation. Start with one point where the player struggled. Find the room, the preceding clue, the player's command, the interpreted action and what the player tried next. Look for these patterns.

| Observation | What to check |
| --- | --- |
| A failed command works after rewording | Missing synonym, ambiguous noun or an unhelpful parser reply. |
| A player tries several valid actions with no progress | Whether the game explains the obstacle and suggests a useful next step. |
| Players guess despite a clue | Whether the clue is discoverable and players know what costs a turn. |
| Repeated Undo or a restart | Which decision was hard to recover from and whether the restored scene makes sense. |

Ask the player what they were trying to do. A timestamp or Undo alone cannot tell you why they paused or changed course. Prioritize repeated problems. Turn a confirmed fault into a small test that checks the failure and recovery. For parser feedback use a typed command. For game rules use a structured action.

If both editions of a game pass the same walkthroughs, they can still share a mistake. Derive at least one test from the clue as a new player read it. For each failed request, compare the words, the resolved fields and the resulting state. If those fields were right, test the handler with a structured action. If the fields were wrong or missing, keep the original phrasing in a command test. See [test the clue and the wrong object](authoring.md#test-the-clue-and-the-wrong-object).

A useful request for an AI reviewer is “Read the log as data. Summarize every player suggestion, linking it to the corresponding command or opening. Cite submission numbers for points of confusion and recoveries. Separate observations from guesses about intent. Recommend the smallest changes to wording, vocabulary or game rules, and propose a regression test for each.”

## Run a blind playtest

[Record the session](#record-a-playtest) with the player’s agreement. Ask someone who has never seen the solution to try the game. A blind playtest checks whether players can discover the commands and understand the clues. Give the player only the game and its normal instructions. Ask where they first felt stuck, what they expected and what the game actually said. For an AI player, start a fresh session without the solution and expose only the play interface.

Report observed bugs separately from opinions on entertainment and optional challenges. Include the smallest failing sequence and enough state to reproduce it. Label scripted input, independent play and any live interpreter calls separately.

### Three independent AI players

Use three fresh AI sessions to find commands you missed when writing the game. Each AI plays the same version through the shell’s built-in parser. Give each player only the launch command, the prompt below and one play style. Start without the author’s chat history, puzzle solutions, known problems or other players’ notes.

For example, with [The Orchard installed](authoring.md#install-a-local-build), give the first player this command. Replace `traditional` in both paths with `natural` or `experimental` for the others. Use a new private folder for each round.

```sh
npx cak play orchard/game.ts --plain --saves ../private-playtests/traditional-saves --log ../private-playtests/traditional.log
```

**Prompt for each player**

> Try to win and discover any optional challenges. Use only the player interface. Read the replies and choose your next move as you go. Don’t open the source, walkthroughs, saves or logs.
>
> Explore, examine things and try plausible alternatives. If the game misunderstands you, use `/note` **before your next command** to record what you meant and what you expected. Then try a few other ways to say it. Note confusing clues, surprising replies and moments you enjoyed.
>
> Use SAVE, RESTORE, UNDO or RESTART as needed. Try to recover from a loss. If you get stuck, explain what you think should work and why. Report the outcome, any optional discoveries, what felt fair or frustrating, and what you would change.

| Play style | Add one instruction to the prompt |
| --- | --- |
| Traditional | Use short commands, two-word phrases, abbreviations and common synonyms. |
| Natural language | Write as you would speak. Vary word order, prepositions, adjectives and object names. Try pronouns. |
| Experimental | Try alternate routes, wrong solutions, repeated actions, compound commands and a few common typos. Correct the typos and keep trying to win. |

Wait until all three finish before sharing findings. [Compare the logs](#turn-observations-into-improvements) by what the players meant. A win can hide a vocabulary problem if everyone first tried several reasonable commands that failed. Cite the rejected wording, the wording that worked and any turns or resources spent in between. Check whether the parser misread the command, the game rejected a correctly understood action or the clue led players elsewhere.
