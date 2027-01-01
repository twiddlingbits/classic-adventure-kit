---
title: Understand player commands
description: Learn how a text adventure parser matches verbs, nouns and aliases. Help players use the words they discover in your game.
---

# Understand player commands

When a player types `LIFT THE LATCH` in *The Orchard*, the parser recognizes LIFT as another word for OPEN and LATCH as another name for the gate. The game gets one action. It can now decide whether the gate opens or is already open.

Try `EXAMINE GATE` followed by `OPEN IT`. Then restart and try `RAISE THE GATE LATCH`. All three ways of opening the gate should reach the same rule. This chapter explains how to make that happen in either format.

## Support the words players will try

**For each puzzle, list the different ways a player might describe the same move. Implement those commands as part of the puzzle.** Start with the words in location and object descriptions, clues and replies. Then imagine what someone who has figured out the solution would type without knowing your verb names.

A ribbon sticks out from under the fallen roof in *The Orchard*. What would a player who spotted it ask to do?

| What changes | Commands to try |
| --- | --- |
| Verb | `LIFT ROOF`, `TAKE ROOF`, `GET ROOF` |
| Phrasing | `LOOK UNDER ROOF`, `LOOK UNDER THE ROOF` |
| Name of an object | `RAISE FALLEN LID`, `LIFT WOODEN ROOF` |

Give alternate names to the same object. If different verbs reach the same result, share the part of the rule that changes the world. Make sure a player can finish the game using simple commands in the offline shell. If the right action is hard to express, improve the clue, the vocabulary or the action itself.

Keep the same checks, effects and turn cost for every wording. TAKE ROOF should uncover the key. TAKE KEY should pick it up. Repeating either command shouldn’t produce a second key.

Test representative wordings with [typed commands](testing.md#choose-which-paths-to-test). Ask a [blind playtester](playtesting.md#run-a-blind-playtest) to play without a command list. When a log shows the right idea failing because of the wording, add support and a regression test.

### Test the clue and the wrong object

- **Type what the game suggests.** If the reply mentions a latch, try LIFT LATCH as well as OPEN GATE.
- **Check both objects.** Try OPEN GATE WITH KEY and LIFT LATCH WITH FOUNTAIN. Honor explicit tools and reject an unsuitable one. A default applies only when the player omits the tool.
- **Try a familiar verb with another object.** TAKE ROOF reveals the key. TAKE HIVE needs its own response.
- **Test a follow-up.** Enter TAKE ROOF and GET KEY on separate lines. Check that the first action makes the key visible to the second. When a change needs a decision, return `attention` so a host can stop a planned sequence.
- **Read the scene again.** After lifting the roof, check the ribbon, the glint and the key. Leave, come back and try Undo. No description should point to an object that moved.
- **Separate wording from difficulty.** Isolate a rejected request with the [playtest log](playtesting.md#read-a-playtest-log). Check the recorded action against the player's intention before changing the parser. Keep world rules and vocabulary in the adventure. Only change the shared parser if the same problem occurs in an unrelated example.

## How the parser turns words into IDs

**The parser identifies the verb and objects. The game decides what happens.** In *The Orchard*, two hives are visible. The objects have IDs `red` and `white`.

1. The player types `EXAMINE THE RED HIVE`. The parser recognizes EXAMINE, removes THE and looks for an object in scope.
2. It compares “red hive” with names, IDs and aliases. One object matches. The parser uses the declared ID `red`. It doesn’t construct an ID by joining the words.
3. The TypeScript handler or JSON rule receives `{"verb":"examine","noun":"red"}`. The game decides whether to reveal a glint of brass.

With two visible hives, `EXAMINE HIVE` asks which one. Answer with `RED` or the number of the matching choice, starting at 1. Then `EXAMINE IT` can refer to the same hive. The game never needs to parse the article, adjective or pronoun.

If your descriptions use the same word for two things, give both that alias. In *The Orchard*, the white hive has a tightly strapped lid and the fallen roof is the red hive’s lid. `OPEN LID` asks “Which lid?” Answer `WHITE` or `FALLEN`. The question costs no time. `OPEN WHITE LID` and `LIFT FALLEN LID` each identify one object immediately.

At the shed, `UNLOCK SHED WITH KEY` can become `{"verb":"open","noun":"shed","preposition":"with","target":"brass-key"}`. Read the optional preposition only when it changes what happens, as in putting something IN a box or ON it.

The parser can quote an unrecognized verb or missing object in the player's own words. For a missing space or a wrong adjective, it can suggest names already in scope. A failed match is free. A corrected command costs whatever the action normally costs.

The **host** handles player input and displays the results. The two terminal hosts use the kit’s built-in command parser. A [custom host](hosting.md#use-an-optional-interpreter) can supply its own parser or ask an AI model to interpret unfamiliar wording. A host or [walkthrough](testing.md#write-a-walkthrough-step) can also supply the same IDs directly. The engine still checks whether the player can refer to the objects and applies your rules one action at a time.

For example, [Take a Lantern](https://www.takealantern.com/authoring/classic/hosting/) uses OpenAI’s **GPT-6 Luna** (`gpt-6-luna`) with medium reasoning effort for its optional Classic parser. It can translate “go back and get the ruby” into ordinary moves and a pickup using locations the player has visited. Your game decides whether each action succeeds.

### Help the AI parser understand your game

Imagine a player types “Move the roof so I can see underneath.” How would the parser know that counts as OPEN? The answer is in the public `meaning` of OPEN in both editions of *The Orchard*.

> Open a gate or door, or move something to see underneath.

The description connects the player’s words to an action. It leaves the discovery under the roof to the game.

- **Name things the way players see them.** If a description mentions a latch, include `latch` among the gate’s aliases. Put recurring sights and sounds in the location description if players can act on them. Take a Lantern sends the current scene, available verbs and recent actions with their status. Luna can see that a move was blocked. It doesn’t see the reply the player read or your private rules.
- **Explain what the character does.** Use aliases for other names and `meaning` for intent. In [JSON](json-reference.md#actions-and-time), put `meaning` on the action. In [TypeScript](typescript-reference.md#register-a-verb), include it in the options for `g.action`. If the verb takes no object, set `args` to `"none"`.
- **Describe timing when it matters.** For a location where a bell rings regularly, WAIT might mean “Let a turn pass. To time an action with a recurring sound, wait just before that action.” Leave out which route is safe, what the bell unlocks and any hidden conditions.

Try these requests from the same starting position, several times each. Check which actions ran, their order and the turns spent.

| Player request | What to check |
| --- | --- |
| “Head east as the bell rings.” | If the next ring is still to come, WAIT precedes GO EAST even though the player mentions the bell last. |
| “Go east, then wait for the bell.” | GO EAST comes first. The game can interrupt the sequence. |
| “Sneak east.” | If there’s no way to sneak, the parser should ask for a rephrase. The player hasn’t chosen to use the bell. |

First verify the individual actions in the terminal. Then try the longer phrases in an AI-enabled host. A [walkthrough](testing.md#choose-which-paths-to-test) can check how the game handles an action sequence. Only the live parser test checks how it interprets the sentence.

### Commands and aliases

The two formats share these standard verbs and aliases when enabled. In JSON, add aliases to the main verb. Standard aliases stay active unless you set [`inheritAliases`](json-reference.md#actions-and-time) to `false`. For example, a separate `read` action would normally conflict with EXAMINE. In TypeScript, omit the standard verb when registering your own handler for it.

| Verb | Other spellings |
| --- | --- |
| LOOK | L, LOOK AROUND |
| EXAMINE | X, LOOK AT, READ |
| INVENTORY | I, INV, CHECK INVENTORY, CHECK MY INVENTORY |
| TAKE | GET, PICK UP |
| GO | WALK |
| PUT | INSERT |
| WAIT | Z |
| DROP | PUT DOWN |
| OPEN, CLOSE | None |

Keep [terminal commands](terminal.md#play-and-save) such as SAVE and HELP out of the game vocabulary.

The built-in parser handles **one command per line**. Enter `LIFT LATCH`, read the reply, then enter `EAST`. If you type `LIFT LATCH THEN EAST`, neither action runs. The same applies to commands joined by AND, a comma, a semicolon or a period. To wait twice, enter `WAIT` on two separate lines.

One command can name two objects. For example, `PUT THE LAMP ON THE CHEST` describes one action. A final period is fine. Double quotes preserve the exact text of an answer such as `SAY "Wait THEN run, now."`

For a verb that takes a literal answer, a line of dots and dashes can include spaces. For example, `SIGNAL - . -` passes `- . -` to the game. The game decides which signals it recognizes.

A host using an AI parser can send the whole request for interpretation before any action runs. If the parser cannot reliably interpret the entire line, ask the player to rephrase. A failed interpretation costs no turn.

- The parser recognizes ON, IN, INTO, WITH, USING, AT, TO, FROM, UNDER, THROUGH, OVER, BEHIND, UP TO, AGAINST, BY, DOWN and TOWARD between objects. A complete visible name like POSTER BEHIND DOOR takes precedence over splitting it into two objects. Quote a literal answer to preserve punctuation.

### How matches are chosen

For each command the local parser first tries an answer to a pending question. Otherwise it checks the input limits, explicit magic words, the longest matching verb, then exit shorthand. For example, `SAY XYZZY` uses a registered magic word before an ordinary SAY handler. Magic words require the whole word or alias, even with three-letter matching.

The parser compares words without case or extra spaces and strips a leading A, AN, THE or THAT from object references. It accepts words from the display name, a complete alias, or a display adjective followed by an alias. Give alternatives like “wood” for “wooden” their own aliases. If MY KEY does not match an authored name, the parser tries KEY among items the player carries directly. IT and THEM use the last successful non-travel noun while it remains available.

For example, after EXAMINE LAMP, the parser recognizes the two parts of PICK UP around IT. PICK UP is a TAKE alias, and IT refers to the lamp. The handler receives the lamp’s ID. A refusal leaves the earlier reference in place. After UNLOCK GATE WITH KEY, IT refers to the gate. Name the key explicitly to pick it up. When the reference is missing or unavailable the parser asks which object you mean. This local shortcut stays out of the AI briefing.

The parser resolves names before giving the host an action. For example, `EXAMINE HIVE` can lead to “Which hive?” Once the player answers `WHITE`, the action names the exact object ID `white`. A [direct action](hosting.md#supply-actions-and-read-results) must already contain IDs. The engine checks those IDs against the current world.

The host chooses how to interpret player input. A host can [plan several actions](hosting.md#plan-several-actions-in-the-host) from a request. A game defines what each action does. Keep the same actions available through ordinary commands such as WAIT followed by EAST on the next line. The offline parser will never insert WAIT to solve a puzzle.

With GO enabled, use an exit ID, name or alias, or a direction alone. Movement phrases can include a leading TO, INTO, FOR, TOWARD or TOWARDS, as in GO TO THE ORCHARD after opening the gate, when the destination is an exit name or alias. An exact exit name or alias takes precedence. The abbreviations N, NE, E, SE, S, SW, W, NW, U and D expand to compass directions, up and down. A direction alone needs a visible matching exit to succeed.

### Traditional input limits

Both editions of *The Orchard* use the same two optional settings. Each defaults to `false`. Set them on the game definition, alongside `start` and `locations`.

**JSON** — add this field to `adventure.cak.json`.

```json
"parser": {"threeLetters": true, "twoWords": false}
```

**TypeScript** — put this property inside `defineGame({ … })` in `game.cak.ts`.

```ts
parser: { threeLetters: true, twoWords: false },
```

| Setting | What the parser does |
| --- | --- |
| `threeLetters` | Like many classic text adventures, the parser uses only the first three letters of each word in a verb, object name or exit. Words shorter than three letters keep their full spelling. |
| `twoWords` | Limits each action to two whitespace-separated words. Articles and words inside quotes count. `LIFT LATCH` and `GO EAST` each fit on their own line. `LIFT THE LATCH` does not. |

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

Two **different** verbs sharing a prefix can prevent a game from starting. So can two exit IDs or aliases with the same prefix at one location. Give them distinct spellings, share a handler when the action is the same, or turn off `threeLetters`. The kit has no configurable four-letter minimum. Ambiguous object names are different. `EXAMINE HIVE` asks which hive the player means.

Matching happens before game rules run. Both editions receive the same IDs. Literal answers, prepositions and shell commands have their own matching rules. Test those spellings separately.

**Try it.** Pick a clue in your game. Write down three ways a new player might act on it and one plausible wrong move. Check the replies against the [fair puzzle guide](puzzle-design.md).
