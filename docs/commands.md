# Understand player commands

When a player types `LIFT THE LATCH` in *The Orchard*, the parser recognizes LIFT as another word for OPEN and LATCH as another name for the gate. The game gets one action. It can now decide whether the gate opens or is already open.

Try `EXAMINE GATE` followed by `OPEN IT`. Then restart and try `RAISE THE GATE LATCH`. All three ways of opening the gate should reach the same rule. This chapter explains how to make that happen in either format.

## Support the words players will try

**For each puzzle, list the different ways a player might describe the same move. Implement those commands as part of the puzzle.** Start with the words in the room, object descriptions, clues and replies. Then imagine what someone who has figured out the solution would type without knowing your verb names.

Suppose a clue says that pinpricks in a notebook are hard to see without light behind the page. These are ways a player might try to see them.

| What changes | Commands to support |
| --- | --- |
| Verb or phrasing | `BACKLIGHT NOTEBOOK`, `HOLD NOTEBOOK UP TO THE LAMP` |
| Preposition or article | `READ NOTEBOOK WITH LAMP`, `READ THE NOTEBOOK USING THE LAMP` |
| Order of the objects | `USE LAMP TO READ NOTEBOOK` |
| Name of an object | `HOLD BOOK TO LAMP`, `HOLD PAGE UP TO LANTERN` |

Route equivalent commands to one handler or rule. Use verb and object aliases for synonyms. For different sentence structures, use [TypeScript phrase patterns](typescript-reference.md#register-a-verb) or [JSON phrase lists](json-reference.md#actions-and-time). Handle `READ NOTEBOOK WITH LAMP` specifically so ordinary `READ REGISTER` still works. Both shells use the local parser. Check what it actually accepts.

Keep the same puzzle checks, effects and turn cost for every wording. If the lamp is out, explain that. If two lamps match, ask which one. If the player names a candle, don't silently substitute the lamp.

Test representative wordings with [typed commands](testing.md#choose-which-paths-to-test). Ask a [blind playtester](playtesting.md#run-a-blind-playtest) to play without a command list. When a log shows the right idea failing because of the wording, add support and a regression test.

### Test the clue and the wrong object

- **Type what the game suggests.** If the reply says “try calling out,” test CALL OUT. If a ladder appears, try CLIMB LADDER as well as UP. Include HELP, warnings and descriptions that appear only after a puzzle changes.
- **Check both objects.** For FILL LAMP FROM FLASK, the lamp receives oil. For POUR FLASK INTO LAMP, the flask supplies it. Check the source, destination and direction before changing either object. Choose a default only when the player leaves something out. With both supplies present, try an empty flask, a full drum and a wrong destination. Check which supply changed and how much time passed.
- **Try a familiar verb with another object.** If HOLD PAGE reveals a clue, try HOLD DOOR too. Avoid replies that assume the player meant to read something.
- **Test a follow-up on the same line.** If the first action works but leaves the next one unsafe, return `attention` so the player can decide. For example, WAIT THEN EAST should stop after WAIT if the sound meant to cover the crossing was too quiet. Assert the skipped count, time and location.
- **Read the scene again.** After wrapping a bell, check the item, the cloth, inventory and the description of its sound. Try dropping it, leaving, returning and undoing the move. Clues and warnings should describe the current situation.
- **Separate wording from difficulty.** Isolate a rejected request with the [playtest log](playtesting.md#read-a-playtest-log). Check the recorded action against the player's intention before changing the parser. Keep world rules and vocabulary in the adventure. Only change the shared parser if the same problem occurs in an unrelated example.

## How the parser turns words into IDs

**The parser identifies the verb and objects. The game decides what happens.** Suppose the author registers RIDE and defines an object with `{"id":"red-dragon","name":"Red dragon","at":"cave"}`.

1. The player types `RIDE THE RED DRAGON`. The parser recognizes RIDE, removes THE and looks for a matching object in the current scene or inventory.
2. It compares “red dragon” with names, IDs and aliases. If exactly one object matches, the parser uses that object's declared ID. If its ID were `ember`, the parser would return `ember`. A hyphen has no special meaning.
3. The TypeScript handler or JSON rule receives `{"verb":"ride","noun":"red-dragon"}`. It can check whether the dragon has a saddle and decide what to tell the player.

With two visible dragons, `RIDE DRAGON` asks which one. Answer with `RED` or the number of the matching choice, starting at 1. After a successful ride, `EXAMINE IT` can refer to the same dragon if it is still in scope. The game never needs to parse the article, adjective or pronoun.

For `UNLOCK THE IRON GATE WITH THE BRASS KEY`, the parser resolves both objects. The action is `{"verb":"unlock","noun":"iron-gate","preposition":"with","target":"brass-key"}`. Read the optional preposition only when it changes the action, as in putting something IN a box or ON it.

The parser can quote an unrecognized verb or missing object in the player's own words. For a missing space or a wrong adjective, it can suggest names already in scope. A failed match is free. A corrected command costs whatever the action normally costs.

The **host** handles player input and displays the results. The two terminal hosts use the kit’s built-in command parser. A [custom host](hosting.md#use-an-optional-interpreter) can supply its own parser or ask an AI model to interpret unfamiliar wording. A host or [walkthrough](testing.md#write-a-walkthrough-step) can also supply the same IDs directly. The engine still checks whether the player can refer to the objects and applies your rules one action at a time.

### Commands and aliases

The two formats share these standard verbs and aliases when enabled. In JSON, add aliases to the main verb. Standard aliases stay active unless you set [`inheritAliases`](json-reference.md#actions-and-time) to `false`. For example, a separate `read` action would normally conflict with EXAMINE. In TypeScript, omit the standard verb when registering your own handler for it.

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

A [TypeScript phrase](typescript-reference.md#register-a-verb) or [JSON phrase](json-reference.md#actions-and-time) supplies words for the parser to resolve. If the ID `key` also matches several display names, the phrase can still prompt for a choice. In a structured action, an exact ID takes precedence. When a noun or target cannot be resolved the line stops. Answering a clarification finishes that action. Enter any remaining commands again.

With GO enabled, use an exit ID, name or alias, or a direction alone. Movement phrases can include a leading TO, FOR, TOWARD or TOWARDS, as in GO TO THE VAULT, when the destination is an exit name or alias. An exact exit name or alias takes precedence. The abbreviations N, NE, E, SE, S, SW, W, NW, U and D expand to compass directions, up and down. A direction alone needs a visible matching exit to succeed.

### Traditional input limits

Both editions of *The Orchard* use the same two optional settings. Each defaults to `false`. Set them on the game definition, alongside `start` and `rooms`.

**JSON** — add this field to `adventure.json`.

```json
"parser": {"threeLetters": true, "twoWords": false}
```

**TypeScript** — put this property inside `defineGame({ … })` in `game.ts`.

```ts
parser: { threeLetters: true, twoWords: false },
```

| Setting | What the parser does |
| --- | --- |
| `threeLetters` | Like many classic text adventures, the parser uses only the first three letters of each word in a verb, object name or exit. Words shorter than three letters keep their full spelling. |
| `twoWords` | Limits each action to two whitespace-separated words. Articles and words inside quotes count. `LIFT LATCH THEN GO EAST` fits. `LIFT THE LATCH` does not. |

### How short can a command be?

With `threeLetters` on, you can shorten each word separately. The parser reads `EXAMINE` as `EXA` and `FOUNTAIN` as `FOU`. You can mix short and full words.

| What you type | What happens in *The Orchard* |
| --- | --- |
| `EXAMINE FOUNTAIN`, `EXA FOUNTAIN` or `EXA FOU` | All three examine the fountain. |
| `EX FOU` or `X FOU` | Neither works in *The Orchard*. Type at least the first three letters of EXAMINE, as in `EXA FOU`. |
| `E` | This works once the gate opens. Compass directions have their own shortcuts. |
| `GETKEY` | The parser reads the first three letters of that single word as `GET` and asks “Take what?” Leave a space between the verb and the object, as in `GET KEY`. |

The two settings are independent. *The Orchard* leaves `twoWords` off, so players can still type `GIVE THE BRASS KEY TO MRS FINCH`.

### What happens when words collide?

*The Orchard* gives OPEN both `unlatch` and `unlock` as aliases. They share `UNL` and call the same action. `UNL GAT` raises the latch. `UNL SHE` tries the shed lock. The action still checks which object is present and whether the key is available.

Two **different** verbs sharing a prefix can prevent a game from starting. So can two exit IDs or aliases with the same prefix in one room. Give them distinct spellings, share a handler when the action is the same, or turn off `threeLetters`. The kit has no configurable four-letter minimum. Ambiguous object names are different. `EXAMINE HIVE` asks which hive the player means.

Matching happens before game rules run. Both editions receive the same IDs. Literal answers, exact phrases, prepositions and shell commands have their own matching rules. Test those spellings separately.

**Try it.** Pick a clue in your game. Write down three ways a new player might act on it and one plausible wrong move. Check the replies against the [fair puzzle guide](puzzle-design.md).
