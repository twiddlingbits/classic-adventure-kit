# Classic Adventure Kit

**Draft requirements for review**

An author writes a classic text adventure in TypeScript. The same adventure runs in a terminal, on a Node.js server or entirely in a web browser. The author decides what happens and what the player reads. A host supplies the parser and the user interface.

## 1. What the kit provides

Distribute `classic-adventure-kit` as an npm package with TypeScript types, an author guide, a small example adventure and examples of all three hosts. An author can start with a single TypeScript file. A larger game can separate its world definitions, actions and events.

| Host | Where the adventure runs | What the host does |
| --- | --- | --- |
| Command line | Local Node.js process | Reads commands from standard input, prints replies and saves games locally. |
| Web server | Node.js server | Accepts requests from a web client, isolates player sessions and stores saves. |
| Web page | Player's browser | Handles input, displays replies and keeps saves on the device. |

The game library and the adventure must work without a particular user interface, filesystem, network, AI service or hosting provider. Include a simple traditional parser that each host can use or replace. An AI parser is one possible replacement.

## 2. What a host can do

| Operation | Required behavior |
| --- | --- |
| Create a session | Start an independent playthrough and return the opening text. Multiple sessions can share the same adventure definition. |
| Execute an action | Accept a structured action and return the author's output in order, the outcome, whether time passed and any request for clarification. |
| Read the player's view | Return the public information needed for the interface and parser without revealing hidden objects, answers or private variables. |
| Enumerate vocabulary | List registered verbs and synonyms. Supply the vocabulary needed to refer to objects the player can identify. |
| Get state | Return a complete, independent, serializable snapshot for saving or undo. |
| Restore state | Resume from a compatible snapshot without replaying events or spending a turn. Reject an incompatible save without changing the session. |
| Reset | Start the same adventure over, including its opening events and text. |

The host owns the transcript, save slots and undo history. Saving or opening a menu must never advance the game clock. A server host keeps the complete snapshot private and sends the browser only the player's view.

## 3. Actions and parsing

Only the verb is required. The host can supply a noun, a noun adjective, a target, a target adjective and a preposition. The preposition lets a game distinguish PUT COIN IN BOX from PUT COIN ON BOX.

| Command | Verb | Noun adjective | Noun | Preposition | Target adjective | Target |
| --- | --- | --- | --- | --- | --- | --- |
| LOOK | look | | | | | |
| LOOK HIVE | look | | hive | | | |
| LOOK WHITE HIVE | look | white | hive | | | |
| USE SWORD ON RED DRAGON | use | | sword | on | red | dragon |
| PUT GOLD COIN IN BOX | put | gold | coin | in | | box |

The parser identifies the words and their roles. The kit helps the game match them to objects by ID, name, adjective, synonym, location and visibility. The game checks whether the action is possible. If two visible hives match, the player can be asked which one they meant before any time or resources are spent.

## 4. Writing an adventure

Authors register rooms and objects as plain JSON-compatible definitions, either inline or loaded from JSON files. Each definition includes its own stable ID. The kit reports duplicate IDs, missing destinations and invalid starting locations before play.

| Feature | What an author can do |
| --- | --- |
| Locations | Define descriptions and exits. Query the current location, move the player, change an exit or description and list the objects present. |
| Objects | Define names, adjectives, aliases, descriptions, portability and initial placement. Introduce, move, remove, inspect or change an object. |
| Inventory | Start with carried objects. Take, give, drop and query items. Moving an item updates its former and new locations together. |
| Actions | Register TypeScript handlers and synonyms. Use, extend or override standard actions such as LOOK, EXAMINE, TAKE, DROP, INVENTORY and movement. Register an unknown-verb handler. |
| Events | Register handlers for game start, turn start and end, before and after an action, entering or leaving a room and game end. |
| Output and endings | Emit text in order, preserve intentional wording and formatting, and end play with a win, loss or quit. |

## 5. Two kinds of state, one save

**The framework maintains the world.** It tracks the player's location, each object's whereabouts, inventory, changes to rooms, exits and objects, the turn count, the outcome and any random sequence needed to resume play. An object has one placement at a time. The author never has to synchronize a room list with an inventory list.

**The author maintains game variables.** TypeScript handlers can read, set, increment and decrement named integer values. A flag uses 0 or 1. Examples include `oil = 27`, `doorUnlocked = 1` and `wormAttacks = 2`. An author can check whether the player carries the key directly through the inventory functions.

Both kinds of state belong to the session and travel in the same snapshot, along with game identity and save format information. Writing a puzzle must never require a custom save routine.

## 6. Time and consequences

A turn represents a player's command. A step represents one resolved action. Start the turn once, process steps in order and end the turn once. A handler can interrupt the remaining steps. A final outcome stops further play. Document the order of events and what happens when an action is blocked.

An author must be able to distinguish a free interface operation from an in-world action. For example, opening a save menu is always free. Typing INVENTORY while a worm attacks can cost a step if the game says so. A failed attempt to open a door can also cost time. Asking which door the player meant is free.

## 7. How we will judge the kit

- Run the same adventure unchanged in all three hosts. Given the same initial state and actions, its replies, outcomes and resulting state agree.
- Save with a lamp burning and an object in hand. Drop the object, consume the last oil, undo and restore. The lamp, inventory, location and author variables must all agree with the saved moment.
- Run two sessions side by side. Actions and resets in one must leave the other untouched.
- Exercise an original puzzle and a faithful port. Compare a TypeScript edition of *Ruins at Time's Edge* with the 214 historical cases, reporting parser differences separately from changes to game behavior.

## 8. Project boundaries

The kit owns reusable authoring tools, examples and documentation. Authors can distribute games independently or submit TypeScript adventures to the shared Take a Lantern catalog alongside AI Adventure modules. A submission contains executable code and needs code review before it can run on the site. Historical programs and their interpreters belong in the [Classic Adventure Collection](https://github.com/twiddlingbits/classic-adventure-collection).

## Questions for review

- Should the supplied parser support compound commands and pronouns in its first release?
- Should authors declare variables before use, or should reading an undeclared variable return zero?
- Which standard actions should an author get automatically when creating a game?
