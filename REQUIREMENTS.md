# Classic Adventure Kit

**First playable version** · [Plan](PLAN.md) · [How the kit works](docs/architecture.md) · [Verification and changes](docs/verification.md)

The TypeScript and JSON rules engines share a single-action lifecycle and two terminal hosts. Take a Lantern remains a future host. The two Colossal Cave ports follow a personal playtest of the first 13 ports.

Classic Adventure Kit is a simple TypeScript framework for writing and testing text adventures in the tradition of *Colossal Cave Adventure*, *Zork* and Scott Adams’s *Adventureland*. Players explore by typing commands, collecting objects and working out how to use them to solve puzzles.

The kit gives programmers and AI coding assistants a set of tested building blocks for the mechanics that most adventures share. Authors describe rooms and objects as data and express puzzles as TypeScript functions or JSON rules.

For example, when a player takes a brass key, the kit moves it from the room to the player’s inventory. The author decides which lock it fits and what happens when the gate opens. Reusing the same tested code for taking, dropping, saving and restoring objects helps prevent mistakes such as a key appearing in two places after an undo.

The program that runs the adventure and presents it to the player is the **host**. Two included Node.js hosts let authors play their game as they write it. The plain text shell accepts piped commands. The ANSI terminal keeps the room and inventory in view above the conversation. Authors can save walkthroughs as JSON and run them automatically to catch changes in the game’s behavior.

The same adventure can run unchanged in a browser or on a server such as the one behind Take a Lantern. The supplied parser handles familiar commands locally. A host can ask an AI model to interpret unfamiliar phrasing. The authored game determines the outcome and supplies the text.

## 1. A simple host

A scrolling terminal starts the game, displays the returned text and sends the player’s next line to the kit’s command runner. The runner handles parsing, compound commands and follow-up questions. A host can also submit a structured action directly.

### The interface between the game and host

Both shells use the exported [`GameSession<Save>` interface](src/host-interface.ts). It describes public actions, results, the player view, the parser briefing and session controls. Use both `format` and `gameId` for storage identity. Only the engine that produced a save needs to understand its contents. Both formats support this interface. Reject cross-format restores even when game IDs match.

### One adventure, any host

Distribute `classic-adventure-kit` on npm with TypeScript types, author guides, one example written in both formats, its tests, a command-line walkthrough runner and two Node.js shell hosts.

Each adventure supplies an ID, title, starting room, rooms, optional objects and declared initial variables. The author chooses one of two formats. A paired example keeps `game.ts`, `adventure.json` and one `tests/` directory together.

- **TypeScript** exports a typed definition with a registration function. Authors can split a game into modules and use normal calculations, pattern matching and custom logic. See the [TypeScript guide](docs/authoring.md).
- **JSON rules** are standalone data. Validate field names, references, types and effects. Support common puzzles with ordered conditions, blockers, state updates, movement, descriptions and endings. Keep custom code, general parameter dictionaries and Game Master instructions outside the format. See the [rules reference](docs/json-rules.md). There is no compatibility layer for AI Adventure's earlier JSON schema.

Both implementations use the same default actions, parser, clock, state model, host and tests. JSON evaluates its own rules directly. Implementing it with TypeScript game callbacks is a separate design question. Prefer TypeScript for unusual mechanics over expanding JSON into a programming language.

Loading the definition starts no game and performs no input or output. Each host uses the same definition to start independent sessions. The adventure and core library run without a terminal, Node.js APIs, a network connection or an AI service.

The command is `cak`. Use `cak play <game.ts>` or `cak p <game.ts>` for a scrolling shell. Add `--ansi` for the fixed scene. Use `cak test <game.ts>` or `cak t <game.ts>` for walkthroughs. The game is selected at runtime.

Both shells and the test runner accept a path to either format. The guide must show the exact commands to install the kit, play the example in either shell, pipe commands into the plain text shell and run the JSON walkthroughs and TypeScript tests. Authors need no wrapper or custom build script for these steps.

### Three initial hosts

| Host | Implementation owner | Purpose |
| --- | --- | --- |
| Plain text shell | Classic Adventure Kit | Play in a scrolling terminal or pipe commands and replies through another program. |
| ANSI terminal | Classic Adventure Kit | Play with a persistent room display and command area. |
| Take a Lantern | Take a Lantern website | Play from the catalog on desktop or phone, with the site's navigation, saves and optional AI parsing. |

The two shells must exchange saves. Verify browser compatibility by running the example entirely in a browser. A standalone web player is outside the initial three hosts.

#### Plain text shell

Run a game with Node.js. Send player input one line at a time through standard input. Print the title, opening, replies and prompts to standard output in order. Use no escape sequences, cursor positioning or screen clearing. Accept piped input without requiring a keypress, send diagnostics to standard error and exit cleanly at end of input. A script must be able to play a complete game. In an interactive terminal, wrap prose at word boundaries with a readable line length. Leave a pipe’s line breaks intact.

#### ANSI terminal

The layout takes inspiration from the Micro Adventure games on the TRS-80. Keep the current scene above a single divider. Only the conversation scrolls. Keep the command line and any question awaiting an answer visible together.

The [brass key walkthrough](#json-walkthrough-tests) brings the player to this scene after three turns. Answering “Which hive?” and examining the hive cost no time.

```text
The orchard                                      Turns 3

You stand beneath a pear tree. Beyond the hives, a
path winds south. An open gate leads back west.

You see     White hive, red hive
Exits       West, south
Carrying    Brass key
────────────────────────────────────────────────────────
> go east
You enter the orchard.

> examine hive
Which hive?

> white
A steady humming comes from inside.

> _
```

- Preserve the author’s capitalization and point of view. Lead with the room name and description. Show completed turns discreetly at the right. Use restrained color.
- Give visible objects, known exits and inventory separate rows. Omit an empty **You see** row. Use **Exits** with “none known” and **Carrying** with “nothing” when appropriate.
- Use a simple `>` prompt. Support command history and scrollback. Preserve the draft, cursor and pending question through scrolling and resizing.
- Wrap each list independently on narrow screens. Keep distinguishing words such as “white” and “red” visible. If space runs out, prioritize the latest reply and input. Let the player inspect the full scene and inventory from the public view without issuing a command or spending a turn.

Share command handling, the parser, save files and undo behavior with the plain text shell. Fall back to the text stream when cursor control is unavailable. Allow the player to select plain text explicitly. In the ANSI shell, F2 shows the full scene, Page Up and Page Down scroll the conversation, and the up and down arrows recall commands. Keep the prompt near the latest reply.

#### Take a Lantern

Implement this host in the website repository. It owns catalog integration, the responsive player, session storage, access controls and any paid parser service. Support direct links, begin or resume, a title screen, typed commands, selectable objects and exits, undo, restart and a return to the catalog. Keep the transcript readable alongside the current scene and inventory. A click and its equivalent typed command must produce the same result. Reuse the current Classic presentation where practical.

## 2. Title, text and structured display

### Title screen

Every adventure supplies a text `title`. Authors can add ANSI `titleArt`. The host shows the title alone if the art cannot fit legibly or the host lacks styling support. Put credits and instructions in the opening text. Take a Lantern can use its catalog cover independently.

The terminal and Take a Lantern share the same artwork. Preserve fixed-width Unicode characters, spaces and line breaks without wrapping. Support color, emphasis and reset codes. Ignore other terminal controls and treat the artwork as text, including characters that resemble HTML.

- **ANSI terminal.** Reset the styling before displaying the opening text.
- **Take a Lantern.** Render the art as preformatted, selectable text in a monospace font. Keep the Start button accessible.

The host supplies any prompt or button to begin. Piped input and automated tests start without consuming the first command. Dismissing the title costs no time. Run the opening once per new game. Restoring a game returns directly to its saved point.

### Play display

Produce both kinds of display from the same playthrough.

- **Scrolling text.** Return the complete reply in reading order, including prompts and deliberate line breaks. A host can print it as received.
- **Structured display.** Return ordered messages and the outcome of each action. The host calls `getPlayerView()` on the session to populate or refresh its panels after starting, acting, restoring or resizing.

`getPlayerView()` returns the current screen and its public content. On the title screen this includes `title` and any `titleArt`. During play it includes the location name and description, visible objects, known exits, inventory, turn count, any public score or objective, current prompt, pending choices and game outcome. Give selectable items stable public references. Keep objects inside an accessible carried container in `packed`, separate from items the player holds directly.

The host can read the view at any time. Reading it never issues LOOK or INVENTORY, runs events, changes game state or pronoun references, or advances time.

## 3. What the parser sends

An action requires `verb`. Optional fields are `nounAdjective`, `noun`, `preposition`, `targetAdjective`, `target` and `literal`. Both formats can give a verb a short public `meaning` to distinguish the intended action without disclosing its solution.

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

### Literal text arguments

An author can register a verb that accepts a `literal` string in place of the noun. Preserve the player’s spelling, capitalization and leading zeros. Apply vocabulary matching and three-letter abbreviations only to the command words. A literal can still be followed by a preposition and a target, which the kit resolves normally.

| Command | Literal passed to the handler | Target |
| --- | --- | --- |
| `ENTER 0015` | `0015` | |
| `SAY XYZZY` | `XYZZY` | |
| `WRITE HELLO ON PAPER` | `HELLO` | Paper |
| `SAY "Wait THEN run"` | `Wait THEN run` | |

Use double quotes around a phrase. Strip the enclosing quotes and treat everything inside as one argument, including command separators. The default parser, direct actions and AI tool calls use the same `literal` field.

### Default parser

- Accept one-word commands, two-word commands and longer phrases. Ignore case and ordinary articles outside literal text. Recognize synonyms, direction abbreviations and prepositions.
- Support a traditional two-word setting that accepts a verb and at most one noun or single-word literal per action. Ask the player to rephrase if a command exceeds that form.
- Support matching by the first three letters of each vocabulary word. Shorter words retain their full spelling. With both settings enabled, GET LAMP and GET LAM match. Flag conflicting vocabulary at authoring time. If several visible objects still match, ask which one.
- Support compound commands from the first release. Recognize THEN, commas, periods and an unambiguous AND between commands outside quoted text. Require an explicit verb for each action. For a list such as TAKE KEY AND LAMP, ask the player to use TAKE KEY THEN TAKE LAMP before moving either object.
- Resolve pronouns against recent objects the player can still identify. In TAKE KEY THEN DROP IT, IT refers to the key. In TAKE GLOVES THEN WEAR THEM, THEM refers to the pair of gloves. Ask when the reference is unclear.
- A clarification such as “Which hive?” accepts a short reply such as WHITE. Preserve the pending action until answered or superseded by a new command. If both item and destination are ambiguous, resolve each separately. Restore either question with the save. No time passes while asking.

### Low-cost AI parser

Try the default parser first for each command. If it recognizes an action, let the kit resolve it, including any ambiguity or refusal. Use the optional AI parser only for unfamiliar phrasing. For example, TAKE KEY works locally. “Please pick up that little brass key for me” can use the model.

The kit lets hosts and author tools enumerate registered verbs and synonyms. For each AI request, combine reusable vocabulary with relevant facts from the latest `getPlayerView()` and the current command. Keep this briefing separate from the player’s display, hints and suggestions.

| Include in the briefing | Purpose |
| --- | --- |
| Registered verbs, including magic words, aliases, short meanings and accepted arguments | Recognize a player’s intent and distinguish an object, a target and literal text. |
| Visible and carried objects with short references, names and distinguishing adjectives | Identify “the red one” and distinguish two keys. |
| Current location, known routes and directions | Match “head back up the path” to a known exit. |
| Recent referents and any outstanding question or choices | Interpret IT or an answer such as WHITE without sending the transcript. |

Supply one host callback for interpretation. If it declines or fails, stop the line at that command and retain earlier results. An optional numeric reply can also resolve a choice. Only the verbs and aliases, accepted argument conventions, visible references and public scene are available to the interpreter. Pass a literal exactly as supplied in the current command.

Use descriptive verb names such as `insert-fare`. Keep hidden objects and locations, puzzle conditions, private variables, solution instructions and predicted results out of the briefing.

Expose one action tool with the same fields as the default parser. The model can propose one action for the current command or decline to choose. The kit validates the proposal against the current world and handles any clarification. If neither parser recognizes the request, return `unknown`. The model cannot invoke host controls, add moves, change state, decide success or write the reply. No narration call is needed.

### Magic words and puzzle answers

If an author registers PLUGH and XYZZY as verbs, the parser can recognize both by name. The briefing explains how to recognize an attempt and leaves out where each word works and what it does. The player must supply the word. The kit verifies it against the original text of the current command before accepting the action. Apply the same check to literal puzzle answers, preserving spelling and leading zeros.

- PLUGH and SAY PLUGH are explicit attempts. A question such as “What does PLUGH mean?” or a negation such as “Don’t say PLUGH” never invokes the spell.
- For SAY THE MAGIC WORD, ask which word. Never fill it in from the briefing, an earlier move or another command on the same line.
- To keep a password out of the vocabulary, register a neutral verb such as CHANT and check its literal argument in the game.

## 4. Compound commands and action results

The kit’s command runner handles one line of input. The engine handles one action per call.

- **After `ok`**, the runner takes the next command on the same line, if any, resolves it against the updated game and executes it.
- **After any other status**, the runner keeps the results so far and discards all remaining commands on that line. For `clarify`, it retains just the action awaiting an answer. Answering the question never restarts the discarded commands.

| Status | Meaning | Example |
| --- | --- | --- |
| `ok` | Completed normally. | The player takes a key. |
| `blocked` | The game understood the attempt and refused it. It can still cost time. | The door is locked. |
| `clarify` | The player must resolve an ambiguity. Free. | Which key? |
| `unknown` | The game could not interpret the action. Free. | An unrecognized verb. |
| `attention` | The action completed but the situation calls for a fresh decision. | A bridge collapses and the player lands in a river. |
| `ended` | Play finished. Report victory, defeat or quit. | The player escaped. |

The runner returns the results in order. The line’s reply combines their messages, its status is the last result’s status and its cost is the sum of the turns spent. One undo reverses all changes from that line. The included runner keeps up to 100 such lines by default. Hosts can change the limit or set it to zero. Pure observations and changes to focus or a pending question alone do not consume an undo slot. Restoring a save starts a fresh history.

For TAKE KEY THEN UNLOCK DOOR WITH IT THEN GO EAST, resolve IT after taking the key. If the lock jams, the player keeps the key, sees both replies and stays outside. GO EAST never runs.

## 5. Standard actions and time

Supply a small set of actions that work from the world definitions alone. Authors can extend or replace them and register new verbs and aliases.

| Standard action | Default behavior | Turns |
| --- | --- | --- |
| LOOK, L | Describe the current location, visible objects and known exits. | 0 |
| EXAMINE, X, LOOK AT | Describe an identified object. LOOK HIVE is shorthand. | 0 |
| INVENTORY, I | List carried objects. | 0 |
| GO, named directions and their abbreviations | Follow an exit, including compass directions, UP, DOWN, IN and OUT. | 1 |
| TAKE, GET, PICK UP | Carry a reachable portable object. | 1 |
| DROP | Put a carried object in the current room. | 1 |
| WAIT, Z | Let one turn pass without moving. | 1 |

Puzzle verbs such as USE, GIVE or UNLOCK have author-defined behavior.

Authors may customize the reply to an unrecognized verb. This only changes the message. The result remains `unknown`, no time passes and the world stays unchanged. Register any verb that can change the world as an action.

### Host controls

The host recognizes HELP, SAVE, RESTORE, LOAD, UNDO, RESTART and QUIT before sending gameplay input to the parser. Both shells share this handling. These controls take no game time.

SAVE asks the session for a [snapshot](#two-kinds-of-state-one-save) and stores it in a host-managed slot. RESTORE and LOAD are synonyms. The host retrieves the snapshot and asks the session to restore it. Saving and restoring require no adventure handlers and trigger no gameplay events.

### Adding a rule to a standard action

An author can add a condition to a standard action without reimplementing it. The condition reads the current state and either refuses the attempt with an explanation or lets the standard action proceed. Checking a condition never changes the world or spends a turn.

A stone fountain can be examined but has `portable = false`. The standard TAKE action refuses it without any author code.

A brass key behind a barred gate has `portable = true`. EXAMINE KEY works. While the gate is shut, the author’s condition on TAKE KEY returns “You can’t reach through the bars.” Once the gate opens, the condition lets the kit perform its usual checks and move the key into inventory exactly once.

An author can also replace the action handler entirely. The kit still resolves references, checks which objects the player can name and manages the turn. Only one handler performs the action.

### The clock

Expose the number of completed turns to handlers and hosts. It starts at zero. Each action costs zero or one turn. Two timed actions on one line cost two turns. Reading or refreshing the display is always free.

The table gives the default costs for successful actions. Blocked attempts are free by default. A custom verb costs one turn on success unless marked `free`. Its `timedRefusal` flag can charge a turn on refusal. Authors can override either default for a standard verb. A condition rejects an attempt before the clock starts. A handler that discovers a failure after committing a turn can use `block` to report it and stop the line without refunding the turn. In *Ruins at Time's Edge*, typing INVENTORY can use up the player’s chance to act. Displaying the inventory panel still costs nothing.

Use the standard WAIT action to advance time without moving. For a longer wait, repeat WAIT one turn at a time under the [compound command rules](#4-compound-commands-and-action-results). A warning that returns `attention` stops the wait immediately after that turn.

An author can maintain a separate story clock. In *Germany 1942*, WAIT advances the day/night counter directly and a periodic clock can advance it again. A single WAIT can therefore change the story clock twice while consuming one game turn. Save both clocks and any partial interval.

### Order of events

Run the game-start hook once per new game. Hooks for the same event run in registration order. Resolve each action in this order.

1. **Resolve the request.** For an unrecognized verb, return `unknown` with the author’s reply or the default message. Return `clarify` for an ambiguity or `blocked` for a reference that is already unavailable. These early returns spend no time and run no gameplay hooks.
2. **Decide whether the attempt is allowed and what it costs.** Evaluate the author’s conditions and applicable standard checks without side effects. Fix the cost before running any hooks.
3. **Start the turn** if the attempt costs time. Run the turn-start hook with the count of previously completed turns.
4. **Resolve the attempt.** For an initial refusal, record the explanation and skip the action hooks and handler. Otherwise run the before-action hook. Recheck the original targets, author conditions and standard requirements. If a hook invalidated the attempt, report `blocked` and skip the action’s effects and after-action hook. If the checks pass, run the handler once, followed by the after-action hook on success.
5. **Finish the turn** if it started. Increment the count once, then run the turn-end hook with the new count. A timed refusal therefore advances the world even though the attempted action failed.
6. **Report the result.** Return the ordered messages, elapsed turns and final status. An event that calls for `attention` lets the current action finish and stops the runner from starting the next one.

For example, if the turn-start hook washes the key away during TAKE KEY, the player remains empty-handed. Keep the hook’s changes and count the turn once. Never substitute a different key or restart the turn.

For movement, run the leave hook in the old room, confirm the original route still works, change the player’s location and run the enter hook in the new room. If the leave hook closes the route, stop the move before changing rooms.

If an action or hook ends play, stop immediately. Count any turn already started exactly once, skip remaining gameplay hooks, run the game-end hook once and return `ended`. An ending takes precedence over every other result.

## 6. Writing an adventure

Define locations and objects as plain JSON-compatible records, inline or in files. Give each its own stable ID. Report duplicate IDs, an unknown starting location, missing exit destinations and invalid starting placements before play.

- **Locations.** Define descriptions and exits. Query the current room, move the player, change descriptions or exits, and enumerate objects present.
- **Objects.** Define names, adjectives, aliases, descriptions, a boolean `portable` flag and starting placement. An object can be in a room, carried or **nowhere**. Nowhere means the object still exists but has no placement, is absent from public views and cannot be targeted. A handler can introduce it later or remove it again.
- **Inventory.** Support starting equipment, taking, giving, dropping and checking possession. Moving an object updates its placement once. Authors never synchronize separate room and inventory lists.
- **Handlers.** Use ordinary functions in TypeScript. In JSON, try blockers in order, run the first matching action rule and evaluate matching event rules in order. Emit messages in order, preserve intentional wording and line breaks, and support victory, defeat and quit.

### Containers

Allow one level of containment, including portable baskets, opaque chests and deposit-only receptacles. Declare containers by object ID. Each can specify capacity, accepted item IDs, an author boolean for an openable lid and a successful insertion message. Items use one placement such as `in:chest`. The container’s position determines where accessible contents can be seen and reached. Closing it hides those contents. A player cannot withdraw a deposit-only item. An author handler can move it as part of a puzzle. Supply PUT when containers are declared and OPEN and CLOSE for lids. Authors can replace them.

### Two kinds of state, one save

**Framework state** includes placements, player location, changes to rooms, exits and objects, turn count, prompts, outcome and the random sequence needed to resume play.

**Author variables** hold integers and native TypeScript booleans. Declare them once with initial values such as `oil = 27`, `gateOpen = false` and `wormAttacks = 0`. Infer names and types so TypeScript catches misspellings and attempts to assign a number to a boolean. Reject unknown names, fractional numbers and mismatched types, including on restore. Preserve both `0` and `false` through saves and undo.

Use normal TypeScript property access, assignment, arithmetic, conditions, loops, functions and modules. The kit handles session isolation, validation, snapshots and reproducible randomness. TypeScript handlers require no extra language or variable registry. JSON uses a closed set of conditions and effects on declared state. A handler can decrement `state.oil` directly. Keep changing game data in session state so saves and undo are complete.

Every playthrough has its own state. The host can capture an independent, serializable snapshot, restore one or reset to a new game. A snapshot includes both kinds of state, game identity, format version, author-controlled positive integer `saveVersion` (default 1) and any parser context needed to resume a question or pronoun. Reject incompatible saves without altering the current game. Restore and undo never replay opening or timed events. The host owns save slots, the transcript and undo history. Keep one undo snapshot per game-changing input line.

### Compact save format

Each engine stores only changed fields of rooms and objects relative to the starting game definition. A return to the original value removes the override. Retain the complete small session state and author variables. Each compact save and undo point must restore independently with the same adventure build. Keep full-world inspection available for author tests. TypeScript can read the earlier kit’s version 1 saves. Write version 2 compact saves and distinguish JSON rules saves explicitly. See [compact saves](docs/architecture.md#compact-saves).

## 7. Hosting and trust

Choose the execution location independently of the parser. Either delivery mode can use the default parser without any AI calls.

| Delivery mode | When to choose it | What stays private |
| --- | --- | --- |
| Browser | A reviewed game can ship to the player. Run it locally and save on the device. | Assume a player can inspect the delivered code and alter local progress. Keep credentials out of the bundle. |
| Function and database | The host needs to control progress, keep unpublished rules off the client or support durable server saves. | The function loads the player's saved session, validates the action, commits the result once and returns only public output. |

Hosts that accept retries give each submission a distinct request ID and reuse it for retries. If a reply is lost, the host returns the original result without running any part of the command again. Two deliberate submissions of WAIT spend two turns. Retrying one submission spends only the original turn.

A request may land on any replica. Open a fresh session for the same engine and game revision, restore its private snapshot and apply one input. Commit the next snapshot, undo change, new revision and reply together only if the stored revision still matches. Reject a stale writer. The revision advances even if the game clock does not. Preserve questions and pronoun focus on free actions. Keep the previous snapshot for undo only when `createsUndoPoint` is true. An undo restores that snapshot and removes it from the host’s history.

A completed request has one stored reply. Concurrent copies may compute more than once, but only one may commit. Reserve a request before a paid parser call to avoid duplicate work. Keep storage and transaction code in the host. See [a replicated host](docs/architecture.md#a-replicated-host).

For Take a Lantern, start with the existing function and database model for reviewed, trusted games that need it. A browser game can use a separate server function just for AI parsing. Keep model credentials, request limits and spending controls on the server. A database alone cannot protect the site from executable game code. Source published in a public catalog is readable regardless of where it runs.

The planned catalog can accept TypeScript or JSON rules adventures alongside AI Adventure modules in the shared Take a Lantern catalog. Review source and dependencies before publishing. Never run arbitrary submissions with the site's authority or secrets. If the site accepts third-party browser code outside its trust boundary, isolate it on a separate origin with a restricted interface. Historical programs and interpreters belong in the [Classic Adventure Collection](https://github.com/twiddlingbits/classic-adventure-collection).

## 8. Testing an adventure

### JSON walkthrough tests

Run the same case against either game format. For paired sources, `cak test <folder> --both` runs every case against each edition. Use TypeScript branch coverage to design additional tests. Track which authored JSON strings actually appear on each side and report limitations. Assertions still specify the correct result and timing.

The kit includes a command-line runner for complete games and short puzzle tests. Keep one walkthrough per JSON file in the adventure’s `tests/` folder. Authors can run one file or the whole folder. The runner starts a fresh game for each file with a reproducible random seed and runs offline. Use structured actions for most puzzle and state tests. Reserve typed commands for vocabulary, pronouns, clarification and a short winning route. These use the same parser and command runner as the shells.

In `tests/brass-key.json`, the player starts in the courtyard with empty hands. The first attempt to take the key fails. Opening the gate makes the key reachable. After three turns the player reaches the orchard shown in the [ANSI terminal](#ansi-terminal). The two typed commands check that the clock stays at three while the player clarifies which hive to examine.

```json
{
  "name": "Recover the brass key",
  "seed": 42,
  "steps": [
    { "action": {"verb":"take","noun":"brass-key"}, "expect":{"status":"blocked","textContains":"through the bars","turn":0,"inventory":[]} },
    { "action": {"verb":"open","noun":"gate"}, "expect":{"status":"ok","state":{"gateOpen":true},"turn":1} },
    { "action": {"verb":"take","noun":"brass-key"}, "expect":{"inventory":["brass-key"],"turn":2} },
    { "action": {"verb":"go","noun":"east"}, "expect":{"location":"orchard","turn":3} },
    { "command":"examine hive", "expect":{"status":"clarify","text":"Which hive?","turn":3} },
    { "command":"white", "expect":{"status":"ok","textContains":"steady humming","turn":3} },
    { "action": {"verb":"go","noun":"south"}, "expect":{"status":"ended","outcome":"victory","turn":4} }
  ]
}
```

A step supplies exactly one input. Use `action` for one operation, `actions` for a sequence sharing an undo boundary, `command` for player input or `control` for undo, save or restore. Each walkthrough has one in-memory save slot. The runner checks only the fields supplied in `expect`. A step without `expect` sends input and makes no assertions. Even a misspelled command can pass unchecked, so assert `status` when success matters. An expected refusal or clarification passes the test and the runner proceeds to the next line.

| Field | What the runner checks after the line |
| --- | --- |
| `text`, `textContains`, `textExcludes` | Exact text, required phrases or forbidden phrases. Use one string or a list for the phrase checks. Compare the ordered reply, including questions and authored line breaks. Exclude terminal styling, input echo and the `>` prompt. |
| `status`, `outcome` | Status of the last action attempted and the game ending, one of `victory`, `defeat` or `quit`. |
| `turn`, `turnsSpent` | Total completed turns and turns spent on this input line, respectively. |
| `location`, `inventory` | Current location ID and the complete set of carried object IDs, in any order. |
| `score`, `objects`, `exits` | The score or the exact set of visible object or exit IDs. |
| `placements` | Placement of each named object by ID. Use `"carried"`, `"nowhere"`, `"in:chest"` or a room reference such as `{"location": "courtyard"}`. |
| `state` | Only the named author variables, preserving integer and boolean types. |

In this example, the winning shot uses up the last arrow. The player keeps the bow.

```json
{
  "action": {"verb":"shoot","noun":"arrow"},
  "expect": {
    "status": "ended",
    "outcome": "victory",
    "placements": { "bow": "carried", "arrow": "nowhere" }
  }
}
```

Report malformed files and unknown assertion names. On a mismatch, show the file, step number, command, failed field, expected value and actual value. Stop that walkthrough, run the remaining files and report totals. Return a nonzero exit status if any test fails.

### Ordinary TypeScript tests

Ship both JSON and TypeScript tests with the one-file example. For more complex checks, authors can start a session with a fixed random seed and use ordinary TypeScript assertions on messages, status and session state without starting a terminal.

Use a TypeScript test to check that restoring a save also restores a pending question and the random sequence. In the orchard, let WAIT choose a sound at random using the session’s random generator.

1. Enter the orchard on turn three. Type EXAMINE HIVE and capture a snapshot while “Which hive?” is pending.
2. Answer WHITE, then WAIT. Record both replies and the resulting state.
3. Restore the snapshot. Check that the question and both choices are back, the clock reads three and the opening has not replayed.
4. Answer WHITE and WAIT again. Check that both replies match the originals, including the randomly chosen sound, and that both runs finish in the same state on turn four.

## 9. Acceptance checks

### Kit acceptance

Test a clean installation of the packed npm artifact before release. These checks run offline without the website repository, a model account or historical game files.

- Run the same example through a pipe, the ANSI terminal and a browser using the core library. Starting from the same snapshot, equivalent actions produce the same authored text, outcomes and state. The browser test must work without Node.js APIs.
- Run the bundled JSON walkthrough alone and with the whole folder. Verify repeatable results and confirm a deliberately wrong expectation reports the failing step, returns a nonzero exit status and leaves other tests independent.
- Display the title, start, resize or refresh and resume. Confirm one opening, no time spent and no lost input. Switch shells using the same save.
- Try a title alone and a title with ANSI art. Check color, the title-only fallback, unsupported control codes and normal styling in the opening. Verify that piped input reaches the first command.
- Read `getPlayerView()` repeatedly during a pending question and after restoring a save. Check public details, stable references and unchanged state, even when INVENTORY would spend a turn.
- At 80×24 and 40×12, try a long inventory and a partial answer to “Which hive?” Resize, inspect the scene and scroll back. Verify the draft, question, cursor, turn count and game state are unchanged.
- Try GET LAM in three-letter mode, resolve two matching lamps and use a pronoun in the next action. Confirm the parser never silently chooses between ambiguous objects. Ask for explicit verbs on a noun list before moving anything.
- EXAMINE works on both the fountain and the key. TAKE always fails for the fountain and succeeds for the key only after the gate opens. Confirm identical results for typed input, a direct action with a public reference and a simulated AI tool call.
- Check that a recognized command needs no model call. Simulate unfamiliar wording after a move. Give the parser the new scene and verify the first move runs only once.
- Register PLUGH and XYZZY. Verify both appear in the parser briefing without revealing their effects or adding them to the player’s display. Test a bare word, explicit speech, a typo, a negation and a question. After success, SAY THE MAGIC WORD must still ask which word. Reject a simulated tool call that supplies a word the player omitted.
- Reject an initially stale reference for free. If a turn-start hook removes the target of TAKE, verify a refusal, an unchanged inventory and exactly one turn spent.
- Check that a custom unknown-verb reply returns `unknown` without changing state. Try `ENTER 0015` in three-letter mode and `SAY "Wait THEN run"` in full mode. Verify the exact string reaches the handler once.
- Compare a free refusal with a timed refusal. Only the timed refusal runs the clock hooks. Verify the order of hooks during movement. End the game in a turn-start hook during a compound command and confirm one counted turn, one ending and no further actions.
- Try a compound command that succeeds, one that is blocked halfway through and one that triggers unexpected travel. Verify elapsed turns, discarded actions and undo. Repeat WAIT until a warning interrupts the sequence.
- From the open gate, try GO EAST THEN EXAMINE HIVE THEN GO SOUTH. Confirm the player reaches the orchard, spends one turn and gets “Which hive?” Answer WHITE. The player examines the white hive and stays in the orchard.
- In both shells, check SAVE, RESTORE and LOAD without invoking the AI parser, spending time or running gameplay hooks.
- Save with a burning lamp, a carried key and a bow nowhere. Introduce the bow, drop the key and wait until the lamp goes out. Restore and verify placements, timers, integer and boolean values and the next random outcome.
- Recreate the session between commands. Check the reply and resulting state against continuous play. Verify a retry, two concurrent submissions, an empty undo, a saved question and a store that reorders JSON keys.
- Play two sessions side by side. Reset one and try an incompatible save. The other session must remain unchanged.

### Checks for hosts and individual adventures

These checks belong to the projects using the kit. They are independent of the npm package release.

- **Hosts that accept retries.** Deliver the same WAIT request twice and verify one turn and the same reply. Submit WAIT again as a new request and verify a second turn.
- **Take a Lantern.** In the website repository, check catalog links, begin and resume, clicks versus typed commands, saves and the responsive layout. Compare the same ANSI title on desktop and in the terminal. Check the narrow-screen fallback and Start button on a phone. Compare browser and server play with both shells. Test live AI parsing and spending controls separately when the site uses a paid provider.
- **Historical adventures.** Compare a TypeScript edition of *Ruins at Time's Edge* with the 214 historical cases, distinguishing parser differences from game behavior. Check the *Germany 1942* clock at a boundary where WAIT and a periodic event both advance it.
