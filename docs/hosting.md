---
title: Write a host for an adventure
description: Embed a Classic text adventure in a browser or Node.js app. Connect the player interface to a game session and handle commands.
---

# Write a host for an adventure

Use Classic Adventure Kit to embed a text adventure in a browser or a Node.js app. The **game engine** applies the author’s rules and tracks the game state. The **host** handles player input and displays the results. Keeping them separate lets you change the user interface without rewriting the adventure.

## Choose a host interface

**Universal Adventure Interface (UAI).** For a host that plays multiple engines, use the named `engine` from `classic-adventure-kit/engine` for JSON. Give `engine.createSession` a portable game source. The session handles parsing behind `submit({kind:'line', text})`. Use `getPlayerView()` for redraws, keep checkpoints private and let the shared host manage undo, redo, restart and named saves. See the shared example in `universal-adventure-interface/examples/terminal/README.md`.

Only `.cak.json` selects this data loader automatically. A trusted launcher can import a reviewed TypeScript definition and export the result of `bindAdventure(game, {id, entry, build})` as its own UAI engine. Pin the module in the launcher, use the export's package path for `id`, and update `build` whenever the game or its dependencies change. Never import a path chosen by a listing or evaluate game source bytes. The host needs only the resulting engine.

**Native Classic API.** The remaining examples use the kit's own sessions, parser and action types. Use these when you need to test individual rules or control parsing yourself. Both JSON and TypeScript adventures use the same native API. A host that accepts text calls a parser. A host that already knows the action, such as a map with clickable exits, can call the engine directly. Both get the same structured replies and player view.

## The host interface

Call `aboutEngine()` to identify the installed engine before loading a game. It returns `{ type: "classic", version }`, where `version` is the package version. A host that supports both Classic and Thinking can choose its input handling here. The native Classic interface accepts actions. A UAI host sends input events to either engine.

The same **game** definition can serve multiple players. Give each player a separate session. The host keeps that session between inputs or restores it from a [compact save](sessions.md#compact-saves).

In your [Orchard project](authoring.md#install-the-kit), save the following as `host.ts` beside `game.cak.ts`. Run it with `node host.ts` to see the winning moves.

Choose the import that matches the job.

| Import from | Use it to |
| --- | --- |
| `classic-adventure-kit` | Define a TypeScript game with `defineGame` or load JSON with `loadRules`. Import game types such as `Game`, `Variables` and `World` here. |
| `classic-adventure-kit/engine` | Identify the engine, create sessions and import the host contract, including `GameSession`, `Action`, `PlayerView`, `Result` and `Snapshot`. |
| `classic-adventure-kit/helpers` | Parse commands and format replies. A client can use these helpers without loading the engine. |

A host that accepts `GameSession<Save>` can store the value returned by `snapshot()` and send it back to `restore()` without knowing any of its fields.

```ts
import { createSession, type GameSession } from 'classic-adventure-kit/engine'
import { createParser, formatReply, runParsed } from 'classic-adventure-kit/helpers'
import game from './game.cak.ts'

function play<Save>(session: GameSession<Save>, commands: string[]) {
  const parser = createParser()
  const transcript = [formatReply(session.start().parts)]
  for (const line of commands) {
    const parsed = parser.parse(line, session.getParserContext())
    if (parsed.kind === 'clarification') {
      session.rememberClarification(parsed.question)
      transcript.push(parsed.question.prompt)
      continue
    }
    if (parsed.kind === 'unrecognized') {
      transcript.push(formatReply(runParsed(session, parsed).parts))
      continue
    }
    const result = session.executeLine(parsed.actions)
    transcript.push(formatReply(result.parts))
    if (result.outcome) break
  }
  return transcript.join('\n\n')
}

console.log(play(createSession(game), [
  'open gate', 'east', 'look under roof', 'take key', 'south', 'give key to beekeeper',
  'north', 'fix roof'
]))
```

The caller chooses the game. To use JSON in the example, import `loadRules` and pass `createSession(loadRules(parsedDocument))` to `play`. A browser can get the document from a fetch response. A Node.js host can read a local file and parse it with `JSON.parse`. Both shells and the walkthrough runner select the loader by file extension. Only import TypeScript and JavaScript modules you trust.

Parsing does not change the session. For example, `EXAMINE HIVE` in the orchard matches two hives. The parser asks “Which hive?” The host saves the complete `parsed.question`, including the unfinished action, and shows only the public prompt and choices. When the player types `WHITE`, the parser uses the updated context and returns `{ kind: 'actions', actions: [{ verb: 'examine', noun: 'white' }] }`. The host passes the action list to `executeLine` unchanged. Asking costs no time.

For a scrolling terminal, `runCommand(session, line)` handles the whole exchange in one call, including any custom reply to an unknown verb. If you already have a parse result, `runParsed(session, parsed)` handles all three cases without parsing again. Import either helper from `classic-adventure-kit/helpers`.

| Session member | How to use it |
| --- | --- |
| `format`, `gameId` | Scope storage by game format, game ID and player. The two formats are `typescript` and `json-rules`. |
| `start()` | Get the opening text and initial location. |
| `getPlayerView()` | Read the public scene, inventory, any question and any ending without spending a turn. |
| `unknown(verb)` | Get the game’s reply to an unknown verb without spending a turn. |
| `getParserContext()` | Read the scene, local parser memory and vocabulary. The `verbs` list includes aliases. Keep the full context private. |
| `rememberClarification(question)` | Save a parser question so the next input can answer it. Pass `undefined` to clear it. |
| `execute(action)`, `executeLine(actions)` | Run one action or group several actions under one undo point. |
| `snapshot()`, `restore(save)` | Save a detached JSON value or resume a compatible save. Restoring clears local undo history. |
| `undo()`, `reset()` | Undo one game-changing input or start a fresh playthrough. |

The [terminal](terminal.md#play-and-save) handles HELP, SAVE, LOAD, RESTORE, RESTART, UNDO, QUIT and `/note` before parsing a game command. A graphical host can offer buttons for the same controls. The host asks for any confirmation before acting. On a successful Undo or Restore the engine returns `ok` without a message. The host can acknowledge the operation and refresh the view.

HELP can show the author’s optional public `session.help` text. Keep the parser briefing private. Render game text as text. The ANSI terminal permits title colors and strips unsafe sequences.

### Start and refresh a session

Call `createSession(game, options)` for either format. All options are optional. Use `seed` for [repeatable randomness](testing.md#repeat-a-random-event), `undoLimit` for the number of prior game-changing inputs kept in memory (default 100, zero disables it), and `traceActions` for [resolved action records](#review-a-terminal-session). Ordinary sessions choose a random 32-bit seed.

Read `getPlayerView()` to render the latest state. After Restore or Undo, the operation can succeed with `ok` even when the restored scene has a pending question or ending. Read choices and outcomes from the refreshed view.

| Screen | What to display |
| --- | --- |
| `title` | Show only `title` and optional `titleArt`. Other fields can contain initial values from before the startup hooks. Send only title data to a remote title screen. |
| `play` | Show the scene and inventory described below. Include `turn` and any `score` or `objective`. |
| `end` | Show `outcome` (`victory`, `defeat` or `quit`), the final reply and any score. Offer Undo and Restart if supported. |

| View field | Contents |
| --- | --- |
| `location` | Current `id`, `name` and `description`. |
| `exits` | Display each route’s `label` and use its `id` for GO. The private `destinationId` stays in the game. |
| `visibleObjects` | Items in sight at this location, each with an `id` and `name`. |
| `inventory` | Items carried directly, each with an `id` and `name`. |
| `carriedContents` | Accessible items inside carried containers. Each adds `containerId` to its `id` and `name`. |
| `question` | When the parser needs a choice, show its `prompt` and `choices`. The host supplies the ordinary input prompt. |

Call `start()` once on a new playthrough. `reset()` creates and starts a new world itself, reruns registration, clears undo history and reuses the seed chosen when the session was created. Calling `start()` again returns a refusal. To continue a saved game, use `restore()`.

### Supply actions and read results

An `Action` has a required `verb` and optional `noun`, `preposition`, `target` and `literal`. Supply nonempty strings. A literal replaces the noun. Omit unused fields. For structured input, use registered verb and object IDs, or a visible exit ID for GO. The engine checks availability even with exact IDs.

- `execute()` returns `unknown` for a malformed action during play. `executeLine()` checks the shape of the whole array first. A malformed entry throws before the first action runs. A valid but unsuccessful action follows the normal [line rules](architecture.md#from-one-line-to-one-action).
- A `Result` gives the [status](testing.md#action-results), `turnsSpent`, any `outcome` and the reply in reading order. The engine returns the reply once, as `parts`. A host can display them individually or call `formatReply(result.parts)` to join the paragraphs with blank lines.
- A `LineResult` adds `results` for attempted actions and `skipped` for any remaining actions. The status comes from the last result. The turn count includes all attempted actions.
- Input operations add `createsUndoPoint`. A change to pronoun focus or a pending question alone is worth saving but does not use an undo slot. One undo reverses all completed actions on a game-changing line. An empty history returns `blocked`.

### Show the scene and the story

An action returns a reply in `result.parts`. Call `session.getPlayerView()` separately after each input for the [current public view](#start-and-refresh-a-session), including the room, visible objects, exits and inventory. Each part captures what the player saw **at that point in the reply**. Reading the view costs no turns.

| Part | What to show |
| --- | --- |
| `{ type: 'text', text }` | Keep the words in the story, including any authored event or warning. |
| `{ type: 'location', source: 'automatic', location }` | Show the opening or arrival in the story or in a separate scene panel. |
| `{ type: 'location', source: 'reply', location }` | Keep a requested description in the story, even with the panel visible. |

Use `formatPart(part)` for the plain text of one part. To update an older host, replace `result.text` with `formatReply(result.parts)`, `result.messages` with `result.parts.map(formatPart)` and `session.verbs()` with `session.getParserContext().verbs`. The helpers are separate from the session.

A location part captures `id`, `name`, `description`, `visibleObjects` and `exits` together. In *The Orchard*, open the gate and type `GO EAST`. The panel shows the orchard. Now type `LOOK`. The description appears in the story too. A game can charge a turn for LOOK, so an event may change the scene after that reply. Always refresh the panel from `getPlayerView()`.

The shared display types also allow an optional `illustration` on a location or object and an illustration part with a `text` alternative. Classic games currently produce text and location parts. A text host needs no image or video support.

The optional `panelEntry(result, view.location)` helper keeps full `text` for history, logs and displays without a room panel. With a full panel, use `entry.besideScene ?? entry` for each entry, including earlier moves. After a quiet move, show the saved destination name if the short reply is empty. Keep the opening separate from player commands. Use `withoutPrompt` while the question appears beside the input. Intermediate stops, authored words and requested descriptions stay in the transcript.

### What each host displays

| Change | Plain terminal (TTY) | ANSI with a full panel and Take a Lantern |
| --- | --- | --- |
| Start or enter a room | Print the full room after any introductory text. | Refresh the panel. Show the destination name if the move has no other reply. |
| The current room’s description changes | Print the full updated room once, after the reply. | Refresh the panel. Keep earlier replies as they were. |
| Pick up or drop an object | Print the game’s reply. | Print the reply and refresh the panel. |
| Only inventory, visible objects or exits change | No additional output. | Refresh the panel. |
| Ask to `LOOK` | Print the game’s actual reply. | Keep the game’s actual reply in the story. |
| The game emits text | Print it in order. | Print it in order. |
| Play ends | Keep the closing text. If the final room appears automatically, show its heading and description without the object and exit lists. | Keep the closing text in the story and show the outcome. |

For each structured location, the plain terminal prints the room name as a heading such as `** The courtyard **`, followed by the description, visible objects and exits. It separates these sections with blank lines and omits empty lists. The heading belongs to the terminal. Other hosts can use the same location name in a panel.

Compare `location.id` and `location.description` before and after each input, even a free action. When the ID stays the same and the description changes, use the latest `view.location`, `view.visibleObjects` and `view.exits` to print the full room. Skip that refresh if a structured location part already describes the updated room. There is no need to compare lists or search the game’s prose.

The standard `LOOK` describes the room. Authors can customize its reply or charge a turn for it. If `LOOK` shows “Low tide.” and a timed event changes the room to “High tide.”, the plain terminal prints both in order. A panel shows high tide while the story keeps the original reply. Never issue a second `LOOK` to refresh the scene.

### Use an optional interpreter

When the parser returns `kind: 'unrecognized'`, the host can try its own interpreter before displaying a message. The offline helper uses the game’s unknown-verb reply when `fallback` is true. Otherwise it returns the supplied `message` and `status`. A clarification already has a question to show. Once an action runs, its result stands, including a refusal.

Send the original input and `publicBriefing(context)` to the model. This helper selects the vocabulary, visible objects, location, exits and any public question. Keep the full `session.getParserContext()`, including local pronoun memory, on the host. Exclude private game state, credentials, tests and solutions. A magic verb may appear in the vocabulary. Never offer it as a hint.

For a single proposed action, call `permitsAction(text, action, context)`. It checks the verb, arguments, visible references and whether the player supplied any magic word or literal answer. Keep the spelling and leading zeros of an answer. If the model declines or fails, ask the player to rephrase without spending a turn.

### Plan several actions in the host

When the built-in parser flags a compound input with `compound: true`, no action has run. Without AI, display the rephrase message. With AI, send the entire input once. Check the complete proposal against public observations before calling `executeLine`. Never run part of the request to find out what the rest means.

An AI parser can interpret a request such as “Go back to the lair.” Take a Lantern’s web host supplies a short history of locations, exits and actions the player has seen. Its AI parser uses those observations to suggest a route. Keep the history with the player’s session and update it on Undo, restart and restore. Keep raw transcripts, private game state and puzzle answers out of model requests.

The player can also request a sequence by describing when to act. For example, “Cross as the bell rings” can mean WAIT then GO if the public scene describes a recurring bell and identifies the crossing. “Cross” alone supplies no timing instruction. Never invent a wait to help the player win. If the condition cannot be expressed safely, ask for a simpler command and leave the player in place.

For a route, check exit and object IDs against public observations and exclude magic verbs and literal answers. Never retry a move that the game already refused.

The same engine checks each action in order. It stops at the first result other than `ok`. If a gate blocks the second move, the first move still counts. One Undo reverses the completed moves together.

## Review a terminal session

Recording is an opt-in host feature. See [Record a playtest](playtesting.md#record-a-playtest) for human and AI sessions. Both shells share the recorder in `cli/playtest.ts`. The host intercepts [`/note`](playtesting.md#add-a-player-note) before parsing a game command. Only the recorder handles the comment, so it cannot replace a pending answer, increment the submission number or create an Undo point. The recorder uses the submitted text, returned results and public player view. It never reads a private save. A log failure after a move cannot undo the move or resubmit the input.

For a custom host, `createSession(game, { traceActions: true })` includes an optional `action` field on each resolved result. For lines, inspect `results` in order. An unrecognized word, unresolved object or pending question has no resolved action. The option only adds information to returned results. File handling stays in the host, and the default session omits this trace.

## Upgrade an existing game or host

Update the game definition and its host together. Keep the IDs of locations, exits and objects stable.

| In 0.5 | Use now |
| --- | --- |
| `Room`, `rooms` | `Location`, `locations` in TypeScript and `locations` in JSON. |
| Exit `name`, `to` | `label`, `destinationId`. Keep `to` on JSON movement conditions and `moveObject` effects. |
| JSON effect `room`, lighting `darkRooms` | `location`, `darkLocations`. |
| `g.room`, `g.rooms` | `g.locationId`, `g.locations`. The current record is still `g.location`. |
| `g.visible`, `g.packed` | `g.visibleObjects`, `g.carriedContents`. |
| `g.describe()` | Use `g.showLocation('reply')` to add a structured description to a reply. |
| Imports from the package root | Keep game definitions here. Move session code and host types to `classic-adventure-kit/engine` and parser and display helpers to `classic-adventure-kit/helpers`. |
| `session.submit(text)` | `runCommand(session, text)` or [parse and execute](#the-host-interface) separately. |
| `session.submitWithParser(...)`, `session.getBriefing()` | Call your interpreter from the host with `publicBriefing(session.getParserContext())`. |
| `view.objects`, `view.packed`, `inside` | `view.visibleObjects`, `view.carriedContents`, `containerId`. Walkthroughs still use `expect.objects`. |
| `view.prompt`, `view.choices` | `view.question?.prompt`, `view.question?.choices`. |
| Plain `text` and `messages` | Use `formatReply(result.parts)` and `result.parts.map(formatPart)` for [structured replies](#show-the-scene-and-the-story). The host supplies confirmation text. |

Pass compatible older snapshots straight to `restore()`. The engine [converts the saved fields](sessions.md#compact-saves). Then run the game’s [walkthroughs](testing.md) and test a saved choice, an arrival, `LOOK` and Undo in each host.

Next, [save and restore sessions](sessions.md) or explore [how the engine executes an action](architecture.md#from-one-line-to-one-action).
