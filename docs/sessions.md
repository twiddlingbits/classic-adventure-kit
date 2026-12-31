---
title: Sessions and saves
description: Save and restore a player’s progress in Classic Adventure Kit. Manage separate sessions and check whether a save still fits your game.
---

# Sessions and saves

A session holds one player’s progress. After you [connect a game to your interface](hosting.md), decide how to keep that progress between commands. A terminal can hold the session in memory and save on request. A web app may need to restore it on a different server for every move.

## Compact saves

The loaded definition supplies the starting locations, exits and objects. Each replica can reuse the same module for all its players. Treat the definition as read-only. The engine gives each session its own mutable working copy in memory. Unchanged descriptions, names and placements never need to travel to or from the database.

For example, if a player picks up the bell, the `objects` part of the save can be as small as `{"bell":{"at":"carried"}}`. The name, description and aliases still come from the game. Put the bell back where it started and that change disappears. If the player opens a door, only the changed location fields are saved. A changed list of exits or aliases replaces the entire list. A null field clears an optional value.

The engine compares the working world with the original definition after each input and keeps the resulting snapshot for the next save or undo. The save contains all author variables, the clock and the other session facts needed to resume. Each save stands alone against its game build, so loading one requires no transcript, history or previous saves. The comparison still visits the locations and objects in memory. There are no database lookups in game handlers.

The engine writes version 3 snapshots. It converts compatible version 1 and 2 field names as it reads them. Location and object IDs must still exist. JSON saves preserve the original exit order, IDs and destinations. A restored question still accepts answers, even if an old save lacks the original wording.

The adventure’s own `saveVersion` defaults to 1. The engine checks it alongside the game ID and format. Pin the adventure build for a continuing game. Increase `saveVersion` only when your changes would invalidate progress. For private tests in either format, `session.inspectWorld()` returns a detached full world, including hidden objects. Keep that out of host responses.

If you rename an object while a player is answering a question, the compact save keeps the choices in the original order. The engine uses each object’s ID to display its current name. Removing an object or hiding a choice can still invalidate a saved question.

## A replicated host

A serverless function can load a compact snapshot from a shared database, process one input and save the updated snapshot. Any server running the same edition can handle the next move. For example, Take a Lantern uses Turn Zero functions and PostgreSQL. A host can store the following records.

| Record | Contents |
| --- | --- |
| Playthrough | Owner, session ID, engine, game ID, pinned game build, revision, current private save. |
| Undo point | Session ID, prior revision and the private save from before one game-changing input. |
| Receipt | Unique session ID and request ID pair, the input it identifies and the committed public response. |

Treat a **revision** as a count of accepted requests. The game clock measures time inside the story. A question can change the revision without spending a turn.

1. Authenticate the player and verify ownership. Accept a request ID, expected revision and one line. On a retry, return the stored response for that same input. Reject reuse of an ID with different input.
2. Read the saved session at the expected revision. Resolve the trusted game build on the server. For either format, [disable local undo](hosting.md#start-and-refresh-a-session) with `{undoLimit: 0}` when the database manages it. Restore the saved value. Only a new playthrough calls `start()`.
3. Parse the line and run any resulting actions. Keep the previous save as an undo point if `result.createsUndoPoint` is true. **Always store the next save**, even for a clarification, an examination or a blocked command. A free action can change what “it” means.
4. In one transaction, check the receipt again and update the playthrough only if its revision still matches. Store the new revision, save, undo change and receipt together. A retry gets its original response. A different stale request must refresh before continuing.
5. Return the public reply, player view and revision. Keep the save, briefing and undo records private. Never accept a browser's proposed replacement for the authoritative save.

For UNDO, restore the most recent prior save and remove that history entry in the same transaction. Return a blocked reply when the history is empty. Limit history length. Clear it when loading a named save or restarting. Store a transcript separately if the player needs scrollback.

Add this function below [the host example](hosting.md#the-host-interface) so it can use the same `GameSession` and `formatReply` imports. It illustrates the engine work between the database read and conditional commit. No database connection belongs in the game.

```ts
import { runCommand } from 'classic-adventure-kit/helpers'

function applyLine<Save>(session: GameSession<Save>, before: Save, line: string) {
  session.restore(before)
  const reply = runCommand(session, line)
  return {
    current: session.snapshot(),
    undo: reply.createsUndoPoint ? before : undefined,
    response: { text: formatReply(reply.parts), status: reply.status, view: session.getPlayerView() }
  }
}
```

Concurrent replicas can compute the same input twice even though only one result commits. Before calling a paid interpreter, reserve the request ID and handle interrupted requests. A database commit alone cannot prevent duplicate external charges. Keep adventure handlers free of external side effects and use the supplied random generator.

The kit tests this protocol against a simulated store. The kit ships without a database, a web service or a platform-specific adapter.
