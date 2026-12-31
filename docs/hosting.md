# Write a host for an adventure

Use Classic Adventure Kit to embed a text adventure in a browser or a Node.js app. The **game engine** applies the author’s rules and tracks the game state. The **host** handles player input and displays the results. Keeping them separate lets you change the user interface without rewriting the adventure.

Both JSON and TypeScript adventures use the same programming interface. Your host can use the kit’s built-in command parser, supply its own or pass in actions directly. The engine processes one action at a time.

## The host interface

The same **game** definition can serve multiple players. Give each player a separate session. The host keeps that session between inputs or restores it from a [compact save](sessions.md#compact-saves).

In your [Orchard project](authoring.md#install-the-kit), save the following as `host.ts` beside `game.ts`. Run it with `node host.ts` to see the winning moves.

Import `GameSession` from `classic-adventure-kit`. The interface and the public data types live together in `src/host-interface.ts` in the source repository. A host that accepts `GameSession<Save>` can store the value returned by `snapshot()` and send it back to `restore()` without knowing any of its fields.

```ts
import { createSession, type GameSession } from 'classic-adventure-kit'
import game from './game.ts'

function play<Save>(session: GameSession<Save>, commands: string[]) {
  const transcript = [session.start().text]
  for (const line of commands) {
    const result = session.submit(line)
    transcript.push(result.text)
    if (result.outcome) break
  }
  return transcript.join('\n')
}

console.log(play(createSession(game), [
  'open gate', 'east', 'look under roof', 'take key', 'south', 'give key to beekeeper',
  'north', 'fix roof'
]))
```

The caller chooses the game. To use JSON in the example, import `loadRules` and pass `createSession(loadRules(parsedDocument))` to `play`. A browser can get the document from a fetch response. A Node.js host can read a local file and parse it with `JSON.parse`. Both shells and the walkthrough runner select the loader by file extension. Only import TypeScript and JavaScript modules you trust.

| Call | What the host gets |
| --- | --- |
| `format`, `gameId` | Scope storage by game format, game ID and player. The two formats are `typescript` and `json-rules`. |
| `getPlayerView()` | A detached public view, including the title, location, exits, visible and carried items, accessible contents, turn, prompt, choices and any ending. Reading it costs no turn. |
| `start()` | Opening text and the initial room. Every host starts the same way. |
| `submit(line)` | One command with its reply, status and turns spent. |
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

- `execute()` returns `unknown` for a malformed action during play. `executeLine()` checks the shape of the whole array first. A malformed entry throws before the first action runs. A valid but unsuccessful action follows the normal [line rules](architecture.md#from-one-line-to-one-action).
- A `Result` contains an ordered `messages` array, formatted `text`, [status](testing.md#action-results), actual `turnsSpent` and, when applicable, choices or outcome. Display `text` as returned. The kit leaves a blank line between messages, including event warnings and room descriptions. It also separates the room description, visible objects and exits. Line breaks within a message stay as the author wrote them.
- Use `result.parts` to lay out a reply. Each part has `kind` and `text`. A `story` part is a reply or event, including a requested LOOK. A `room` part is an automatic description. A `prompt` asks for clarification. A `confirmation` acknowledges undo or restore. The optional host helper `panelEntry(result, view.location)` keeps the full `text` and supplies `besideScene.text` when the panel shows the current room. Each form also provides `withoutPrompt` when the question can appear beside the input. An empty string is a valid reply when the panel shows everything.
- Call `getPlayerView()` for the current room, exits, visible items, inventory, container contents and pending choices. A scrolling terminal can print the full reply. A host with a scene panel can show the current room there, keep earlier stops in the transcript and place a pending question beside the input. Neither host needs to recognize words in the story.
- A `LineResult` adds `results` for attempted actions and `skipped` when the runner discarded one or more remaining actions. Its `text` separates replies with a blank line. The status comes from the last result and the turn count includes all attempted actions.
- Input operations add `createsUndoPoint`. Changes only to pronoun focus or a pending question are still saved but do not create an undo point. A single undo reverses all completed actions on one game-changing line. If the stack is empty, Undo returns `blocked`.

### Use an optional interpreter

Call `await session.submitWithParser(line, interpret)`. The local parser runs first. Only an unrecognized single command reaches `interpret`. A recognized verb with an unavailable object, a clarification or a failed puzzle check does not trigger a second interpretation.

The callback receives one command and a fresh `Briefing`. Return a promise for one action or `null`. The briefing contains the current location and exits, vocabulary with aliases, meanings and argument flags, objects with aliases and possession or container information, and any pending question. The Classic parser’s last noun can be stale or ambiguous, so the briefing omits it. Ask for clarification when a reference is unclear. A magic verb may be listed. Keep the briefing separate from visible help and never offer magic words as hints. Return literal answers in the player's own wording.

If the callback rejects or declines, the command is unknown and costs no turn. Await the whole operation before issuing another command, saving or rendering. Keep interpreter credentials, tests and solutions outside the briefing.

### Plan several actions in the host

When `submit` or `submitWithParser` returns `compound: true`, the entire input is unresolved. No action has run. Without AI, display the rephrase prompt. With AI, send the original input and starting briefing once. Check the complete proposal before calling `executeLine`. Never execute part of a request to discover what the next part means. A game refusal after dispatch is final.

An AI parser can interpret a request such as “Go back to the lair.” Take a Lantern’s web host supplies a short history of rooms, exits and actions the player has seen. Its AI parser uses those observations to suggest a route. Keep the history with the player’s session and update it on Undo, restart and restore. Keep raw transcripts, private game state and puzzle answers out of model requests.

The player can also request a sequence by describing when to act. For example, “Cross as the bell rings” can mean WAIT then GO if the public scene describes a recurring bell and identifies the crossing. “Cross” alone supplies no timing instruction. Never invent a wait to help the player win. If the condition cannot be expressed safely, ask for a simpler command and leave the player in place.

The callback above returns only one action. For a route, the host validates the proposed sequence separately and calls `executeLine(actions)` after the current input has finished. Never pass unchecked model output to this method. Check exit and object IDs against public observations and exclude magic verbs and literal answers. Never retry a move that the game already refused.

The same engine checks each action in order. It stops at the first result other than `ok`. If a gate blocks the second move, the first move still counts. One Undo reverses the completed moves together.

## Review a terminal session

Recording is an opt-in host feature. See [Record a playtest](playtesting.md#record-a-playtest) for human and AI sessions. Both shells share the recorder in `cli/playtest.ts`. The host intercepts [`/note`](playtesting.md#add-a-player-note) before parsing a game command. Only the recorder handles the comment, so it cannot replace a pending answer, increment the submission number or create an Undo point. The recorder uses the submitted text, returned results and public player view. It never reads a private save. A log failure after a move cannot undo the move or resubmit the input.

For a custom host, `createSession(game, { traceActions: true })` includes an optional `action` field on each resolved result. For lines, inspect `results` in order. An unrecognized word, unresolved object or pending question has no resolved action. The option only adds information to returned results. File handling stays in the host, and the default session omits this trace.

Next, [save and restore sessions](sessions.md) or explore [how the engine executes an action](architecture.md#from-one-line-to-one-action).
