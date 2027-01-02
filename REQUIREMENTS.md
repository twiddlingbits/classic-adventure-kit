# Classic Adventure Kit

[Action plan](docs/action-plan.md) · [How the kit works](docs/architecture.md) · [TypeScript reference](docs/typescript-reference.md) · [Verification and changes](docs/action-results.md)

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures in the tradition of *Colossal Cave Adventure*, *Zork* and Scott Adams’s *Adventureland*. Players explore by typing commands, collecting objects and working out how to use them to solve puzzles.

Authors can write an adventure by hand or work with an AI coding assistant. Use **JSON rules** to list conditions, effects and replies. Use the **TypeScript framework** when a function is easier to write than a list of cases.

Both formats share a **game engine** that processes one action at a time, applies the author’s rules and tracks the game state. It provides tested operations for movement, inventory, time, saves and undo.

For example, when a player takes a brass key, the kit moves it from the location to the player’s inventory. The author decides which lock it fits and what happens when the gate opens. Reusing the same tested code for taking, dropping, saving and restoring objects helps prevent mistakes such as a key appearing in two places after an undo.

The **host** accepts player input and displays the results. Keeping the host separate from the engine lets the same adventure run in a browser or a Node.js app. The host can use the built-in command parser, supply its own or ask an AI model to interpret unfamiliar phrasing. The game decides what happens and what the player reads.

Two included terminal hosts let authors play as they write, without an internet connection. The plain text shell accepts piped commands. The ANSI terminal keeps the location and inventory in view above the story. Authors can save walkthroughs as JSON and run them automatically to catch changes in either format.

## 1. A simple host

A scrolling terminal starts the game, formats its reply parts as text and sends the player’s next line to the command runner. The built-in parser handles one command or one answer to a follow-up question per line. A host can also submit a structured action or a validated list of actions.

### The interface between the game and host

Both shells use the exported [`GameSession<Save>` interface](src/host-interface.ts). The web host uses it too. It describes actions, results, the player view, the local parser context and session controls. Use both `format` and `gameId` for storage identity. Only the engine that produced a save needs to understand its contents. Both formats support this interface. Reject cross-format restores even when game IDs match.

### One adventure, any host

Distribute `classic-adventure-kit` on npm with TypeScript types, author guides, one example written in both formats, its tests, a command-line walkthrough runner and two Node.js shell hosts.

Each adventure supplies an ID, a title, a list of locations, a starting location ID, optional objects and declared initial variables. The author chooses one of two formats. A paired example keeps `game.cak.ts`, `adventure.cak.json` and one `tests/` directory together.

- **TypeScript** exports a typed definition with a registration function. Authors can split a game into modules and use normal calculations, pattern matching and custom logic. See the [TypeScript guide](docs/typescript.md).
- **JSON rules** are standalone data. Validate field names, references, types and effects. Support common puzzles with ordered conditions, blockers, state updates, movement, descriptions and endings. Keep custom code, general parameter dictionaries and Game Master instructions outside the format. See the [rules reference](docs/json-rules.md). There is no compatibility layer for AI Adventure's earlier JSON schema.

Both formats share the same standard actions, command parser, clock, state model, hosts and tests. JSON games start with standard verbs enabled. TypeScript authors choose which ones to register. JSON evaluates its own rules directly. Implementing it with TypeScript game callbacks is a separate design question. Prefer TypeScript for unusual mechanics over expanding JSON into a programming language.

Loading the definition starts no game and performs no input or output. Each host uses the same definition to start independent sessions. The adventure and core library run without a terminal, Node.js APIs, a network connection or an AI service.

The [starter command](docs/authoring.md#install-the-kit) `npx -y classic-adventure-kit create orchard` creates a private npm project with both editions of *The Orchard*, their tests, `AGENTS.md`, `.gitignore` and a local installation of the same kit version. Use the new folder name as the game ID in both editions. Refuse an existing folder.

Run `npx cak` inside the project. Use `play` or `p` for a scrolling shell. Add `--ansi` for the fixed scene. Use `check` to load the game and run the opening, and `test` or `t` to run the walkthroughs. Use `guide` to find the installed authoring guide and `--help` for command usage.

Select the game at runtime. Default to `adventure.cak.json` in the current folder. Never execute TypeScript just because a folder contains it. Require an explicit trusted file or edition choice. Use `--json` or `--typescript` to choose an edition. Both `check` and `test` also accept `--both`.

Both shells and the test runner accept a path to either format. The guide must show the exact commands to install the kit, play the example in either shell, pipe commands into the plain text shell and run the JSON walkthroughs and TypeScript tests. Authors need no wrapper or custom build script for these steps.

### Three initial hosts

| Host | Implementation owner | Purpose |
| --- | --- | --- |
| Plain text shell | Classic Adventure Kit | Play in a scrolling terminal or pipe commands and replies through another program. |
| ANSI terminal | Classic Adventure Kit | Play with a persistent location display and command area. |
| Take a Lantern | Take a Lantern website | Play from the catalog on desktop or phone, with the site's navigation, saves and optional AI parsing. |

The two shells must exchange saves. Verify browser compatibility by running the example entirely in a browser. A standalone web player is outside the initial three hosts.

#### Playtest logs

Provide `--log [file.log]` in both shell hosts and both game formats. When requested, create a fresh local text file and print its path on standard error. Keep ordinary play unrecorded. Capture submitted commands, interpreted actions when resolved, replies, choices, location, changes to the public scene and inventory, timing, controls and endings. Keep logs independent of saves and exclude them from distribution. A write failure during play must warn the player without running a move twice. Recommend [recording and reviewing](docs/playtesting.md#record-a-playtest) human and AI playtests.

During a recorded playtest, `/note <comment>` adds a timestamped player note to the previous command or the opening. Allow notes during a clarification and after an ending. Keep the text out of the parser, game state, turn count and Undo. Retain notes across Undo and Restart. Confirm each successful write and tell the player if logging is off or writing fails.

#### Plain text shell

Print the game’s reply in order, including the introduction before the first room and any custom response to LOOK. For each structured location, print its name as a heading such as `** The courtyard **`, then its description, visible objects and exits. Leave a blank line between sections. Omit empty lists.

At victory or defeat, keep the heading and description of the final automatic room display and omit its object and exit lists. Preserve authored text, explicit replies, earlier locations, the outcome, any score and the end-of-game controls. Resume normal room displays when play resumes.

If the player stays in the same room and its description changes, append the full updated room once unless a location part already supplied it. Check after every input, including free actions. Changes to object lists, inventory or exits alone need no extra output. The host must never issue an extra LOOK or spend a turn to refresh the display.

Run a game with Node.js. Send player input one line at a time through standard input. Print the title, opening, replies and prompts to standard output in order. Use no escape sequences, cursor positioning or screen clearing. Accept piped input without requiring a keypress, send diagnostics to standard error and exit cleanly at end of input. A script must be able to play a complete game. In an interactive terminal, wrap prose at word boundaries with a readable line length. Leave a pipe’s line breaks intact.

#### ANSI terminal

The layout takes inspiration from the Micro Adventure games on the TRS-80. Keep the current scene above a single divider. Only the conversation scrolls. Keep the command line and any question awaiting an answer visible together.

The [brass key walkthrough](#json-walkthrough-tests) brings the player to this scene after two turns. Answering “Which hive?” and examining the hive cost no time.

```text
The orchard                                      Turns 2

Under a pear tree stand two hives, one white and one
red. A wooden roof lies in the grass.
A path winds south to the shed. The gate leads west.

You see     White hive, Red hive, Fallen roof,
            Ribbon end, Old tree, Windfall pear
Exits       West through the gate, South to the shed
Carrying    Nothing
────────────────────────────────────────────────────────
> examine hive
Which hive?

> white
Two leather straps hold its wooden lid firmly in place.
A steady humming comes from inside.

> _
```

- Preserve the author’s capitalization and point of view. Lead with the location name and description. Show completed turns discreetly at the right. Use restrained color.
- Give visible objects, known exits and inventory separate rows. Omit an empty **You see** row. Use **Exits** with “none known” and **Carrying** with “nothing” when appropriate.
- Use a simple `>` prompt. Support command history and scrollback. Preserve the draft, cursor and pending question through scrolling and resizing.
- Wrap each list independently on narrow screens. Keep distinguishing words such as “white” and “red” visible. If space runs out, prioritize the latest reply and input. Let the player inspect the full scene and inventory from the public view without issuing a command or spending a turn.

Share command handling, the parser, save files and undo behavior with the plain text shell. Fall back to the text stream when cursor control is unavailable. Allow the player to select plain text explicitly. In the ANSI shell, F2 shows the full scene, Page Up and Page Down scroll the conversation, and the up and down arrows recall commands. Keep the prompt near the latest reply.

#### Take a Lantern

Implement this host in the website repository. It owns catalog integration, the responsive player, session storage, access controls and any paid parser service. Support direct links, begin or resume, a title screen, typed commands, selectable objects and exits, undo, restart and a return to the catalog. Keep the transcript readable alongside the current scene and inventory. A click and its equivalent typed command must produce the same result. Reuse the current Classic presentation where practical.

## 2. Title, text and structured display

### Title screen

Every adventure supplies a text `title`. Authors can add ANSI `titleArt`. The host shows the title alone if the art cannot fit legibly or the host lacks styling support. Put the author’s credits and instructions in the opening text. Take a Lantern can use its catalog cover independently.

The Classic terminal host supplies “Made with Classic Adventure Kit” once above the plain title or centered between the ANSI title and the start prompt when space permits. Keep this credit out of shared artwork, game replies, playtest logs and the web host.

The terminal and Take a Lantern share the same artwork. Preserve fixed-width Unicode characters, spaces and line breaks without wrapping. Support color, emphasis and reset codes. Ignore other terminal controls and treat the artwork as text, including characters that resemble HTML.

- **ANSI terminal.** Reset the styling before displaying the opening text.
- **Take a Lantern.** Render the art as preformatted, selectable text in a monospace font. Keep the Start button accessible.

The host supplies any prompt or button to begin. Piped input and automated tests start without consuming the first command. Dismissing the title costs no time. Run the opening once per new game. Restoring a game returns directly to its saved point.

### Play display

Produce both kinds of display from the same playthrough.

- **Scrolling text.** A host can call `formatReply(result.parts)` to produce a complete transcript entry in reading order. Leave a blank line between messages, between action replies and between the location description, visible objects and exits. Preserve deliberate line breaks within each message.
- **Structured display.** Give all hosts the same ordered `parts`. Store the reply once. The host chooses a display format. A `text` part carries authored words or a reply. A `location` part captures the public `id`, `name`, `description`, `visibleObjects` and `exits` when produced. Set `source` to `automatic` for an opening or arrival and `reply` for a requested description such as LOOK. Always capture the same data regardless of host or screen size. Keep display choices in the host.
- **Scene panels.** When a full panel is visible, use the short form of each transcript entry. Omit only the final action’s automatic room description. If a move would have no reply, show its destination name. Keep intermediate stops, explicit replies such as LOOK and authored events in order. Refresh the panel from the current view. Moving again, changing the room or ending the game must never expand earlier entries. Keep full replies for logs, the plain terminal and compact layouts without a full panel. Never identify a description by matching text or inspecting the player’s command.

`getPlayerView()` returns the current screen and its public content. Display `title` and any `titleArt` on the title screen. During play, show the `location`, `visibleObjects`, `exits`, `inventory`, `carriedContents`, `turn` and any `score`, `objective`, `question` or `outcome`. Give selectable items stable IDs, exits a `label` and accessible items in carried containers a `containerId`. A pending question has a `prompt` and `choices`. Keep questions written by the author in the story as ordinary text. The host supplies the ordinary command prompt.

The host can read the view at any time. Reading it never issues LOOK or INVENTORY, runs events, changes game state or pronoun references, or advances time.

## 3. What the parser sends

### The host owns parsing

The host chooses the parser. Both the Classic parser and an AI parser translate player input into the same structured game actions. The host may also submit actions directly. The command runner passes one action at a time to the engine. The engine must be able to execute a resolved action without calling a parser or knowing how the player expressed it.

The host calls `createParser().parse(text, session.getParserContext())` without changing the session. A successful parse returns `kind: 'actions'` and an action list that can go directly to `session.executeLine`. For `kind: 'clarification'`, the host calls `session.rememberClarification(parsed.question)` and displays the question. For `kind: 'unrecognized'`, the host can display the message or request an interpretation if appropriate. The exported host helpers `runCommand` and `runParsed` support this flow.

Keep grammar general across adventures. For example, the parser can recognize PICK IT UP as TAKE IT and resolve IT to the lamp using its local memory of the last object. An AI parser may understand more wording and break a request into several actions. Every action must follow from the player's request. Never add a missing puzzle step or silently drop a condition the player gave.

TypeScript and JSON games define public vocabulary, actions and consequences. Neither the game nor the engine may register parser-specific phrase patterns or callbacks that translate player wording into actions. The engine validates each action against the current world and applies the game rules, including timing and interruptions.

Every Classic adventure must be solvable with the offline Classic parser. If players struggle to express a solution, improve the clues, vocabulary, available actions or puzzle design. Keep puzzle solutions out of both parsers.

### Action format

Use one action format for TypeScript handlers, JSON rules, direct host calls, walkthroughs and AI parser proposals. Only `verb` is required. Use `noun` and `target` for stable object IDs. For GO, the noun is an exit ID. Use `literal` in place of the noun for an exact answer. The optional `preposition` matters only when it changes what the action does.

| Player types | Resolved action |
| --- | --- |
| LOOK | `{verb:'look'}` |
| LOOK WHITE HIVE | `{verb:'examine', noun:'white'}` |
| UNBOLT THE IRON GRILLE WITH THE BRASS KEY | `{verb:'unlock', noun:'iron-gate', preposition:'with', target:'brass-key'}` |
| PUT GOLD COIN IN BOX | `{verb:'put', noun:'gold-coin', preposition:'in', target:'box'}` |
| ENTER 0015 ON RED KEYPAD | `{verb:'enter', literal:'0015', preposition:'on', target:'red-keypad'}` |

The parser resolves adjectives, aliases, pronouns and follow-up answers before calling the handler. A verb and its aliases select one handler. An object and its aliases select one object. The handler never needs to reconstruct an ID from words. Both formats can give a verb a short public `meaning`. A direct call still checks scope and reach.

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

### One command per line

The built-in parser handles **one command per line**. It accepts wording it can reliably interpret as a single action. If the player asks for several actions or adds instructions the parser cannot reliably interpret, it must leave the entire request unresolved. Never run the part it understands and ignore the rest.

A single command can contain several words and name more than one object. These examples assume the adventure provides the verbs, objects and exits shown.

| The built-in parser handles | Why |
| --- | --- |
| `INVENTORY` | This action needs no object. |
| `NORTH` or `GO NORTH` | Both request one move. |
| `GET LAMP` or `GET THE LAMP` | Both request one pickup. |
| `PUT THE LAMP ON THE CHEST` | One action names an object and its destination. |
| `SWING THE BAT AT THE BALL` | One action names an object and a target. |

| The built-in parser leaves unresolved | Why |
| --- | --- |
| `GO NORTH AND THEN EAST` | The player requests two moves. |
| `OPEN THE CHEST THEN GET THE RUBY` | The player requests two actions. The first may change what is visible. |
| `GET AND LIGHT THE LAMP. GO EAST.` | Two verbs share one object, followed by a third action. Running GET alone would lose the player's meaning. |
| `SWING THE BAT AT THE BALL WITH GUSTO` | The parser cannot reliably interpret the extra instruction. It must not silently discard it. |

With AI enabled, the host sends the **entire unresolved request** to the AI parser once, before any action runs. The AI may propose one or more actions. If it cannot reliably translate the whole request using information available to the player, it must decline.

Without AI, or if interpretation fails, ask the player to rephrase. For example, “I don't understand. Please rephrase. Try simpler sentence structure.” No action runs, no turn passes and no undo point is created.

Once the game receives a valid action, its decision stands. A refusal by the game must never trigger another interpretation.

### Default parser

- Accept one-word commands, two-word commands and longer phrases. Ignore case and ordinary articles outside literal text. Recognize synonyms, direction abbreviations and prepositions.
- Support a traditional two-word setting that accepts a verb and at most one noun or single-word literal per action. Ask the player to rephrase if a command exceeds that form.
- Support matching by the first three letters of each vocabulary word. Shorter words retain their full spelling. With both settings enabled, GET LAMP and GET LAM match. Flag conflicting vocabulary at authoring time. If several visible objects still match, ask which one.
- Detect AND, THEN, commas, semicolons and sentence boundaries outside literal text. A final period can end a command. Preserve quoted text and literal signals. Do not expand a repetition like WAIT TWICE into multiple actions.
- Resolve IT and THEM to the noun of the last successful non-travel action with a noun, provided that object is still available for the requested action. A refusal does not change this local reference. After TAKE KEY, DROP IT refers to the key on the next line. After TAKE GLOVES, WEAR THEM refers to the pair of gloves. Ask when the reference is unclear.
- A clarification such as “Which hive?” accepts a short reply such as WHITE. Preserve the pending action until answered or superseded by a new command. If both item and destination are ambiguous, resolve each separately. Restore either question with the save. No time passes while asking.

### Low-cost AI parser

To reduce model calls, a host can try the default parser once for a line and use AI only for unfamiliar phrasing. With this policy, keep any clarification or refusal for a recognized action. For example, TAKE KEY works locally. “Please pick up that little brass key for me” can use the model.

For each AI request, use `publicBriefing(session.getParserContext())` and the current command. Send only the public fields the interpreter needs. Keep this briefing separate from the player’s display, hints and suggestions.

| Include in the briefing | Purpose |
| --- | --- |
| Registered verbs, including magic words, aliases, short meanings and accepted arguments | Recognize a player’s intent and distinguish an object, a target and literal text. |
| Visible and carried objects with short references, names and distinguishing adjectives | Identify “the red one” and distinguish two keys. |
| Current location, known routes and directions | Match “head back up the path” to a known exit. |
| Any outstanding question and its public choices | Interpret an answer such as WHITE without sending the transcript. |

Keep the Classic parser’s pronoun focus out of AI briefings. It can be stale after a failed attempt and cannot identify which of two objects the player means. Hosts may use recent public actions as context. Decline an ambiguous request.

The host asks for an interpretation of the complete request. If the interpreter declines or fails, leave the world unchanged. Pass a literal exactly as supplied in the current command.

Use descriptive verb names such as `insert-fare`. Keep hidden objects and locations, puzzle conditions, private variables, solution instructions and predicted results out of the briefing.

The host validates the proposal before passing its actions to the engine. If neither parser recognizes the request, return `unknown`. The model cannot invoke host controls, change state, decide success or write the reply.

A host can ask its AI parser to [plan several actions](docs/hosting.md#plan-several-actions-in-the-host) for one request. For “Go back to the lair,” Take a Lantern supplies recent public observations and the AI suggests a route. The host validates the sequence before submitting it through `executeLine`. The same engine processes one action at a time and the normal stopping and undo rules apply.

### Magic words and puzzle answers

If an author registers PLUGH and XYZZY as verbs, the parser can recognize both by name. The briefing explains how to recognize an attempt and leaves out where each word works and what it does. The player must supply the word. The host checks it against the original text of the current command with `permitsAction` before accepting a proposal. Apply the same check to literal puzzle answers, preserving spelling and leading zeros.

- PLUGH and SAY PLUGH are explicit attempts. A question such as “What does PLUGH mean?” or a negation such as “Don’t say PLUGH” never invokes the spell.
- For SAY THE MAGIC WORD, ask which word. Never fill it in from the briefing, an earlier move or another command on the same line.
- To keep a password out of the vocabulary, register a neutral verb such as CHANT and check its literal argument in the game.

## 4. Compound commands and action results

The host passes a list of structured actions to `executeLine`. A successful built-in parse supplies one action. A validated plan may contain several. Each action uses IDs, so an ambiguous name must be resolved before dispatch.

- **After `ok`**, the runner checks the next action against the updated world and executes it.
- **After any other status**, keep the results so far and discard the remaining actions. Report the number discarded in `skipped`. Never reinterpret an invalid ID as player input.

| Status | Meaning | Example |
| --- | --- | --- |
| `ok` | Completed normally. | The player takes a key. |
| `blocked` | The game understood the attempt and refused it. It can still cost time. | The door is locked. |
| `clarify` | The host needs the player to resolve an ambiguity before execution. Free. | Which key? |
| `unknown` | The parser rejected a command or the engine received an invalid action. Free. | An unrecognized verb. |
| `attention` | The action completed but the situation calls for a fresh decision. | A bridge collapses and the player lands in a river. |
| `ended` | Play finished. Report victory, defeat or quit. | The player escaped. |

The runner returns the results in order. The line’s reply combines their messages, its status is the last result’s status and its cost is the sum of the turns spent. One undo reverses all changes from that line. The included runner keeps up to 100 such lines by default. Hosts can change the limit or set it to zero. Pure observations and changes to focus or a pending question alone do not consume an undo slot. Restoring a save starts a fresh history.

For a validated plan to take the key, unlock the door with it and go east, use the key ID in both actions. If the lock jams, the player keeps the key, sees both replies and stays outside. GO EAST never runs.

## 5. Standard actions and time

TypeScript games start with no verbs. Authors can install the full set with `g.standard()`, select a subset or supply their own handlers. JSON games start with the applicable standard set. The JSON author adds blockers or supplies replacement rules. Both use the same world operations and clock.

| Standard action | Default behavior | Turns |
| --- | --- | --- |
| LOOK, L | Describe the current location, visible objects and known exits. | 0 |
| EXAMINE, X, LOOK AT | Describe an identified object. LOOK HIVE is shorthand. | 0 |
| INVENTORY, I | List carried objects. | 0 |
| GO, named directions and their abbreviations | Follow an exit, including compass directions, UP, DOWN, IN and OUT. | 1 |
| TAKE, GET, PICK UP | Carry a reachable portable object. | 1 |
| DROP | Put a carried object at the current location. | 1 |
| WAIT, Z | Let one turn pass without moving. | 1 |

Puzzle verbs such as USE, GIVE or UNLOCK have author-defined behavior.

Authors may customize the reply to an unrecognized verb. This only changes the message. The result remains `unknown`, no time passes and the world stays unchanged. Register any verb that can change the world as an action.

### Host controls

The host recognizes HELP, SAVE, RESTORE, LOAD, UNDO, RESTART and QUIT before sending gameplay input to the parser. Both shells share this handling. These controls take no game time. The host handles any confirmation before acting. After successful Undo or Restore the host supplies any acknowledgment and reads the refreshed view. HELP includes optional public `help` text supplied by the author and keeps the parser briefing private.

SAVE asks the session for a [snapshot](#two-kinds-of-state-one-save) and stores it in a host-managed slot. RESTORE and LOAD are synonyms. The host retrieves the snapshot and asks the session to restore it. Saving and restoring require no adventure handlers and trigger no gameplay events.

### Writing a rule

One TypeScript handler owns each verb and its aliases. It can switch on the resolved noun, check any restrictions, change the world and return one result. A fixed fountain needs only `portable: false`. For a portable key behind bars the author can return `g.fail('You can’t reach through the bars.')` while the gate is shut and otherwise return `g.take(noun)`. EXAMINE still works. No author check runs twice.

Ordinarily allow GIVE for a reachable item at the location or in inventory. Require direct possession only when the puzzle needs it. A pronoun follows the same rules. An ambiguous request asks for the player's choice.

### The clock

The clock starts at zero. The handler reads completed turns through `g.turn`. Success, attention and endings cost one turn by default. A refusal costs zero. LOOK, EXAMINE and INVENTORY start free in the standard library. Reading the player view always costs zero.

Set an optional integer `turns` from 0 through 10,000 on the verb to set its cost for resolved attempts. A handler result, JSON action row or blocker can override that cost. Events cannot schedule turns. A refusal that changes the world keeps those changes and stops the command line even when free.

WAIT TWICE issues two actions. A single action with `turns: 2` runs the handler once and requests two clock ticks. A warning, refusal or ending from an event stops further ticks. Report the actual ticks spent. A separate story clock can use an author variable.

### Order of events

Run `start` once per new game. Run hooks for each event in registration order.

1. Resolve one request. Unknown commands, invalid argument shapes, clarification questions and missing references cost nothing. A visible but distant object can produce a timed refusal.
2. Run one eligible handler or the first matching JSON rule. Apply the result and its text. On a successful action, remember the noun for IT or THEM. A refusal preserves the previous focus. A GO direction never becomes the focus.
3. Run `after` once on success or attention while play continues, even for a free action. Skip it on refusal.
4. Increment the clock one tick at a time and run `turnEnd` after each increment. A paid refusal advances time. An event interruption prevents additional ticks. If play already ended in the action, count its cost once without ordinary timed events.
5. Report the final status, messages and elapsed time. Show the arrival description after timed changes. Run `end` once for a completed game. An ending takes precedence over any other result.

For ordinary travel run `leave` in the old location, verify that the original route still leads to the same destination, move and run `enter` in the new location. Stop if leaving is refused or the route changes. Never rerun the action handler.

## 6. Writing an adventure

Define `locations` and `objects` as plain JSON-compatible records with stable IDs, inline or in files. Give exits an `id`, `destinationId` and optional display `label`. Report duplicate IDs, an unknown starting location, missing exit destinations and invalid starting placements before play.

- **Locations.** Define descriptions and exits. Query the current location, move the player, change descriptions or exits, and enumerate objects present.
- **Objects.** Define names with distinguishing adjectives, aliases, descriptions, a boolean `portable` flag and starting placement. An object can be at a location, carried or **nowhere**. Nowhere means the object still exists but has no placement, is absent from public views and cannot be targeted. A handler can introduce it later or remove it again.
- **Inventory.** Support starting equipment, taking, giving, dropping and checking possession. Moving an object updates its placement once. Authors never synchronize separate location and inventory lists.
- **Handlers.** Use ordinary functions in TypeScript. In JSON, try blockers in order, run the first matching action rule and evaluate matching event rules in order. Emit messages in order, preserve intentional wording and line breaks, and support victory, defeat and quit.

### Containers

Allow one level of containment, including portable baskets, opaque chests and deposit-only receptacles. Declare containers by object ID. Each can specify capacity, accepted item IDs, an author boolean for an openable lid and a successful insertion message. Items use one placement such as `in:chest`. The container’s position determines where accessible contents can be seen and reached. Closing it hides those contents. A player cannot withdraw a deposit-only item. An author handler can move it as part of a puzzle. Make PUT available for containers and OPEN and CLOSE for lids. TypeScript authors opt into these verbs.

### Two kinds of state, one save

**Framework state** includes placements, player location, changes to locations, exits and objects, turn count, prompts, outcome and the random sequence needed to resume play.

**Author variables** hold integers and native TypeScript booleans. Declare them once with initial values such as `oil = 27`, `gateOpen = false` and `wormAttacks = 0`. Infer names and types so TypeScript catches misspellings and attempts to assign a number to a boolean. Reject unknown names, fractional numbers and mismatched types, including on restore. Preserve both `0` and `false` through saves and undo.

Use normal TypeScript property access, assignment, arithmetic, conditions, loops, functions and modules. The kit handles session isolation, validation, snapshots and reproducible randomness. TypeScript handlers require no extra language or variable registry. JSON uses a closed set of conditions and effects on declared state. A handler can decrement `state.oil` directly. Keep changing game data in session state so saves and undo are complete.

Every playthrough has its own state. The host can capture an independent, serializable snapshot, restore one or reset to a new game. A snapshot includes both kinds of state, game identity, format version, author-controlled positive integer `saveVersion` (default 1) and any parser context needed to resume a question or pronoun. Reject incompatible saves without altering the current game. Restore and undo never replay opening or timed events. The host owns save slots, the transcript and undo history. Keep one undo snapshot per game-changing input line.

### Compact save format

Each engine stores only changed fields of locations and objects relative to the starting game definition. A return to the original value removes the override. Retain the complete small session state and author variables. Each compact save and undo point must restore independently with the same adventure build. Keep full-world inspection available for author tests. Write version 3 compact saves and distinguish JSON rules saves explicitly. Read compatible version 1 and 2 saves by migrating field names on load. Keep the game’s own `saveVersion` independent. See [compact saves](docs/sessions.md#compact-saves).

## 7. Hosting and trust

Choose the execution location independently of the parser. Either delivery mode can use the default parser without any AI calls.

| Delivery mode | When to choose it | What stays private |
| --- | --- | --- |
| Browser | A reviewed game can ship to the player. Run it locally and save on the device. | Assume a player can inspect the delivered code and alter local progress. Keep credentials out of the bundle. |
| Function and database | The host needs to control progress, keep unpublished rules off the client or support durable server saves. | The function loads the player's saved session, validates the action, commits the result once and returns only public output. |

Hosts that accept retries give each submission a distinct request ID and reuse it for retries. If a reply is lost, the host returns the original result without running any part of the command again. Two deliberate submissions of WAIT spend two turns. Retrying one submission spends only the original turn.

A request may land on any replica. Open a fresh session for the same engine and game revision, restore its private snapshot and apply one input. Commit the next snapshot, undo change, new revision and reply together only if the stored revision still matches. Reject a stale writer. The revision advances even if the game clock does not. Preserve questions and pronoun focus on free actions. Keep the previous snapshot for undo only when `createsUndoPoint` is true. An undo restores that snapshot and removes it from the host’s history.

A completed request has one stored reply. Concurrent copies may compute more than once, but only one may commit. Reserve a request before a paid parser call to avoid duplicate work. Keep storage and transaction code in the host. See [a replicated host](docs/sessions.md#a-replicated-host).

For Take a Lantern, start with the existing function and database model for reviewed, trusted games that need it. A browser game can use a separate server function just for AI parsing. Keep model credentials, request limits and spending controls on the server. A database alone cannot protect the site from executable game code. Source published in a public catalog is readable regardless of where it runs.

Lantern Games ships Classic adventures as JSON data. The reviewed source checkout can also include the matching TypeScript edition for regression tests. Each public listing records the last game content change in `updated` at the finest known precision (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`). Review source and dependencies before publishing. Never run arbitrary submissions with the site's authority or secrets. If the site accepts third-party browser code outside its trust boundary, isolate it on a separate origin with a restricted interface. Historical programs and interpreters belong in the [Original Adventure Collection](https://github.com/twiddlingbits/original-adventure-collection).

## 8. Testing an adventure

### JSON walkthrough tests

Run the same case against either game format. For paired sources, `cak test <folder> --both` runs every case against each edition. Use TypeScript branch coverage to design additional tests. Track which authored JSON strings actually appear on each side and report limitations. Assertions still specify the correct result and timing.

The kit includes a command-line runner for complete games and short puzzle tests. Keep one walkthrough per JSON file in the adventure’s `tests/` folder. Authors can run one file or the whole folder. The runner starts a fresh game for each file with a reproducible random seed and runs offline. Use structured actions for most puzzle and state tests. Reserve typed commands for vocabulary, pronouns, clarification and a short winning route. These use the same parser and command runner as the shells.

In [the Orchard walkthrough](examples/orchard/tests/brass-key.json), the closed gate blocks the first move east. The player opens it and enters the orchard on turn two. When the player types EXAMINE HIVE, the parser asks which hive. Answering WHITE costs nothing and leaves the player in the orchard. The player finds the key beneath the fallen roof, gives it to the beekeeper and returns with the hammer to repair the hive.

The following excerpt tests the question and the answer.

```json
{
  "name": "Choose a hive",
  "steps": [
    { "action":{"verb":"open","noun":"gate"}, "expect":{"status":"ok","turn":1} },
    { "action":{"verb":"go","noun":"east"}, "expect":{"location":"orchard","turn":2} },
    { "command":"examine hive", "expect":{"status":"clarify","textContains":"Which hive?","turn":2} },
    { "command":"white", "expect":{"status":"ok","textContains":"steady humming","location":"orchard","turn":2} }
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
| `placements` | Placement of each named object by ID. Use `"carried"`, `"nowhere"`, `"in:chest"` or a location reference such as `{"location": "courtyard"}`. |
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

Use a TypeScript test to check that restoring a save also restores a pending question and the random sequence. In the orchard, let WAIT select a text reply at random using the session’s random generator.

1. Enter the orchard and lift the roof to reach turn three. Type EXAMINE HIVE and capture a snapshot while “Which hive?” is pending.
2. Answer WHITE, then WAIT. Record both replies and the resulting state.
3. Restore the snapshot. Check that the question and both choices are back, the clock reads three and the opening has not replayed.
4. Answer WHITE and WAIT again. Check that both replies match the originals, including the randomly chosen text, and that both runs finish in the same state on turn four.

## 9. Acceptance checks

### Kit acceptance

Test a clean installation of the packed npm artifact before release. These checks run offline without the website repository, a model account or historical game files.

- Run the same example through a pipe, the ANSI terminal and a browser using the core library. Starting from the same snapshot, equivalent actions produce the same authored text, outcomes and state. The browser test must work without Node.js APIs.
- Run the bundled JSON walkthrough alone and with the whole folder. Verify repeatable results and confirm a deliberately wrong expectation reports the failing step, returns a nonzero exit status and leaves other tests independent.
- Display the title, start, resize or refresh and resume. Confirm one opening, no time spent and no lost input. Switch shells using the same save.
- Try a title alone and a title with ANSI art. Check color, the title-only fallback, unsupported control codes and normal styling in the opening. Verify that piped input reaches the first command.
- Verify the same opening, arrival and LOOK data in every host. Have the author print exactly the location description as an event. Show the automatic location in a panel and confirm the author’s words and LOOK still appear in the story. Check earlier stops in a multi-action line.
- Read `getPlayerView()` repeatedly during a pending question and after restoring a save. Check public details, stable references and unchanged state, even when INVENTORY would spend a turn.
- At 80×24 and 40×12, try a long inventory and a partial answer to “Which hive?” Resize, inspect the scene and scroll back. Verify the draft, question, cursor, turn count and game state are unchanged.
- Try GET LAM in three-letter mode, resolve two matching lamps and use a pronoun in the next action. Confirm the parser never silently chooses between ambiguous objects. Ask for explicit verbs on a noun list before moving anything.
- EXAMINE works on both the fountain and the key. TAKE always fails for the fountain and succeeds for the key only after the gate opens. Confirm identical results for typed input, a direct action with a public reference and a simulated AI tool call.
- In each game format, start from the same snapshot for three runs. Submit resolved actions directly with parsing disabled, then try equivalent commands through the Classic parser and a simulated AI parser. Compare messages, elapsed turns and final state.
- Verify that neither parser adds an unstated prerequisite or executes an unconditional move when it cannot interpret a condition.
- When using the default parser first, check that a recognized command needs no model call. Test a compound with a familiar first verb. Check that no action runs locally and a host can request one full proposal using the starting scene.
- Register PLUGH and XYZZY. Verify both appear in the parser briefing without revealing their effects or adding them to the player’s display. Test a bare word, explicit speech, a typo, a negation and a question. After success, SAY THE MAGIC WORD must still ask which word. Reject a simulated tool call that supplies a word the player omitted.
- Reject an unavailable reference for free. If leaving closes a route, refuse travel and keep the player in the original location.
- Check that a custom unknown-verb reply returns `unknown` without changing state. Try `ENTER 0015` in three-letter mode and `SAY "Wait THEN run"` in full mode. Verify the exact string reaches the handler once.
- Compare a free refusal with a timed refusal. Only the timed refusal runs the clock hooks. Verify the order of hooks during movement. End the game in an after hook during a structured action list and confirm one counted turn, one ending and no further actions.
- Try a structured plan that succeeds, one that is blocked halfway through and one that triggers unexpected travel. Verify elapsed turns, discarded actions and undo. Repeat WAIT until a warning interrupts the sequence.
- From the open gate, submit a plan to go east, examine the nonexistent ID `hive` and go south. Confirm the first move stands, the invalid reference stops the plan and no question is pending. Then type EXAMINE HIVE and answer WHITE. The player examines the white hive and stays in the orchard.
- In both shells, check SAVE, RESTORE and LOAD without invoking the AI parser, spending time or running gameplay hooks.
- Save with a burning lamp, a carried key and a bow nowhere. Introduce the bow, drop the key and wait until the lamp goes out. Restore and verify placements, timers, integer and boolean values and the next random outcome.
- Recreate the session between commands. Check the reply and resulting state against continuous play. Verify a retry, two concurrent submissions, an empty undo, a saved question and a store that reorders JSON keys.
- Play two sessions side by side. Reset one and try an incompatible save. The other session must remain unchanged.

### Checks for hosts and individual adventures

These checks belong to the projects using the kit. They are independent of the npm package release.

- **Classic adventures.** Complete a winning route in each supported edition using typed commands through the offline Classic parser. Use only the clues and vocabulary available to the player.
- **Colossal Cave.** Wait for the owner’s personal playtest of the first 13 ports before starting either Colossal Cave port.
- **Hosts that accept retries.** Deliver the same WAIT request twice and verify one turn and the same reply. Submit WAIT again as a new request and verify a second turn.
- **Take a Lantern.** In the website repository, check catalog links, begin and resume, clicks versus typed commands, saves and the responsive layout. Compare the same ANSI title on desktop and in the terminal. Check the narrow-screen fallback and Start button on a phone. Compare browser and server play with both shells. Test live AI parsing and spending controls separately when the site uses a paid provider.
- **Historical adventures.** Compare a TypeScript edition of *Ruins at Time's Edge* with the 214 historical cases, distinguishing parser differences from game behavior. Check the *Germany 1942* clock at a boundary where WAIT and a periodic event both advance it.
