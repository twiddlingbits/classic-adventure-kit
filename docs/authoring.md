# Write a Classic adventure

Classic Adventure Kit gives you two ways to write a text adventure. Define what happens with JSON rules or use the TypeScript framework for more flexibility. You can play and test either format in a terminal without an internet connection.

Start with one place, a goal and one obstacle. Decide what clues the player can find and how the game should respond to a plausible wrong move. You can write the game yourself or ask an AI coding assistant to help. Choose one format for your first game.

- **[JSON rules](json-rules.md)** work well when you can list the conditions, effects and reply for each action. Write them in `adventure.json`. The kit supplies the standard verbs. Add a blocker to change when a verb works.
- **[TypeScript](typescript.md)** lets you write a function for each verb in `game.ts`. Choose the standard verbs you want. Write your own functions for calculations, simulations or actions with many variations.

Both formats share a game engine that processes actions, moves objects, tracks inventory and counts turns. Compare The Orchard’s [JSON rules](../examples/orchard/adventure.json) and [TypeScript source](../examples/orchard/game.ts). The same [walkthroughs](../examples/orchard/tests) check both editions.

## Install the kit

Use Node.js 24 or newer. In a new, empty folder, install the kit and copy *The Orchard* into your project. Copying the example lets you edit it and run its TypeScript files outside `node_modules`.

```sh
npm init -y
npm pkg set type=module
npm install classic-adventure-kit
node -e "require('node:fs').cpSync('node_modules/classic-adventure-kit/examples/orchard','orchard',{recursive:true})"
npx cak play orchard/game.ts --ansi
```

Type `QUIT` to return to the shell. Run the same walkthroughs in both formats, then play the JSON edition.

```sh
npx cak test orchard --both
npx cak play orchard/adventure.json
```

For a local build, run `npm ci` and `npm pack` in the kit checkout. In your project, substitute the path to the resulting `.tgz` file for the package name in the install command.

See [Play in a terminal](terminal.md) for key bindings, save slots, piped play and recording options.

## Define stable IDs and state

Use distinct IDs for the adventure, rooms and objects. Choose ASCII letters, digits, underscores and hyphens, beginning with a letter or digit. Exit IDs are local to a room. Give the reverse trip its own exit. Reserve `carried` and `nowhere` for placements. Choose names and aliases for players independently of the IDs.

Declare mutable variables in `initial` as safe integers or booleans. Keep their names and types fixed. Use the kit's room, placement and inventory operations for the rest of the world. Test creating and starting a session as well as loading a file. Registration can uncover conflicts such as two verbs sharing an alias.

## Support the words players will try

**For each puzzle, list the different ways a player might describe the same move. Implement those commands as part of the puzzle.** Start with the words in the room, object descriptions, clues and replies. Then imagine what someone who has figured out the solution would type without knowing your verb names.

Suppose a clue says that pinpricks in a notebook are hard to see without light behind the page. These are ways a player might try to see them.

| What changes | Commands to support |
| --- | --- |
| Verb or phrasing | `BACKLIGHT NOTEBOOK`, `HOLD NOTEBOOK UP TO THE LAMP` |
| Preposition or article | `READ NOTEBOOK WITH LAMP`, `READ THE NOTEBOOK USING THE LAMP` |
| Order of the objects | `USE LAMP TO READ NOTEBOOK` |
| Name of an object | `HOLD BOOK TO LAMP`, `HOLD PAGE UP TO LANTERN` |

Route equivalent commands to one handler or rule. Use verb and object aliases for synonyms. For different sentence structures, use [TypeScript phrase patterns](typescript-reference.md#register-a-verb) or [JSON phrase lists](json-rules.md#actions-and-time). Handle `READ NOTEBOOK WITH LAMP` specifically so ordinary `READ REGISTER` still works. Both shells use the local parser. Check what it actually accepts.

Keep the same puzzle checks, effects and turn cost for every wording. If the lamp is out, explain that. If two lamps match, ask which one. If the player names a candle, don't silently substitute the lamp.

Test representative wordings with [typed commands](testing.md#choose-which-paths-to-test). Ask a [blind playtester](testing.md#run-a-blind-playtest) to play without a command list. When a log shows the right idea failing because of the wording, add support and a regression test.

### Test the clue and the wrong object

- **Type what the game suggests.** If the reply says “try calling out,” test CALL OUT. If a ladder appears, try CLIMB LADDER as well as UP. Include HELP, warnings and descriptions that appear only after a puzzle changes.
- **Check both objects.** For FILL LAMP FROM FLASK, the lamp receives oil. For POUR FLASK INTO LAMP, the flask supplies it. Check the source, destination and direction before changing either object. Choose a default only when the player leaves something out. With both supplies present, try an empty flask, a full drum and a wrong destination. Check which supply changed and how much time passed.
- **Try a familiar verb with another object.** If HOLD PAGE reveals a clue, try HOLD DOOR too. Avoid replies that assume the player meant to read something.
- **Test a follow-up on the same line.** If the first action works but leaves the next one unsafe, return `attention` so the player can decide. For example, WAIT THEN EAST should stop after WAIT if the sound meant to cover the crossing was too quiet. Assert the skipped count, time and location.
- **Read the scene again.** After wrapping a bell, check the item, the cloth, inventory and the description of its sound. Try dropping it, leaving, returning and undoing the move. Clues and warnings should describe the current situation.
- **Separate wording from difficulty.** Isolate a rejected request with the [playtest log](testing.md#read-a-playtest-log). Check the recorded action against the player's intention before changing the parser. Keep world rules and vocabulary in the adventure. Only change the shared parser if the same problem occurs in an unrelated example.

## How the parser turns words into IDs

**The parser identifies the verb and objects. The game decides what happens.** Suppose the author registers RIDE and defines an object with `{"id":"red-dragon","name":"Red dragon","at":"cave"}`.

1. The player types `RIDE THE RED DRAGON`. The parser recognizes RIDE, removes THE and looks for a matching object in the current scene or inventory.
2. It compares “red dragon” with names, IDs and aliases. If exactly one object matches, the parser uses that object's declared ID. If its ID were `ember`, the parser would return `ember`. A hyphen has no special meaning.
3. The TypeScript handler or JSON rule receives `{"verb":"ride","noun":"red-dragon"}`. It can check whether the dragon has a saddle and decide what to tell the player.

With two visible dragons, `RIDE DRAGON` asks which one. Answer with `RED` or the number of the matching choice, starting at 1. After a successful ride, `EXAMINE IT` can refer to the same dragon if it is still in scope. The game never needs to parse the article, adjective or pronoun.

For `UNLOCK THE IRON GATE WITH THE BRASS KEY`, the parser resolves both objects. The action is `{"verb":"unlock","noun":"iron-gate","preposition":"with","target":"brass-key"}`. Read the optional preposition only when it changes the action, as in putting something IN a box or ON it.

The parser can quote an unrecognized verb or missing object in the player's own words. For a missing space or a wrong adjective, it can suggest names already in scope. A failed match is free. A corrected command costs whatever the action normally costs.

The **host** handles player input and displays the results. The two terminal hosts use the kit’s built-in command parser. A [custom host](architecture.md#use-an-optional-interpreter) can supply its own parser or ask an AI model to interpret unfamiliar wording. A host or [walkthrough](testing.md#write-a-walkthrough-step) can also supply the same IDs directly. The engine still checks whether the player can refer to the objects and applies your rules one action at a time.

### Commands and aliases

The two formats share these standard verbs and aliases when enabled. In JSON, add aliases to the main verb. Defining a separate `read` action conflicts with EXAMINE. In TypeScript, omit the standard verb when registering your own handler for it.

| Verb | Other spellings |
| --- | --- |
| LOOK | L, LOOK AROUND |
| EXAMINE | X, LOOK AT, READ |
| INVENTORY | I, INV |
| TAKE | GET, PICK UP |
| GO | WALK |
| PUT | INSERT |
| WAIT | Z |
| DROP, OPEN, CLOSE | None |

Keep [terminal commands](terminal.md#play-and-save) such as SAVE and HELP out of the game vocabulary.

- Prefer `EAST THEN STAIRS` if the stairs become available after moving east. Commas and AND check the next command against the starting scene before any action runs. THEN lets the parser use the updated scene for each action. A period also separates commands. Only `ok` continues the line.
- `WAIT TWICE` requests two actions. Double quotes protect separators in literal answers such as `SAY "one and two"`.
- The parser recognizes ON, IN, INTO, WITH, USING, AT, TO, FROM, UNDER, THROUGH, OVER, BEHIND, UP TO, AGAINST, BY, DOWN and TOWARD between objects. A complete visible name like POSTER BEHIND DOOR takes precedence over splitting it into two objects. Quote a literal answer to preserve punctuation.

### How matches are chosen

For each command the local parser first tries an answer to a pending question. Otherwise it checks the input limits, explicit magic words, game phrases in declaration order, the longest matching verb, then exit shorthand. For example, `SAY XYZZY` uses a registered magic word before an ordinary SAY handler. Magic words require the whole word or alias, even with three-letter matching.

The parser compares words without case or extra spaces and strips a leading A, AN or THE from object references. It accepts words from the display name, a complete alias, or a display adjective followed by an alias. Give alternatives like “wood” for “wooden” their own aliases. If MY KEY does not match an authored name, the parser tries KEY among items the player carries directly. IT and THEM use the last successful non-travel noun while it remains available.

A [TypeScript phrase](typescript-reference.md#register-a-verb) or [JSON phrase](json-rules.md#actions-and-time) supplies words for the parser to resolve. If the ID `key` also matches several display names, the phrase can still prompt for a choice. In a structured action, an exact ID takes precedence. When a noun or target cannot be resolved the line stops. Answering a clarification finishes that action. Enter any remaining commands again.

With GO enabled, use an exit ID, name or alias, or a direction alone. The abbreviations N, NE, E, SE, S, SW, W, NW, U and D expand to compass directions, up and down. A direction alone needs a visible matching exit to succeed.

### Traditional input limits

The optional `parser` settings work independently on player text. Use them only if the vocabulary and puzzles fit.

- `twoWords: true` limits each command to two whitespace-separated words, including articles and words inside quotes. Provide short aliases. A compound line can contain several two-word commands.
- `threeLetters: true` compares the first three characters of each word in verbs, object names and exit references. Conflicting verb spellings or conflicting exit ID and alias prefixes within one room can prevent startup. Ambiguous objects still prompt for a choice. Literal answers and authored phrases retain their own matching rules.

## What the player can use

For GIVE and UNLOCK, usually accept an item within reach whether it is in the room or in inventory. Requiring an extra TAKE can spend a turn and change what IT refers to. Require possession when it matters to the puzzle. The game must enforce any special barriers, such as a visible key behind bars.

### Placement, visibility and reach

The game can know that a key is in a room even when the player cannot see it. Choose the check that matches the puzzle.

| Question | TypeScript | JSON condition |
| --- | --- | --- |
| Where exactly is it, even if hidden? | `g.objects.key.at` | `{"placed":{"key":"in:box"}}` |
| Is it carried directly, even if hidden? | `g.held('key')` | `{"carrying":"key"}` |
| Is it here, directly or in an accessible room container? | `g.here('key')` | `{"here":"key"}` |
| Can the player name it? | `g.inScope('key')` | `{"visible":"key"}` |

A hidden object can still be here. Scope includes visible inventory and accessible contents of a carried container. An item marked `distant`, or in a distant container, is in scope if visible. The engine allows EXAMINE but refuses other object interactions before the handler runs. This also applies to the target. A cost declared on the verb can charge for that refusal.

### Containers

Use the object's ID as the key in `containers`. Store an item with `at` set to `in:box` for a container named `box`. Only portable items fit. Containers cannot nest. Contents move with their container and stay out of direct inventory.

| Option | Meaning |
| --- | --- |
| `open` | Name a boolean variable controlling the lid. Without a lid the container is normally accessible. |
| `depositOnly` | Accept deposits but keep contents inaccessible. Cannot be combined with `open`. |
| `capacity` | Positive integer item limit. Omit for unlimited capacity. |
| `accepts` | List of allowed portable item IDs. Omit to accept any eligible item. |
| `onPut` | Fixed reply after a successful standard PUT. |

A closed or hidden container hides its contents. Standard PUT requires the player to hold the item directly and use IN or INTO. Opening a lid lists accessible contents. Test a full container, a rejected item and taking an object back out.

## Test the first puzzle

Use [puzzle design](puzzle-design.md) to check that the clues are fair. Write [a walkthrough](testing.md) for a win, a refusal and a recovery. Try the unfamiliar commands a new player might use, then [record a human or AI playtest](testing.md#record-a-playtest) without revealing the answers.
