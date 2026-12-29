# Write a host for an adventure

A **game** defines places, objects and the rules that connect them. An **engine** applies those rules to one playthrough. A **host** accepts input, displays the result and keeps the playthrough between inputs. The same game definition can serve multiple players. Give each player a separate session.

## The host interface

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

The caller chooses the game. The two terminal hosts load the file named on the command line and use the same controls. A future JSON rules adapter could implement this interface with its own save format. Only the loading step would have to know which engine to start. The current CLI loads TypeScript adventures.

| Call | What the host gets |
| --- | --- |
| `gameId` | A stable game identifier. Scope storage by engine, game and player. Use separate save roots for different engines with the same game ID. |
| `getPlayerView()` | A detached public view, including the title, location, exits, visible and carried items, accessible contents, turn, prompt, choices and any ending. Reading it costs no turn. |
| `start()` | Opening text and the initial room. Use `start({describeRoom:false})` when a panel already shows the room. |
| `submit(line)` | A parsed line with replies, status and total turns spent. |
| `execute(action)` | One structured action. `executeLine(actions)` groups several under one undo point. |
| `verbs()`, `getBriefing()` | Vocabulary and current parser context. Keep the briefing separate from the player display. |
| `submitWithParser(line, interpreter)` | An asynchronous line. The local parser gets first try. Await completion before reading the view or snapshot. |
| `snapshot()`, `restore(save)` | A detached, JSON-serializable save and a way to resume it. Restore validates compatibility before replacing the session and clears its local undo history. |
| `undo()`, `reset()` | Undo one game-changing input or start a fresh playthrough. |

The shell intercepts HELP, SAVE, LOAD, RESTORE, RESTART, UNDO and QUIT before calling the game. These are host controls. A graphical host can offer buttons instead. Render text as text. The ANSI terminal permits title colors and strips unsafe sequences.

## A replicated host

A server function can finish one input and discard the session. Any replica can serve the next request. A database is one way to store the following records.

| Record | Contents |
| --- | --- |
| Playthrough | Owner, session ID, engine, game ID, pinned game build, revision, current private save. |
| Undo point | Session ID, prior revision and the private save from before one game-changing input. |
| Receipt | Unique session ID and request ID pair, the input it identifies and the committed public response. |

Treat a **revision** as a count of accepted requests. The game clock measures time inside the story. A question can change the revision without spending a turn.

1. Authenticate the player and verify ownership. Accept a request ID, expected revision and one line. On a retry, return the stored response for that same input. Reject reuse of an ID with different input.
2. Read the saved session at the expected revision. Resolve the trusted game build on the server. For TypeScript, create a new session with `{undoLimit: 0}`. Restore the saved value. Only a new playthrough calls `start()`.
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

## Compact TypeScript saves

The game module supplies the starting rooms, exits and objects. Each replica can reuse the same module for all its players. Treat the definition as read-only. The engine gives each session its own mutable working copy in memory. Unchanged descriptions, names and placements never need to travel to or from the database.

For example, if a player picks up the bell, the `objects` part of the save can be as small as `{"bell":{"at":"carried"}}`. The name, description and aliases still come from the game. Put the bell back where it started and that change disappears. If the player opens a door, only the changed room fields are saved. A changed list of exits or aliases replaces the entire list. A null field clears an optional value.

The engine compares the working world with the original definition after each submitted line and keeps the resulting snapshot for the next save or undo. The save contains all author variables, the clock and the other session facts needed to resume. Each save stands alone against its game build, so loading one requires no transcript, history or previous saves. The comparison still visits the rooms and objects in memory. There are no database lookups in game handlers.

Version 2 is the compact storage format. The engine accepts version 1 full-world saves and writes version 2 on the next save. The author's `saveVersion` is separate. Pin the adventure build for a continuing game and raise `saveVersion` when changes to the defaults or rules would invalidate progress. For private TypeScript tests, `session.inspectWorld()` returns a detached full world, including hidden objects. Keep that out of host responses.

## Inside the TypeScript engine

The following files live under `src/`. The npm entry point exports the supported types and functions.

| File | Responsibility |
| --- | --- |
| `host-interface.ts` | Engine-independent public contract. |
| `types.ts` | Adventure definitions, author types and TypeScript engine save shape. |
| `index.ts` | Session creation, line execution, rollback and optional in-memory undo. |
| `parser.ts` | Commands, phrases, ambiguity, pronouns and checks on interpreted actions. |
| `engine.ts` | Standard actions and the lifecycle of one action. |
| `world.ts` | Per-session state, registrations, queries, public view and briefing. |
| `containers.ts` | Contents, capacity, reach and visibility for one level of storage. |
| `snapshot.ts` | Initial state, compact saves and validation. Restore uses declaration order so a database reordering object keys cannot change numbered choices. |

Register handlers once per new session. Read changing data through the world inside each handler. A mutable module variable or closure counter would disappear on the next replica. The TypeScript save includes mutable rooms and objects, placements, author variables, clock, random sequence, score, ending, focus and pending question. A change to the save format or an incompatible game revision should fail explicitly. Increase the game's `saveVersion` when old progress no longer makes sense.

## From one line to one action

The line runner resolves each command against the world left by the previous one. It attempts the next command only when the previous result is `ok`. A refusal, ambiguity, unknown verb, warning or ending stops the line. Earlier successful actions stand. An unexpected exception rolls back the entire input.

For a recognized action the engine resolves references and checks conditions. An ordinary refusal costs no time. If the action spends time, `turnStart` runs first. Then `before` runs and the engine rechecks permission, including the destination for ordinary movement. A successful handler can trigger `leave` and `enter`. The `after` hook follows a successful handler while the game is active. A paid turn increments the clock, then runs `turnEnd` if play continues. An ending skips remaining ordinary events and runs `end`.

The [AI Adventure Classic engine guide](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e/authoring/classic/ENGINE.md) describes the earlier JSON engine. Here the handlers are ordinary TypeScript. When a host supplies an AI interpreter, it receives the unresolved command and a fresh briefing, including allowed verbs and referable objects. Return one action or `null`. A magic verb must be explicit in the input. Do not give the interpreter a save, solution or hidden condition. Keep model credentials in the host. The default parser works offline.

See also [writing a game](authoring.md) and [testing it](testing.md).
