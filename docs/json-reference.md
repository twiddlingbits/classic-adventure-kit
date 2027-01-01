---
title: JSON reference
description: Look up the adventure.cak.json fields for places, objects, vocabulary, actions and events when writing a game with Classic Adventure Kit.
---

# JSON reference

Use this guide to look up fields in `adventure.cak.json`. Start with [your first edit](json-rules.md) or [trace an action](json-actions.md) if you’d like a worked example. To build the gate and key puzzle from scratch, follow [the opening of The Orchard](json-game.md).

## Load and validate a game

Every `adventure.cak.json` needs five fields. Give the game an `id` and a `title`, put at least one location in `locations`, set `start` to a location ID and supply `initial` for changing values. Use `{}` if the game has no variables yet.

From the folder containing `adventure.cak.json`, run `npx cak check --json` to load the game and run its opening. Try it with `npx cak play --json` and type `QUIT` to return to the terminal. Once you’ve added a [walkthrough in a neighboring tests folder](json-game.md#test-the-refusal-and-the-win), run `npx cak test --json` to check how the game plays.

Keep `actions`, `events`, `details`, `lighting` and `limits` at the top level alongside the world fields.

The loader rejects unknown fields, invalid references and incompatible placements. Use nonempty strings, safe integers and distinct object and location IDs. Avoid IDs inherited from `Object.prototype`, such as `constructor`. See [stable IDs](world.md#define-stable-ids-and-state). Session creation checks the registered vocabulary, including missing rules for new verbs, conflicting aliases and unsupported fallbacks. A [walkthrough](testing.md#run-the-full-regression-suite-for-a-game) exercises both stages and then tests actual play.

## The world

Optional fields include `opening`, [public `help` text](terminal.md#play-and-save), [colored `titleArt`](terminal.md#ansi-controls-and-title-art) and a positive integer `saveVersion`. Use short, distinct IDs made of letters, digits, underscores and hyphens. Start with a letter or digit.

[Compact saves](sessions.md#compact-saves) record the game ID, format and `saveVersion` (default 1). Increase it when a change makes earlier saves incompatible. Each format has its own saves, even when both editions share an ID.

- A location needs `id`, `name` and `description`. Each exit in the optional `exits` list needs `id` and `destinationId`. For example, `{"id":"east","label":"East through the gate","destinationId":"orchard"}` displays a label and sends the player to the orchard. The label defaults to the exit ID. Add `aliases` for the parser or `hidden` to conceal the exit. Define the return route separately.
- Each item in `objects` needs `id`, `name` and `at`. Give it a location ID, `carried`, `nowhere` or `in:box`. Optional fields are `description`, `aliases`, `portable`, `hidden` and `distant`. An item is fixed unless marked portable. A successful standard TAKE names the item, for example `I got the brass key.` Distant items can be examined.
- Map container IDs to settings in `containers`. Use `open` for the name of a boolean state variable controlling a lid, `capacity` for an item limit, `accepts` for permitted item IDs, `depositOnly` for inaccessible contents and `onPut` for a custom reply. A capacity must be positive. A deposit-only box cannot have a lid. See [container restrictions](world.md#containers).
- Declare each changing variable as an integer or boolean in `initial`. For counters, `"limits":{"oil":{"min":0,"max":20}}` clamps additions and restricts initial values and assignments. The game cannot execute expressions stored in JSON.

## Actions and time

Start by [listing likely player commands](commands.md#support-the-words-players-will-try). For example, the gate in *The Orchard* accepts LIFT LATCH and RAISE LATCH because `lift` and `raise` are aliases of `actions.open`.

Standards include LOOK, INVENTORY, EXAMINE, TAKE, DROP, WAIT and GO. Containers supply PUT and, for lids, OPEN and CLOSE. LOOK, INVENTORY and EXAMINE start free. A host reading the location or inventory panel costs no time.

Each key in `actions` is a lowercase verb ID. Supply `aliases`, a short public `meaning`, or flags as needed. [Use the meaning to explain the action to an AI parser](commands.md#help-the-ai-parser-understand-your-game). Keep solutions in the rules.

| Field | Behavior |
| --- | --- |
| `inheritAliases` | Defaults to `true`. Set it to `false` to use only the verb name and the aliases you list. The standard handler still runs if you omit `rules`. |
| `blockers` | Try each `if` in order. The first match refuses the action with its `text`. |
| `rules` | Run the first matching row. A row without `if` is a fallback. Omitting the list retains the standard handler. New verbs need rules. |
| `turns` | Integer cost from 0 to 10,000. A row or blocker overrides the verb. |
| `args` | Use `"none"` for a bare verb or `"noun"` to disallow a target. Omit for longer commands. |
| `inventoryOnly` | Resolve the noun among carried objects. |
| `literal` | Accept a string answer instead of a noun. Keep leading zeros and spelling. |
| `magic` | Require the player to supply the magic verb explicitly. Its presence in the vocabulary gives the parser no right to guess it. |

In *The Orchard*, `actions.examine` sets `"inheritAliases": false` and lists `look at` and `read` among its aliases. That keeps those spellings while dropping the usual `X` shortcut. `EXA` still works through [three-letter matching](commands.md#traditional-input-limits).

To restrict a standard verb, add `blockers` and omit `rules`. Providing `rules` replaces the handler. By default it keeps the [aliases](commands.md#commands-and-aliases), but you must set argument restrictions and any free timing yourself. For example, this entry inside `actions` keeps a replacement EXAMINE free and rejects a second object.

```json
{
  "examine": {
    "args": "noun",
    "turns": 0,
    "rules": [
      { "if": { "noun": false }, "text": "Examine what?", "result": "blocked" },
      { "text": "The fog hides the details." }
    ]
  }
}
```

Replacing LOOK also removes the standard shortcut that sends `LOOK KEY` to EXAMINE. `LOOK AT` is a separate alias of EXAMINE.

Match `noun` and `target` against object IDs. In *The Orchard*, UNLOCK SHED WITH KEY can resolve to `{"verb":"open","noun":"shed","preposition":"with","target":"brass-key"}`. UNLOCK is an alias of OPEN. The [parser resolves names, adjectives and IT](commands.md#how-the-parser-turns-words-into-ids). Test `preposition` only when it changes the meaning, such as putting something IN a box or ON it.

For GIVE, allow an item within reach at the location or in inventory. Put `"inventoryOnly": true` on a verb when the story requires carrying the item. A choice between two snacks remains a question until the player picks one.

A blocker needs `if` and `text`. It can apply effects or end the game. Otherwise it returns `blocked`. No matching action row also means a refusal. Refusals normally cost zero and success, attention and endings cost one. Set a cost on the verb for all resolved attempts or override it on one row. For example, `{"if":{"state":{"wet":true}},"text":"The seam peels.","turns":1}` in `blockers` charges for a failed attempt. An unrecognized object name or a clarification costs nothing. Omitting the noun entirely can reach the handler and spend time. Handle that case explicitly when it matters.

For short commands and full sentences together, use `"parser":{"threeLetters":true,"twoWords":false}` at the top level. Both settings default to false. See [word matching and command length](commands.md#traditional-input-limits).

When only a few cases need special rules, add `"fallback":"standard"` beside `rules` on a standard action. The first matching rule wins. If no rule matches, the standard handler runs. In *The Orchard*, INSIDE and INSPECT share the three-letter spelling INS. Both call EXAMINE. On the south path, a request without an object looks inside the shed. The standard handler describes a named object as usual. Set the argument restrictions and cost as you would for any replacement.

## Conditions

An `if` needs at least one test. All fields in it must hold. Use `not` for one nested condition or `any` for a list of alternatives.

| Test | Meaning |
| --- | --- |
| `at`, `verb`, `noun`, `target`, `preposition` | Match the current location or resolved action field against a string or any value in a list. A movement noun is an exit ID. |
| `literal`, `words` | Match an exact literal, or compare with case and spacing normalized. Each accepts a string or list. |
| `noun`, `target`, `preposition`, `literal` as booleans | Require the field to be present or absent. |
| `to` | Match the destination location of this GO. On arrival it is the location just entered, even if that location has an exit with the same ID. |
| `state` | Match named variables by value. For numbers, `lt` and `gt` are strict, `min` and `max` are inclusive. |
| `carrying`, `here`, `visible` | Check [possession, presence or scope](world.md#placement-visibility-and-reach). Only `visible` requires the object to be in scope. It includes accessible carried contents and distant objects. |
| `placed` | Match exact placements, such as `{"placed":{"coin":"in:box"}}`. |
| `status` | In events, check `ok`, `blocked`, `attention` or `ended`. |
| `dark`, `darkDestination` | Test darkness here or at the destination of a GO action. |

## Effects and replies

Give a row at least one of `effects`, `text` or `result`. A matching row applies the effects in order, then its text and result. An explicit refusal keeps earlier effects. A normal success needs no result. Use `blocked`, `attention`, `victory`, `defeat` or `quit` when appropriate. Only an ordinary success lets the host run the next command on the line.

| One effect | Purpose |
| --- | --- |
| `{"set":{"open":true}}` or `{"add":{"oil":-1}}` | Assign a declared variable or adjust a counter. |
| `{"moveObject":"coin","to":"$here"}` | Place an object at the current location. Other destinations use the same notation as `at`. |
| `{"movePlayer":"courtyard"}` | Change locations, firing departure and arrival events. |
| `{"object":"coin","hidden":false}` | Change the list of `aliases`, `hidden`, `distant`, `name` or `description`. |
| `{"location":"courtyard","exit":"east","hidden":false}` | Reveal or hide an existing exit. |
| `{"location":"courtyard","description":"The gate stands open to the east."}` | Replace a location description. |
| `{"score":10}` or `{"objective":"Return home."}` | Set a score or current goal in the public view. Include essential goals in prose for the shells. |
| `{"choose":["A tap.","A knock."]}` | Emit one reply using the session's seeded generator. |

In rule replies, details and text effects, `{oil}` inserts a declared variable. `{oil:2}` pads to two characters with leading zeros. Use a single digit for the width. Effects can change the value before the reply is formatted. Opening text, base descriptions, lighting text and container replies are static.

Use `details` to append conditional text to a location or object. For each ID supply a list of `if` and `text` pairs. The interpreter recomputes the description from its base and all matching details at events and after free refusals. The loader rejects a description effect for any ID that also has `details`.

## Events and lighting

The `events` object maps event names to lists of rules. Matching rows run in order until play ends. Use `start` for initialization, `leave` and `enter` for movement, `after` once after a successful action, `turnEnd` after each clock tick and `end` for final effects. Block travel in `leave` to prevent the move and skip later effects and text in that row. A refusal in `enter` leaves the player in the destination and later effects can still run. Standard GO describes the new location automatically. Supply arrival text for `movePlayer`. Movement hooks cannot recursively move the player. Events cannot assign `turns`. A clock warning stops a longer wait. See the [action lifecycle](architecture.md#from-one-line-to-one-action).

An optional `lighting` object lists `darkLocations`, a darkness `description` and `sources` such as `[{"object":"lamp","active":"lit"}]`. The source must be active and either carried directly or placed directly at the location. A lit lamp in a bag does not illuminate the location.

In darkness the location description changes and objects here are obscured. List exceptions in `visibleInDark`. For example, `"visibleInDark":["rail"],"touch":{"rail":"A cold iron rail."}` lets a player find and examine a rail at the location. The `touch` map alone cannot reveal it. Accessible carried objects stay in scope. Exits stay available unless you restrict movement explicitly.


## Loading JSON in a custom host

If you’re [building a host](hosting.md), parse the JSON once and pass the resulting object to `createSession(loadRules(document))`. The loader copies and normalizes the document into a `RulesGame`. Its inner `rules` property is for the runtime.
