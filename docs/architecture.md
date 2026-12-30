# Write a host for an adventure

Use Classic Adventure Kit to embed a text adventure in a browser or a Node.js app. The **game engine** applies the author’s rules and tracks the game state. The **host** handles player input and displays the results. Keeping them separate lets you change the user interface without rewriting the adventure.

Both JSON and TypeScript adventures use the same programming interface. Your host can use the kit’s built-in command parser, supply its own or pass in actions directly. The engine processes one action at a time.

## Design philosophy

**The framework manages the world and the programmer writes the game.** The kit resolves names, keeps track of objects and advances time. The author decides whether the player can reach a key through the bars and what happens when the gate opens.

**JSON rules** make a puzzle easy to inspect. Read the conditions in order, see what changes and find the exact reply. Keep the vocabulary small. Use conditions and effects for recurring adventure mechanics. When a puzzle needs an algorithm, a simulation, a loop or many variations of one command, use TypeScript. A small format that covers common adventures is more useful than a second general-purpose programming language.

**TypeScript** lets the programmer express the rule as an ordinary function. Keep the checks, changes and reply for one verb together. Use the language for branching, arithmetic and reusable functions. Use the kit for world operations whose details every author would otherwise need to get right, such as resolving two keys, moving one and undoing the move.

## The host interface

The same **game** definition can serve multiple players. Give each player a separate session. The host keeps that session between inputs or restores it from a [compact save](#compact-saves).

Import `GameSession` from `classic-adventure-kit`. The interface and the public data types live together in `src/host-interface.ts` in the source repository. A host that accepts `GameSession<Save>` can store the value returned by `snapshot()` and send it back to `restore()` without knowing any of its fields.

```ts
import { createSession, type GameSession } from 'classic-adventure-kit'
import game from './orchard/game.ts'

function play<Save>(session: GameSession<Save>, commands: string[]) {
  const transcript = [session.start().text]
  for (const line of commands) {
    const result = session.submit(line)
    transcript.push(result.text)
    if (result.outcome) break
  }
  return transcript.join('\n')
}

console.log(play(createSession(game), ['open gate', 'take key', 'east', 'south']))
```

The caller chooses the game. To use JSON in the example, import `loadRules` and pass `createSession(loadRules(parsedDocument))` to `play`. A browser can get the document from a fetch response. A Node.js host can read a local file and parse it with `JSON.parse`. Both shells and the walkthrough runner select the loader by file extension. Only import TypeScript and JavaScript modules you trust.

| Call | What the host gets |
| --- | --- |
| `format`, `gameId` | Scope storage by game format, game ID and player. The two formats are `typescript` and `json-rules`. |
| `getPlayerView()` | A detached public view, including the title, location, exits, visible and carried items, accessible contents, turn, prompt, choices and any ending. Reading it costs no turn. |
| `start()` | Opening text and the initial room. Use `start({describeRoom:false})` when a panel already shows the room. |
| `submit(line)` | A parsed line with replies, status and total turns spent. |
| `execute(action)` | One structured action. `executeLine(actions)` groups several under one undo point. |
| `verbs()`, `getBriefing()` | Vocabulary and current parser context. Keep the briefing separate from the player display. |
| `submitWithParser(line, interpreter)` | An asynchronous line. The local parser gets first try. Await completion before reading the view or snapshot. |
| `snapshot()`, `restore(save)` | A detached, JSON-serializable save and a way to resume it. Restore validates compatibility before replacing the session and clears its local undo history. |
| `undo()`, `reset()` | Undo one game-changing input or start a fresh playthrough. |

The [terminal](terminal.md#play-and-save) intercepts HELP, SAVE, LOAD, RESTORE, RESTART, UNDO, QUIT and `/note` before calling the game. These are host controls. The optional `session.help` text comes from the game. HELP can show that public text without exposing the private parser briefing. A graphical host can offer buttons instead. Render text as text. The ANSI terminal permits title colors and strips unsafe sequences.

### Start and refresh a session

Call `createSession(game, options)` for either format. All options are optional. Use `seed` for [repeatable randomness](testing.md#repeat-a-random-event), `undoLimit` for the number of prior game-changing inputs kept in memory (default 100, zero disables it), and `traceActions` for [resolved action records](#review-a-terminal-session). Ordinary sessions choose a random 32-bit seed.

Read `getPlayerView()` to render the latest state. After Restore or Undo, the operation can succeed with `ok` even when the restored scene has a pending question or ending. Read choices and outcomes from the refreshed view.

| Screen | What to display |
| --- | --- |
| `title` | Show only `title` and optional `titleArt`. Other fields can contain initial values from before the startup hooks. Send only title data to a remote title screen. |
| `play` | Show the `location` ID, name and description as needed. Lists of `{id, name}` choices give visible room `objects`, directly carried `inventory` and available `exits`. Accessible items in carried containers appear under `packed` with an extra `inside` container ID. Show `turn` and optional `score` and `objective`. Pair `prompt` with `choices` when the player needs to disambiguate. |
| `end` | Show `outcome` (`victory`, `defeat` or `quit`), the final reply and any score. Offer Undo and Restart if supported. |

Call `start()` once on a new playthrough. `reset()` creates and starts a new world itself, reruns registration, clears undo history and reuses the seed chosen when the session was created. Calling `start()` again returns a refusal. To continue a saved game, use `restore()`.

### Supply actions and read results

An `Action` has a required `verb` and optional `noun`, `preposition`, `target` and `literal`. Supply nonempty strings. A literal replaces the noun. Omit unused fields. For structured input, use registered verb and object IDs, or a visible exit ID for GO. The engine checks availability even with exact IDs.

- `execute()` returns `unknown` for a malformed action during play. `executeLine()` checks the shape of the whole array first. A malformed entry throws before the first action runs. A valid but unsuccessful action follows the normal [line rules](#from-one-line-to-one-action).
- A `Result` contains an ordered `messages` array, formatted `text`, [status](testing.md#action-results), actual `turnsSpent` and, when applicable, choices or outcome. A `LineResult` adds `results` for attempted actions and `skipped` when the runner discarded one or more remaining actions. The kit separates the opening, room description, visible objects and exits with blank lines. Keep authored line breaks when displaying a reply. A host can show this count without parsing or resubmitting the line. Its status is the last result's, with combined text and total cost.
- Input operations add `createsUndoPoint`. Changes only to pronoun focus or a pending question are still saved but do not create an undo point. A single undo reverses all completed actions on one game-changing line. If the stack is empty, Undo returns `blocked`.

### Use an optional interpreter

Call `await session.submitWithParser(line, interpret)`. The local parser runs first. Only an unresolved command reaches `interpret`. A recognized verb with an unavailable object, a clarification or a failed puzzle check does not trigger a second interpretation.

The callback receives one command and a fresh `Briefing`. Return a promise for one action or `null`. The briefing contains the current location and exits, vocabulary with aliases, meanings and argument flags, objects with aliases and possession or container information, and any available focus or pending question. A magic verb may be listed. Keep the briefing separate from visible help and never offer magic words as hints. Return literal answers in the player's own wording.

If the callback rejects or declines, the command is unknown and earlier successful actions on the line stand. Await the whole operation before issuing another command, saving or rendering. Keep interpreter credentials, tests and solutions outside the briefing.

### Plan several actions in the host

An AI parser can interpret a request such as “Go back to the lair.” Take a Lantern’s web host supplies a short history of rooms, exits and actions the player has seen. Its AI parser uses those observations to suggest a route. Keep the history with the player’s session and update it on Undo, restart and restore. Keep raw transcripts, private game state and puzzle answers out of model requests.

The callback above returns only one action. For a route, the host validates the proposed sequence separately and calls `executeLine(actions)` after the current input has finished. Never pass unchecked model output to this method. Check exit and object IDs against public observations and exclude magic verbs and literal answers. Never retry a move that the game already refused.

The same engine checks each action in order. It stops at the first result other than `ok`. If a gate blocks the second move, the first move still counts. One Undo reverses the completed moves together.

## Review a terminal session

Recording is an opt-in host feature. See [Record a playtest](testing.md#record-a-playtest) for human and AI sessions. Both shells share the recorder in `cli/playtest.ts`. The host intercepts [`/note`](testing.md#add-a-player-note) before parsing a game command. Only the recorder handles the comment, so it cannot replace a pending answer, increment the submission number or create an Undo point. The recorder uses the submitted text, returned results and public player view. It never reads a private save. A log failure after a move cannot undo the move or resubmit the input.

For a custom host, `createSession(game, { traceActions: true })` includes an optional `action` field on each resolved result. For lines, inspect `results` in order. An unrecognized word, unresolved object or pending question has no resolved action. The option only adds information to returned results. File handling stays in the host, and the default session omits this trace.

## A replicated host

A serverless function can load a compact snapshot from a shared database, process one input and save the updated snapshot. Any server running the same edition can handle the next move. For example, Take a Lantern uses Turn Zero functions and PostgreSQL. A host can store the following records.

| Record | Contents |
| --- | --- |
| Playthrough | Owner, session ID, engine, game ID, pinned game build, revision, current private save. |
| Undo point | Session ID, prior revision and the private save from before one game-changing input. |
| Receipt | Unique session ID and request ID pair, the input it identifies and the committed public response. |

Treat a **revision** as a count of accepted requests. The game clock measures time inside the story. A question can change the revision without spending a turn.

1. Authenticate the player and verify ownership. Accept a request ID, expected revision and one line. On a retry, return the stored response for that same input. Reject reuse of an ID with different input.
2. Read the saved session at the expected revision. Resolve the trusted game build on the server. For either format, [disable local undo](#start-and-refresh-a-session) with `{undoLimit: 0}` when the database manages it. Restore the saved value. Only a new playthrough calls `start()`.
3. Submit the line. Keep the previous save as an undo point if `result.createsUndoPoint` is true. **Always store the next save**, even for a clarification, an examination or a blocked command. A free action can change what “it” means.
4. In one transaction, check the receipt again and update the playthrough only if its revision still matches. Store the new revision, save, undo change and receipt together. A retry gets its original response. A different stale request must refresh before continuing.
5. Return the public reply, player view and revision. Keep the save, briefing and undo records private. Never accept a browser's proposed replacement for the authoritative save.

For UNDO, restore the most recent prior save and remove that history entry in the same transaction. Return a blocked reply when the history is empty. Limit history length. Clear it when loading a named save or restarting. Store a transcript separately if the player needs scrollback.

The following function illustrates the engine work between the database read and conditional commit. No database connection belongs in the game.

```ts
function applyLine<Save>(session: GameSession<Save>, before: Save, line: string) {
  session.restore(before)
  const reply = session.submit(line)
  return {
    current: session.snapshot(),
    undo: reply.createsUndoPoint ? before : undefined,
    response: { text: reply.text, status: reply.status, view: session.getPlayerView() }
  }
}
```

Concurrent replicas can compute the same input twice even though only one result commits. Before calling a paid interpreter, reserve the request ID and handle interrupted requests. A database commit alone cannot prevent duplicate external charges. Keep adventure handlers free of external side effects and use the supplied random generator.

The kit tests this protocol against a simulated store. The kit ships without a database, a web service or a platform-specific adapter.

## Compact saves

The loaded definition supplies the starting rooms, exits and objects. Each replica can reuse the same module for all its players. Treat the definition as read-only. The engine gives each session its own mutable working copy in memory. Unchanged descriptions, names and placements never need to travel to or from the database.

For example, if a player picks up the bell, the `objects` part of the save can be as small as `{"bell":{"at":"carried"}}`. The name, description and aliases still come from the game. Put the bell back where it started and that change disappears. If the player opens a door, only the changed room fields are saved. A changed list of exits or aliases replaces the entire list. A null field clears an optional value.

The engine compares the working world with the original definition after each submitted line and keeps the resulting snapshot for the next save or undo. The save contains all author variables, the clock and the other session facts needed to resume. Each save stands alone against its game build, so loading one requires no transcript, history or previous saves. The comparison still visits the rooms and objects in memory. There are no database lookups in game handlers.

Version 2 is the compact storage format. The session can also read compatible version 1 full-world saves. Room and object IDs must still exist. JSON saves preserve the original exit order, IDs and destinations. Old pending questions without reliable word origins still resolve, but the parser avoids repeating ambiguous saved target names in error messages. JSON rules saves carry an explicit format identifier. The author's `saveVersion` defaults to 1. The kit checks this value, game ID and format. It does not fingerprint the code or data. Pin the adventure build for a continuing game and raise `saveVersion` when changes to the defaults or rules would invalidate progress. For private tests in either format, `session.inspectWorld()` returns a detached full world, including hidden objects. Keep that out of host responses.

## Two ways to define a game

Each port keeps `game.ts` and its TypeScript map in `setting.ts` next to a standalone `adventure.json`. Neither edition imports the other. Both use a shared `tests/` folder. In a normal project, choose just one format.

The shared engine creates a world for each session. A TypeScript author registers one handler per verb, optionally selecting standard handlers. A JSON game starts with standard verbs, then installs ordered blockers and rules. Both formats use the same parser, world operations, results, clock and save machinery. The kit tags saves by format so one edition cannot load the other’s private state. Authors can use the same walkthroughs without sharing save files. See the [TypeScript reference](typescript-reference.md) and [JSON rules](json-rules.md).

### Source map

Each system file below has a corresponding guide. Import author and host APIs from `classic-adventure-kit`. The files themselves, internal registration tables, event dispatch, terminal drawing and save comparisons are implementation details. The package exposes types for callers who want to annotate definitions, actions and results explicitly.

| Source under `src/` | Behavior to look up |
| --- | --- |
| `index.ts` | [Session creation, reset, Undo and inputs](#start-and-refresh-a-session). Exports `Game`, `Session`, `World`, `StandardVerb` and the public entry points. |
| `host-interface.ts` | [GameSession and PlayerView](#the-host-interface), [Action, Result, LineResult and InputResult](#supply-actions-and-read-results), [Briefing and Interpreter](#use-an-optional-interpreter). |
| `types.ts` | [Definition, Room, Exit, Thing and Variables](typescript-reference.md#define-the-world), [Handler and VerbOptions](typescript-reference.md#register-a-verb), [ActionResult and Hook](typescript-reference.md#return-a-result), [Snapshot](#compact-saves). |
| `typescript/game.ts` | [Adventure, defineGame and state inference](typescript-reference.md#define-the-world). |
| `json-rules/schema.ts` | [JSON fields](json-rules.md#the-world), [conditions](json-rules.md#conditions) and [effects](json-rules.md#effects-and-replies). |
| `json-rules/load.ts` | [loadRules and validation stages](json-rules.md#load-and-validate-a-game). |
| `json-rules/interpreter.ts` | [Blockers, replacements and timing](json-rules.md#actions-and-time), [events and light](json-rules.md#events-and-lighting). |
| `action.ts` | [Structured action validation](#supply-actions-and-read-results) and [legal handler results](typescript-reference.md#return-a-result). |
| `parser.ts` | [Commands, aliases, questions, phrases and pronouns](authoring.md#how-the-parser-turns-words-into-ids), [interpreted input checks](#use-an-optional-interpreter). |
| `engine.ts` | [Action order, timing and interruptions](#from-one-line-to-one-action). |
| `standard.ts` | [Standard operations and overrides](typescript-reference.md#choose-standard-verbs), [aliases](authoring.md#commands-and-aliases). |
| `world.ts` | [World operations](typescript-reference.md#read-and-change-the-world), [hooks](typescript-reference.md#return-a-result) and [views](#start-and-refresh-a-session). |
| `containers.ts` | [Storage, visibility, capacity and reach](authoring.md#containers). |
| `snapshot.ts` | [Initial values](authoring.md#define-stable-ids-and-state), [save compatibility and restore](#compact-saves). Restore uses definition order for numbered choices. |

| Source under `cli/` | Behavior to look up |
| --- | --- |
| `main.ts` | [Game loading, shell selection and flags](terminal.md#choose-a-shell). |
| `host.ts` | [Controls, slots and terminal replies](terminal.md#play-and-save). |
| `ansi.ts` | [Title, keyboard controls, panels and compact mode](terminal.md#ansi-controls-and-title-art). |
| `plain.ts` | [Pipes, prompts, diagnostics and exit status](terminal.md#pipe-commands-into-a-game). |
| `text.ts` | [Wrapping, styling and terminal control filtering](terminal.md#ansi-controls-and-title-art). |
| `playtest.ts` | [Private transcripts, notes and write failures](testing.md#record-a-playtest). |
| `walkthrough.ts` | [File discovery](testing.md#run-the-full-regression-suite-for-a-game), [inputs and assertions](testing.md#write-a-walkthrough-step). |

Register handlers once per new session. Read changing data through the world inside each handler. A mutable module variable or closure counter would disappear on the next replica. A save includes mutable rooms and objects, placements, author variables, clock, random sequence, score, ending, focus and pending question. A change to the save format or an incompatible game revision should fail explicitly. Increase the game's `saveVersion` when old progress no longer makes sense.

## From one line to one action

The line runner resolves each command against the world left by the previous one. It attempts the next command only when the previous result is `ok`. A refusal, ambiguity, unknown verb, warning or ending stops the line. Earlier successful actions stand. An exception from the game or failed state validation rolls back the entire input. [Interpreter failures](#use-an-optional-interpreter) count as declines.

The [parser](authoring.md#how-the-parser-turns-words-into-ids) maps verb aliases to the registered verb and noun phrases to object IDs. A host can call `session.execute({verb:'unlock', noun:'iron-gate', preposition:'with', target:'brass-key'})`. The corresponding handler receives the same fields. Adjectives and pronouns are resolved before dispatch. The optional preposition distinguishes IN from ON when a game needs that distinction.

1. Resolve the verb and references. A question, missing object or unknown word returns immediately. A visible object outside reach can cost time if the author charges for the attempt.
2. Run one action handler. It can call a world operation directly. GO triggers `leave`, verifies the exit again, moves and triggers `enter`. Block travel in `leave`. This stops the move and skips the rest of the JSON row. By `enter` the player is already in the new room. A refusal there leaves the player in place and later effects can still run.
3. Apply the result, remember the noun on success and emit `after` once if the action succeeded and play continues. A refusal leaves the previous pronoun focus intact.
4. Use the result's `turns`, then the verb's cost, then the status default. A refusal defaults to zero and other action results to one. Increment the turn before each `turnEnd`. An event warning, refusal or ending interrupts further ticks. A paid action that ends play immediately counts its cost and skips ordinary timed events.
5. Standard GO describes the destination after timed changes. Supply arrival text for scripted `g.move()` and `movePlayer`. An ending runs `end` once. Return the messages and actual elapsed turns to the host.

A TypeScript handler returns an `ActionResult`. Only the parser produces `unknown` and `clarify`. The host receives a `Result` with the combined messages, final status and actual cost. Invalid handler replies and bad turn costs roll back the whole input.

Both formats can attach a short public `meaning` to a verb. Describe what it means without exposing consequences or the solution. Route player text through `submit()` or [`submitWithParser()`](#use-an-optional-interpreter). These check that the player supplied a magic verb or literal answer. Use `execute()` and `executeLine()` for trusted structured actions only. They have no original words to check. The default parser works offline.

See also [writing a game](authoring.md) and [testing it](testing.md).
