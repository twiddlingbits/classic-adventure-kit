# Classic Adventure Kit

**Draft requirements for review**

Classic Adventure Kit is a simple TypeScript framework for writing and testing text adventures in the tradition of *Colossal Cave Adventure*, *Zork* and Scott Adams’s *Adventureland*. Players explore by typing commands, collecting objects and working out how to use them to solve puzzles.

The kit gives programmers and AI coding assistants a set of tested building blocks for the mechanics that most adventures share. Authors describe rooms and objects as data and write ordinary TypeScript functions for their puzzles and story.

For example, when a player takes a brass key, the kit moves it from the room to the player’s inventory. The author decides which lock it fits and what happens when the gate opens. Reusing the same tested code for taking, dropping, saving and restoring objects helps prevent mistakes such as a key appearing in two places after an undo.

The program that runs the adventure and presents it to the player is the **host**. Two included Node.js hosts let authors play their game as they write it. The plain text shell can also run a scripted walkthrough. The ANSI terminal keeps the room and inventory in view above the conversation.

The same adventure can run unchanged in a browser or on a server such as the one behind Take a Lantern. A host can use the supplied parser or ask an AI model to translate everyday language into game commands. In either case, the author’s TypeScript determines the outcome.

## 1. A simple host

A scrolling terminal needs just three things. Start the game, display the returned text and send the player's next line. The kit supplies a default parser and handles the conversation, including follow-up questions. A host can replace the parser or send a structured action directly.

### One adventure, any host

Distribute `classic-adventure-kit` on npm with TypeScript types, an author guide, a one-file example adventure, its tests and two Node.js shell hosts.

An adventure’s entry file exports a single typed adventure definition as its default export. It supplies a stable game ID, title, starting location ID, locations, objects, initial author variables and a function that registers actions and events. A larger game can split these across ordinary TypeScript modules.

Loading the definition starts no game and performs no input or output. Each host uses the same definition to start independent sessions. The adventure and core library run without a terminal, Node.js APIs, a network connection or an AI service.

Both shells accept the path to the same TypeScript entry file. The guide must show the exact commands to install the kit, play the example in either shell, pipe a walkthrough into the plain text shell and run the tests. Authors need no wrapper or custom build script for these steps.

### Three initial hosts

| Host | Implementation owner | Purpose |
| --- | --- | --- |
| Plain text shell | Classic Adventure Kit | Play in a scrolling terminal or pipe commands and replies through another program. |
| ANSI terminal | Classic Adventure Kit | Play with a persistent room display and command area. |
| Take a Lantern | Take a Lantern website | Play from the catalog on desktop or phone, with the site's navigation, saves and optional AI parsing. |

**Plain text shell.** Run a game with Node.js. Send player input one line at a time through standard input. Print the title, opening, replies and prompts to standard output in order. Use no escape sequences, cursor positioning or screen clearing. Accept piped input without requiring a keypress, send diagnostics to standard error and exit cleanly at end of input. A script must be able to play a complete game.

**ANSI terminal.** The layout takes inspiration from the Micro Adventure games on the TRS-80. Keep the current room and description at the top, with visible objects, exits and inventory clearly grouped. Show the conversation below, with a command line at the bottom. Use restrained color and clear labels. Support command history, scrollback and resizing without losing a draft or repeating a turn. Stack or collapse panels at narrow widths.

Share command handling, the parser, save files and undo behavior with the plain text shell. Fall back to the text stream when cursor control is unavailable. Allow the player to select plain text explicitly.

One possible terminal layout, with the middle section scrolling independently

```text
  THE ORCHARD                                         Turn 12
  Two hives stand under a pear tree. A gate leads east.

  HERE       White hive · Red hive          EXITS   East · South
  CARRYING   Brass key · Lantern
  ────────────────────────────────────────────────────────────
  › take key
  You pick up the brass key.

  › examine white hive
  A steady humming comes from inside.
  ────────────────────────────────────────────────────────────
  › _
```

**Take a Lantern.** Implement this host in the website repository. It owns catalog integration, the responsive player, session storage, access controls and any paid parser service. Support direct links, begin or resume, a title screen, typed commands, selectable objects and exits, undo, restart and a return to the catalog. Keep the transcript readable alongside the current scene and inventory. A click and its equivalent typed command must produce the same result. Reuse the current Classic presentation where practical.

The two shells must exchange saves. Verify browser compatibility by running the example entirely in a browser. A standalone web player is outside the initial three hosts.

## 2. Title, text and structured display

An adventure supplies a title and can include credits, instructions, a title picture and a prompt to begin. Supply a text equivalent for a picture. A terminal can print a title and wait for Enter. A graphical host can display the picture and a Start button. Starting or dismissing the title costs no time. Run the opening once per new game. Restoring a game returns directly to its saved point.

Produce both kinds of display from the same playthrough.

- **Scrolling text.** Return the complete reply in reading order, including prompts and deliberate line breaks. A host can print it as received.
- **Structured display.** Return ordered messages and the outcome of each action. Let the host query the current player view at any time. Include the screen or prompt, location name and description, visible objects, known exits, inventory, turn count, any public score or objective, pending choices and game outcome. Keep stable public references for selecting things.

The host can refresh a panel without extracting facts from prose or issuing LOOK or INVENTORY. Reading the view never runs game events, changes pronoun references or advances time.

## 3. What the parser sends

The engine accepts **one action per call**. Only the verb is required. A preposition distinguishes PUT COIN IN BOX from PUT COIN ON BOX.

| Command | Verb | Noun adjective | Noun | Preposition | Target adjective | Target |
| --- | --- | --- | --- | --- | --- | --- |
| LOOK | look | | | | | |
| LOOK HIVE | look | | hive | | | |
| LOOK WHITE HIVE | look | white | hive | | | |
| USE SWORD ON RED DRAGON | use | | sword | on | red | dragon |
| PUT GOLD COIN IN BOX | put | gold | coin | in | | box |

The parser identifies the words and their roles. The kit resolves names, adjectives, aliases and public references against the current world. Typed commands, UI selections and AI tool calls all go through the same checks and action handlers. Supplying an object ID never bypasses a check.

The kit determines which objects the player can name from the visible scene and inventory. It checks reach and possession as required by the action. A visible object can be examined even when the player cannot reach it. Hidden objects and objects placed nowhere are unavailable to the player. Recheck both the noun and the target on every action.

### Default parser

- Accept one-word commands, two-word commands and longer phrases. Ignore case and ordinary articles. Recognize synonyms, direction abbreviations and prepositions.
- Support a traditional two-word setting that accepts a verb and at most one noun per action. Ask the player to rephrase if a command exceeds that form.
- Support matching by the first three letters of each vocabulary word. Shorter words retain their full spelling. With both settings enabled, GET LAMP and GET LAM match. Flag conflicting vocabulary at authoring time. If several visible objects still match, ask which one.
- Support compound commands and pronouns from the first release. Recognize THEN, punctuation and unambiguous AND between commands. Distinguish a list of objects from a new verb. Resolve IT, THEM and other supported pronouns against recent, still identifiable objects. Ask when the reference is unclear.
- A clarification such as “Which hive?” accepts a short reply such as WHITE. Preserve the pending action until answered or superseded by a new command. No time passes while asking.

### Low-cost AI parser

Give a host two ways to discover vocabulary. It can enumerate all registered verbs and synonyms for author tools, or request a compact public briefing for one move. Keep these separate so a parser never needs the adventure source or solution.

| Include in the briefing | Purpose |
| --- | --- |
| Public verbs, aliases, short meanings and accepted word patterns | Map “pick up” to TAKE and distinguish the object being used from the target. |
| Visible and carried objects with short references, names and distinguishing adjectives | Identify “the red one” and distinguish two keys. |
| Current location, known routes and directions | Match “head back up the path” to a known exit. |
| Recent referents and any outstanding question or choices | Interpret IT or an answer such as WHITE without sending the transcript. |

Keep stable vocabulary reusable across calls. Send only the facts needed to resolve the request. Exclude hidden objects, secret verbs, puzzle conditions, private variables and predictions of which actions will succeed.

Expose one small action tool using the same fields as the default parser. The model interprets the player's words. It can propose an action or request clarification. It never writes game state, invents additional moves, decides success or rewrites the author's response. The host checks the proposal’s format and sends it through the kit’s usual action checks.

A clear simple command should need at most one model response and no second narration call. A host can handle recognized commands locally for zero model calls. For compound input, a host may accept several ordered tool calls from one response and resolve each against the updated view. A rejected call or a retried request must never spend an extra turn.

## 4. Compound commands and action results

The **host** owns the sequence. The kit supplies a reusable command runner so each host can send a whole line without writing its own loop. The **engine** sees only the current action. It has no queue, count of remaining actions or interrupt flag.

Each action returns its text, a status, the number of turns spent and any choices or final outcome. Success and elapsed time are independent.

| Status | Meaning | Example |
| --- | --- | --- |
| `ok` | Completed normally. The runner may continue. | The player takes a key. |
| `blocked` | The game understood the attempt and refused it. It can still cost time. | The door is locked. |
| `clarify` | The player must resolve an ambiguity. Free. | Which key? |
| `unknown` | The game could not interpret the action. Free. | An unrecognized verb. |
| `attention` | The action completed but the situation calls for a fresh decision. | A bridge collapses and the player lands in a river. |
| `ended` | Play finished. Report victory, defeat or quit. | The player escaped. |

**Continue only after `ok`.** Keep completed actions and their messages. Discard the unused remainder on any other status. A clarification retains just the action in question. Recheck every reference after each action. A final outcome takes priority over any other status.

For TAKE KEY THEN UNLOCK DOOR WITH IT THEN GO EAST, resolve IT after taking the key. If the lock jams, the player keeps the key and stays outside. The runner displays both replies and skips GO EAST. If the first action triggers a trap, return `attention` or `ended` and skip both later actions.

## 5. Standard actions and time

Supply a small set of actions that work from the world definitions alone. Authors can extend or replace them, register new verbs and aliases, and supply an unknown-verb handler.

| Standard action | Default behavior | Turns |
| --- | --- | --- |
| LOOK, L | Describe the current location, visible objects and known exits. | 0 |
| EXAMINE, X, LOOK AT | Describe an identified object. LOOK HIVE is shorthand. | 0 |
| INVENTORY, I | List carried objects. | 0 |
| GO, named directions and their abbreviations | Follow an exit, including compass directions, UP, DOWN, IN and OUT. | 1 |
| TAKE, GET, PICK UP | Carry a reachable portable object. | 1 |
| DROP | Put a carried object in the current room. | 1 |
| WAIT, Z | Let one turn pass without moving. | 1 |

Puzzle verbs such as USE, GIVE or UNLOCK have author-defined behavior. HELP, SAVE, RESTORE, UNDO, RESTART and QUIT are host controls and take no game time.

### Adding a rule to a standard action

An author can add a condition to a standard action without reimplementing it. The condition reads the current state and either refuses the attempt with an explanation or lets the standard action proceed. Checking a condition never changes the world or spends a turn.

A stone fountain can be examined but has `portable = false`. The standard TAKE action refuses it without any author code.

A brass key behind a barred gate has `portable = true`. EXAMINE KEY works. While the gate is shut, the author’s condition on TAKE KEY returns “You can’t reach through the bars.” Once the gate opens, the condition lets the kit perform its usual checks and move the key into inventory exactly once.

An author can also replace the action handler entirely. The kit still resolves references, checks which objects the player can name and manages the turn. Only one handler performs the action.

### The clock

Expose the number of completed turns to handlers and hosts. It starts at zero. Each action costs zero or one turn. Two timed actions on one line cost two turns. Reading or refreshing the display is always free.

The table gives the default costs for successful actions. Blocked attempts are free by default. An author can set a different cost for either outcome before the turn starts. In *Ruins at Time's Edge*, typing INVENTORY can use up the player’s chance to act. Displaying the inventory panel still costs nothing.

A host or game can request a single idle turn through the same time progression as WAIT. A longer wait repeats idle turns, stopping at the first event that needs attention or ends play.

An author can maintain a separate story clock. In *Germany 1942*, WAIT advances the day/night counter directly and a periodic clock can advance it again. A single WAIT can therefore change the story clock twice while consuming one game turn. Save both clocks and any partial interval.

### Order of events

Run the game-start hook once per new game. Hooks for the same event run in registration order. Resolve each action in this order.

1. **Resolve the request.** Check the verb and references. Return `unknown` for an unrecognized verb, `clarify` for an ambiguity or `blocked` for a stale or unavailable reference. These results spend no time and run no gameplay hooks.
2. **Decide whether the attempt is allowed and what it costs.** Evaluate the author’s conditions and applicable standard checks without side effects. Fix the cost before running any hooks.
3. **Start the turn** if the attempt costs time. Run the turn-start hook with the count of previously completed turns.
4. **Resolve the attempt.** For an allowed action, run the before-action hook, the handler and the after-action hook in that order. During movement, run the leave hook in the old room, change the player’s location and run the enter hook in the new room. For a refusal, record the explanation and skip the handler and action hooks.
5. **Finish the turn** if it started. Increment the count once, then run the turn-end hook with the new count. A timed refusal therefore advances the world even though the attempted action failed.
6. **Report the result.** Return the ordered messages, elapsed turns and final status. An event that calls for `attention` lets the current action finish and stops the runner from starting the next one.

If an action or hook ends play, stop immediately. Count any turn already started exactly once, skip remaining gameplay hooks, run the game-end hook once and return `ended`. An ending takes precedence over every other result.

## 6. Writing an adventure

Define locations and objects as plain JSON-compatible records, inline or in files. Give each its own stable ID. Report duplicate IDs, an unknown starting location, missing exit destinations and invalid starting placements before play.

- **Locations.** Define descriptions and exits. Query the current room, move the player, change descriptions or exits, and enumerate objects present.
- **Objects.** Define names, adjectives, aliases, descriptions, a boolean `portable` flag and starting placement. An object can be in a room, carried or **nowhere**. Nowhere means the object still exists but has no placement, is absent from public views and cannot be targeted. A handler can introduce it later or remove it again.
- **Inventory.** Support starting equipment, taking, giving, dropping and checking possession. Moving an object updates its placement once. Authors never synchronize separate room and inventory lists.
- **Handlers.** Use ordinary TypeScript functions for actions, puzzles and events. Emit messages in order, preserve intentional wording and line breaks, and support victory, defeat and quit.

### Two kinds of state, one save

**Framework state** includes placements, player location, changes to rooms, exits and objects, turn count, prompts, outcome and the random sequence needed to resume play.

**Author variables** hold integers and native TypeScript booleans. Declare them once with initial values such as `oil = 27`, `gateOpen = false` and `wormAttacks = 0`. Infer names and types so TypeScript catches misspellings and attempts to assign a number to a boolean. Reject unknown names, fractional numbers and mismatched types, including on restore. Preserve both `0` and `false` through saves and undo.

Use normal TypeScript property access, assignment, arithmetic, conditions, loops, functions and modules. The kit handles session isolation, validation, persistence and reproducible randomness. It needs no separate rule language, variable registry, arithmetic helpers or general event framework. A handler can decrement `state.oil` directly. Keep changing game data in session state so saves and undo are complete.

Every playthrough has its own state. The host can capture an independent, serializable snapshot, restore one or reset to a new game. A snapshot includes both kinds of state, game identity, format version and any parser context needed to resume a question or pronoun. Reject incompatible saves without altering the current game. Restore and undo never replay opening or timed events. Hosts own save slots, transcript and undo history. By default one undo reverses the completed portion of the last game-changing input line.

## 7. Hosting and trust

Choose the execution location independently of the parser. Either delivery mode can use the default parser without any AI calls.

| Delivery mode | When to choose it | What stays private |
| --- | --- | --- |
| Browser | A reviewed game can ship to the player. Run it locally and save on the device. | Assume a player can inspect the delivered code and alter local progress. Keep credentials out of the bundle. |
| Function and database | The host needs to control progress, keep unpublished rules off the client or support durable server saves. | The function loads the player's saved session, validates the action, commits the result once and returns only public output. |

For Take a Lantern, start with the existing function and database model for reviewed, trusted games that need it. A browser game can use a separate server function just for AI parsing. Keep model credentials, request limits and spending controls on the server. A database alone cannot protect the site from executable game code. Source published in a public catalog is readable regardless of where it runs.

Authors may submit TypeScript adventures alongside AI Adventure modules in the shared Take a Lantern catalog. Review source and dependencies before publishing. Never run arbitrary submissions with the site's authority or secrets. If the site accepts third-party browser code outside its trust boundary, isolate it on a separate origin with a restricted interface. Historical programs and interpreters belong in the [Classic Adventure Collection](https://github.com/twiddlingbits/classic-adventure-collection).

## 8. Acceptance examples

### A test an author can copy

Ship ordinary TypeScript tests alongside the one-file adventure. Start a session with a fixed random seed, send commands and use standard assertions on the returned messages, status and session state. An author can run these tests without starting a terminal or parsing its display.

For the barred gate example, begin in the courtyard at turn zero with empty inventory, the gate closed and a visible brass key beyond the bars. The author supplies OPEN GATE and the condition on TAKE KEY. Run these commands in sequence.

| Input | Expected reply | Status | Turn count | Location | Inventory |
| --- | --- | --- | --- | --- | --- |
| EXAMINE KEY | A brass key hangs on a hook. | `ok` | 0 | Courtyard | Empty |
| TAKE KEY THEN GO EAST | You can’t reach through the bars. | `blocked` | 0 | Courtyard | Empty |
| OPEN GATE | The gate swings open. | `ok` | 1 | Courtyard | Empty |
| TAKE KEY | You pick up the brass key. | `ok` | 2 | Courtyard | Brass key |
| GO EAST | You enter the orchard. | `ok` | 3 | Orchard | Brass key |

Also assert that the blocked attempt leaves the key on its hook, OPEN GATE changes `gateOpen` to `true` and the successful TAKE removes the key from the room. Repeating the test in a fresh session with the same seed must give the same results.

### Kit acceptance

Test a clean installation of the packed npm artifact before release. These checks run offline without the website repository, a model account or historical game files.

- Run the same example through a pipe, the ANSI terminal and a browser using the core library. Starting from the same snapshot, equivalent actions produce the same authored text, outcomes and state. The browser test must work without Node.js APIs.
- Display the title, start, resize or refresh and resume. Confirm one opening, no time spent and no lost input. Switch shells using the same save.
- Try GET LAM in three-letter mode, resolve two matching lamps and use a pronoun in the next action. Confirm the parser never silently chooses between ambiguous objects.
- EXAMINE works on both the fountain and the key. TAKE always fails for the fountain and succeeds for the key only after the gate opens. Confirm identical results for typed input, a direct action with a public reference and a simulated AI tool call.
- Check the briefing for hidden information. Reject a stale reference and replay a duplicate request without applying it twice.
- Compare a free refusal with a timed refusal. Only the timed refusal runs the clock hooks. Verify the order of hooks during movement. End the game in a turn-start hook during a compound command and confirm one counted turn, one ending and no further actions.
- Try a compound command that succeeds, one that is blocked halfway through and one that triggers unexpected travel. Verify elapsed turns, discarded actions and undo.
- Save with a burning lamp, a carried key and a bow nowhere. Introduce the bow, drop the key and wait until the lamp goes out. Restore and verify placements, timers, integer and boolean values and the next random outcome.
- Play two sessions side by side. Reset one and try an incompatible save. The other session must remain unchanged.

### Checks for hosts and individual adventures

These checks belong to the projects using the kit. They are independent of the npm package release.

- **Take a Lantern.** In the website repository, check catalog links, begin and resume, clicks versus typed commands, saves and the responsive layout. Compare browser and server play with both shells. Test live AI parsing and spending controls separately when the site uses a paid provider.
- **Historical adventures.** Compare a TypeScript edition of *Ruins at Time's Edge* with the 214 historical cases, distinguishing parser differences from game behavior. Check the *Germany 1942* clock at a boundary where WAIT and a periodic event both advance it.
