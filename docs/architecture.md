---
title: Engine architecture
description: Trace a command through Classic Adventure Kit, from parsing the player’s words to running an action, advancing time and reporting the result.
---

# Engine architecture

This guide follows a player’s command through the engine and maps the implementation to the public API. If you’re integrating a game, start with [the host interface](hosting.md) and [sessions and saves](sessions.md). If you’re writing a puzzle, see [the authoring guide](authoring.md).

## Design philosophy

**The framework manages the world and the programmer writes the game.** The host’s parser resolves names. The engine tracks objects and advances time. The author decides what the sparrow reveals and what happens when the gate opens.

Many puzzles work equally well in either format. Authors can choose whether they prefer to read a list of rules or write a function.

**JSON rules** make a puzzle easy to inspect. Read the conditions in order, see what changes and find the exact reply. Keep the vocabulary small. Use conditions and effects for recurring adventure mechanics. When a puzzle needs an algorithm, a simulation, a loop or many variations of one command, use TypeScript. A small format that covers common adventures is more useful than a second general-purpose programming language.

**TypeScript** lets the programmer express the rule as an ordinary function. Keep the checks, changes and reply for one verb together. Use the language for branching, arithmetic and reusable functions. Use the kit for world operations whose details every author would otherwise need to get right, such as checking which keys are within reach, moving one and undoing the move.

## Two ways to define a game

Each port keeps `game.cak.ts` and its TypeScript map in `setting.ts` next to a standalone `adventure.cak.json`. Neither edition imports the other. Both use a shared `tests/` folder. In a normal project, choose just one format.

The shared engine creates a world for each session. A TypeScript author registers one handler per verb, optionally selecting standard handlers. A JSON game starts with standard verbs, then installs ordered blockers and rules. Both formats share world operations, results, the clock and save logic. A host can use the same parser for either. The kit tags saves by format so one edition cannot load the other’s private state. Authors can use the same walkthroughs without sharing save files. See the [TypeScript reference](typescript-reference.md) and [JSON reference](json-reference.md).

### Source map

Each system file below has a corresponding guide. Use [the three package entry points](hosting.md#the-host-interface) for authoring, engine sessions and host helpers. The files themselves, internal registration tables, event dispatch, terminal drawing and save comparisons are implementation details. The package exposes types for callers who want to annotate definitions, actions and results explicitly.

| Source under `src/` | Behavior to look up |
| --- | --- |
| `index.ts` | [Game definitions](hosting.md#the-host-interface) at the package root, including `defineGame`, `loadRules` and game types. |
| `uai.ts` | Experimental UAI adapter for JSON and prebound TypeScript games. Owns line dispatch, public views and checkpoints. |
| `interpret.ts` | Optional [AI interpretation](hosting.md#use-an-optional-interpreter) for unresolved lines. Builds the public briefing and response schema, validates proposals and retains recent observations. The host provides model access. |
| `runtime.ts` | [Session creation, reset, Undo and inputs](hosting.md#start-and-refresh-a-session) from `classic-adventure-kit/engine`. |
| `helpers.ts` | [Parser and display helpers](hosting.md#the-host-interface) from `classic-adventure-kit/helpers`. |
| `reply.ts` | [Structured replies](hosting.md#show-the-scene-and-the-story) for actions and parser feedback. |
| `vocabulary.ts` | [Names, abbreviations and vocabulary validation](commands.md#how-the-parser-turns-words-into-ids). |
| `version.ts` | [Engine identity](hosting.md#the-host-interface) for `aboutEngine()`. The build derives the version from the package manifest. |
| `host-interface.ts` | [GameSession and PlayerView](hosting.md#the-host-interface), [Action, Result, LineResult and InputResult](hosting.md#supply-actions-and-read-results), [Parser context and public briefing](hosting.md#use-an-optional-interpreter). |
| `commands.ts` | [Host helpers for parsing and running a line](hosting.md#the-host-interface), `runCommand` and `runParsed`. |
| `format.ts` | [Optional plain text rendering](hosting.md#show-the-scene-and-the-story) with `formatReply` and `formatPart`. |
| `presentation.ts` | [Optional host helper for a separate scene panel and transcript](hosting.md#supply-actions-and-read-results). |
| `types.ts` | [Definition, Location, Exit, Thing and Variables](typescript-reference.md#define-the-world), [Handler and VerbOptions](typescript-reference.md#register-a-verb), [ActionResult and Hook](typescript-reference.md#return-a-result), [Snapshot](sessions.md#compact-saves). |
| `typescript/game.ts` | [Adventure, defineGame and state inference](typescript-reference.md#define-the-world). |
| `json-rules/schema.ts` | [JSON fields](json-reference.md#the-world), [conditions](json-reference.md#conditions) and [effects](json-reference.md#effects-and-replies). |
| `json-rules/load.ts` | [loadRules and validation stages](json-reference.md#load-and-validate-a-game). |
| `json-rules/interpreter.ts` | [Blockers, replacements and timing](json-reference.md#actions-and-time), [events and light](json-reference.md#events-and-lighting). |
| `action.ts` | [Structured action validation](hosting.md#supply-actions-and-read-results) and [legal handler results](typescript-reference.md#return-a-result). |
| `parser.ts` | `createParser`, `publicBriefing` and `permitsAction`. [Commands, aliases, questions and pronouns](commands.md#how-the-parser-turns-words-into-ids), [interpreted input checks](hosting.md#use-an-optional-interpreter). |
| `engine.ts` | [Action order, timing and interruptions](#from-one-line-to-one-action). |
| `standard.ts` | [Standard operations and overrides](typescript-reference.md#choose-standard-verbs), [aliases](commands.md#commands-and-aliases). |
| `world.ts` | [World operations](typescript-reference.md#read-and-change-the-world), [hooks](typescript-reference.md#return-a-result) and [views](hosting.md#start-and-refresh-a-session). |
| `containers.ts` | [Storage, visibility, capacity and reach](world.md#containers). |
| `snapshot.ts` | [Initial values](world.md#define-stable-ids-and-state), [save compatibility and restore](sessions.md#compact-saves). Restore uses definition order for numbered choices. |

| Source under `cli/` | Behavior to look up |
| --- | --- |
| `create.ts` | [Project creation, game ID and local kit installation](authoring.md#install-the-kit). |
| `main.ts` | [Edition selection and installed guide](authoring.md#choose-an-edition-to-play), [game loading and shell options](terminal.md#choose-a-shell), [opening checks and walkthroughs](testing.md#run-the-full-regression-suite-for-a-game). |
| `play.ts` | [Launch a packaged game](terminal.md#publish-a-terminal-game-on-npm) and select its private data directory. |
| `runner.ts` | [Load a game and run the chosen terminal](terminal.md#choose-a-shell) for either the CLI or an installed game. |
| `host.ts` | [Controls, slots and terminal replies](terminal.md#play-and-save). |
| `terminal.ts` | [Shared terminal interface and display selection](terminal.md#choose-a-shell). |
| `ansi.ts` | [Title, keyboard controls, panels and compact mode](terminal.md#ansi-controls-and-title-art). |
| `plain.ts` | [Pipes, prompts, diagnostics and exit status](terminal.md#pipe-commands-into-a-game). |
| `text.ts` | [Wrapping, styling and terminal control filtering](terminal.md#ansi-controls-and-title-art). |
| `playtest.ts` | [Private transcripts, notes and write failures](playtesting.md#record-a-playtest). |
| `walkthrough.ts` | [File discovery](testing.md#run-the-full-regression-suite-for-a-game), [inputs and assertions](testing.md#write-a-walkthrough-step). |

The terminal displays use a small `TerminalHost` adapter. Its `view()` supplies public information. Its `start()` and `input(line)` methods can return a transcript entry immediately or asynchronously. Returning `null` ends play. Only the Classic adapter needs to know about the parser, save files and game actions. The two packages share the display code and plain text formatter. Each package installs and runs independently.

A terminal host can supply a title credit and a picture sized to fit the available rows and columns. The shared display accepts character art or a bitmap for a terminal that supports sixel, Kitty graphics or iTerm2 images. The host selects the format. The display checks the payload and writes the control sequences itself. Typing updates only the command row. The Classic player supplies its credit and the author’s text title or ANSI title art.

Register handlers once per new session. Read changing data through the world inside each handler. A mutable module variable or closure counter would disappear on the next replica. A save includes mutable locations and objects, placements, author variables, clock, random sequence, score, ending, focus and pending question. A change to the save format or an incompatible game revision should fail explicitly. Increase the game's `saveVersion` when old progress no longer makes sense.

## From one line to one action

The host chooses how to translate input into actions. The supplied Classic parser handles grammar. An AI parser may understand a longer request and propose several actions. Both use the same verbs and IDs. Games supply vocabulary and action handlers. They cannot install parsing callbacks. A host that already knows the IDs can call `session.execute({verb:'open', noun:'shed', preposition:'with', target:'brass-key'})`. The handler receives those same fields.

For typed input, the host calls `parser.parse(line, session.getParserContext())`. The [parser](commands.md#how-the-parser-turns-words-into-ids) resolves aliases, adjectives, pronouns and answers to earlier questions. The built-in parser accepts one command per line. It can return a clarification, flag an unrecognized or compound request, or give the host an action list to pass unchanged to `session.executeLine`. [Host helpers](hosting.md#the-host-interface) implement this loop for both terminal hosts.

A host can also check a plan from an [AI parser](hosting.md#use-an-optional-interpreter) and pass the list to `executeLine`. The session attempts each action only if the previous one returned `ok`. A refusal, invalid reference, warning or ending stops the line. Completed actions stand. An exception from the game or failed state validation rolls back the entire input.

1. Validate one action against the current world. Check its verb, arguments and IDs. A missing reference costs no time. A visible object outside reach can cost time if the author charges for the attempt.
2. Run one action handler. It can call a world operation directly. GO triggers `leave`, verifies the exit again, moves and triggers `enter`. Block travel in `leave`. This stops the move and skips the rest of the JSON row. By `enter` the player is already in the new location. A refusal there leaves the player in place and later effects can still run.
3. Apply the result and emit `after` once if the action succeeded and play continues. After the engine returns, the session remembers the noun of a successful non-travel action. A refusal leaves the previous pronoun focus intact.
4. Use the result's `turns`, then the verb's cost, then the status default. A refusal defaults to zero and other action results to one. Increment the turn before each `turnEnd`. An event warning, refusal or ending interrupts further ticks. A paid action that ends play immediately counts its cost and skips ordinary timed events.
5. Standard GO captures the destination after timed changes. Supply arrival text for scripted `g.move()` and `movePlayer`. An ending runs `end` once. Return [reply parts](hosting.md#show-the-scene-and-the-story), status and actual elapsed turns to the host.

A TypeScript handler returns an `ActionResult`. A parser question occurs before execution. The host can store it with `rememberClarification` and show it beside the input. Only the player’s answer or a new command can lead to an action. Invalid handler replies and bad turn costs roll back the whole input.

Both formats can attach a short public `meaning` to a verb. Describe what it means without exposing consequences or the solution. The host must check proposed magic words and literal answers against the player’s input. `execute()` and `executeLine()` receive only actions, so they never need the original text.

See also [writing a game](authoring.md) and [testing it](testing.md).
