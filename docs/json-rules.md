# Write a game in JSON

Choose **JSON rules** when you can list what must be true for an action to work, what changes and what the player reads. You describe the rooms, objects and rules in one file, `adventure.json`. Classic Adventure Kit supplies the standard verbs and runs your rules.

For example, you can let the engine handle TAKE and add one rule that keeps a parcel out of reach until the player lifts a latch. If a rule is easier to express as a function, consider the [TypeScript framework](typescript.md). Both formats use the same engine, [terminal hosts](terminal.md) and [walkthrough runner](testing.md).

## A first puzzle

[Install the kit](authoring.md#install-a-local-build). Save the following as `adventure.json`. The player can examine the parcel, but a delivery hatch prevents taking it until the latch is lifted.

```json
{
  "id": "delivery",
  "title": "The delivery hatch",
  "opening": "Collect the parcel.",
  "start": "porch",
  "rooms": [
    {"id":"porch","name":"Front porch","description":"A small hatch has a brass latch."}
  ],
  "objects": [
    {"id":"latch","name":"Brass latch","at":"porch","description":"It lifts straight up."},
    {"id":"parcel","name":"Parcel","at":"porch","portable":true}
  ],
  "initial": {"open":false},
  "actions": {
    "lift": {
      "meaning": "Raise an object.",
      "args": "noun",
      "blockers": [
        {"if":{"not":{"noun":"latch"}},"text":"Lift what?"},
        {"if":{"state":{"open":true}},"text":"The hatch is already open."}
      ],
      "rules": [
        {"effects":[{"set":{"open":true}}],"text":"The hatch swings open."}
      ]
    },
    "take": {
      "blockers": [
        {"if":{"noun":"parcel","state":{"open":false}},"text":"The latch holds the hatch shut."}
      ]
    }
  },
  "events": {
    "after": [
      {"if":{"carrying":"parcel"},"text":"The parcel is yours.","result":"victory"}
    ]
  }
}
```

Run `npx cak play adventure.json`. Try `take parcel`, `examine latch`, `lift latch` and `take parcel`. The standard TAKE action handles moving the parcel. The game adds a refusal and a victory check.

For a second example, see [The Orchard](../examples/orchard/adventure.json). Use `npx cak test orchard --both` to run its tests against both versions.

## Load and validate a game

In a host, parse the JSON once and call `createSession(loadRules(document))`. Pass the parsed object. Keep `actions`, `events`, `phrases`, `details`, `lighting` and `limits` at the top level alongside the world fields. The loader copies and normalizes the document into a `RulesGame`. Its inner `rules` property is for the runtime.

The loader rejects unknown fields, invalid references and incompatible placements. Use nonempty strings, safe integers and distinct object and room IDs. Avoid IDs inherited from `Object.prototype`, such as `constructor`. See [stable IDs](authoring.md#define-stable-ids-and-state). Session creation checks the registered vocabulary, including missing rules for new verbs, conflicting aliases and phrases targeting magic verbs. A [walkthrough](testing.md#run-the-full-regression-suite-for-a-game) exercises both stages and then tests actual play.

## The world

Use a stable `id`, a `title`, a starting room ID in `start`, a nonempty `rooms` list and an `initial` object, even when empty. Optional fields include `opening`, [public `help` text](terminal.md#play-and-save), [colored `titleArt`](terminal.md#ansi-controls-and-title-art) and a positive integer `saveVersion`. Use short, distinct IDs made of letters, digits, underscores and hyphens. Start with a letter or digit.

[Compact saves](architecture.md#compact-saves) record the game ID, format and `saveVersion` (default 1). Increase it when a change makes earlier saves incompatible. Each format has its own saves, even when both editions share an ID.

- A room needs `id`, `name` and `description`. Each optional exit in `exits` needs `id` and `to` (a room ID). Add `name`, `aliases` or `hidden` when useful. Define the return route separately.
- Each item in `objects` needs `id`, `name` and `at`. Give it a room ID, `carried`, `nowhere` or `in:box`. Optional fields are `description`, `aliases`, `portable`, `hidden` and `distant`. An item is fixed unless marked portable. A successful standard TAKE names the item, for example `I got the brass key.` Distant items can be examined.
- Map container IDs to settings in `containers`. Use `open` for the name of a boolean state variable controlling a lid, `capacity` for an item limit, `accepts` for permitted item IDs, `depositOnly` for inaccessible contents and `onPut` for a custom reply. A capacity must be positive. A deposit-only box cannot have a lid. See [container restrictions](authoring.md#containers).
- Declare each changing variable as an integer or boolean in `initial`. For counters, `"limits":{"oil":{"min":0,"max":20}}` clamps additions and restricts initial values and assignments. The game cannot execute expressions stored in JSON.

## Actions and time

Start by [listing likely player commands](authoring.md#support-the-words-players-will-try). For example, the delivery hatch puzzle could accept both LIFT LATCH and RAISE LATCH by adding `"aliases":["raise"]` to `actions.lift`.

Standards include LOOK, INVENTORY, EXAMINE, TAKE, DROP, WAIT and GO. Containers supply PUT and, for lids, OPEN and CLOSE. LOOK, INVENTORY and EXAMINE start free. A host reading the room or inventory panel costs no time.

Each key in `actions` is a lowercase verb ID. Supply `aliases`, a short public `meaning`, or flags as needed. An optional AI interpreter sees the meaning. Keep solutions out of it.

| Field | Behavior |
| --- | --- |
| `blockers` | Try each `if` in order. The first match refuses the action with its `text`. |
| `rules` | Run the first matching row. A row without `if` is a fallback. Omitting the list retains the standard handler. New verbs need rules. |
| `turns` | Integer cost from 0 to 10,000. A row or blocker overrides the verb. |
| `args` | Use `"none"` for a bare verb or `"noun"` to disallow a target. Omit for longer commands. |
| `inventoryOnly` | Resolve the noun among carried objects. |
| `literal` | Accept a string answer instead of a noun. Keep leading zeros and spelling. |
| `magic` | Require the player to supply the magic verb explicitly. Its presence in the vocabulary gives the parser no right to guess it. |

To restrict a standard verb, add `blockers` and omit `rules`. Providing `rules` replaces the handler. It keeps the [aliases](authoring.md#commands-and-aliases), but you must set argument restrictions and any free timing yourself. For example, this entry inside `actions` keeps a replacement EXAMINE free and rejects a second object.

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

Match `noun` and `target` against object IDs. UNBOLT THE IRON GRILLE WITH THE BRASS KEY can resolve to `{"verb":"unlock","noun":"iron-gate","preposition":"with","target":"brass-key"}`. Declare `unbolt` as a verb alias and `grille` as an alias of Iron gate. The [parser resolves names, adjectives and IT](authoring.md#how-the-parser-turns-words-into-ids). Test `preposition` only when it changes the meaning, such as putting something IN a box or ON it.

For GIVE, allow an item within reach in the room or in inventory. Put `"inventoryOnly": true` on a verb when the story requires carrying the item. A choice between two snacks remains a question until the player picks one.

A blocker needs `if` and `text`. It can apply effects or end the game. Otherwise it returns `blocked`. No matching action row also means a refusal. Refusals normally cost zero and success, attention and endings cost one. Set a cost on the verb for all resolved attempts or override it on one row. For example, `{"if":{"state":{"wet":true}},"text":"The seam peels.","turns":1}` in `blockers` charges for a failed attempt. An unrecognized object name or a clarification costs nothing. Omitting the noun entirely can reach the handler and spend time. Handle that case explicitly when it matters.

The optional [parser settings](authoring.md#traditional-input-limits) `twoWords` and `threeLetters` work independently. The `phrases` list maps an exact normalized `input` string or list of strings to an `action`, optionally guarded by `if`. Use ordinary verbs and aliases first. The first matching phrase wins before ordinary verbs. The condition sees the proposed action before resolution. Use the main verb ID. For GO supply a declared exit ID. Nouns and targets undergo [word matching](authoring.md#how-matches-are-chosen). A phrase cannot invoke a magic verb.

## Conditions

An `if` needs at least one test. All fields in it must hold. Use `not` for one nested condition or `any` for a list of alternatives.

| Test | Meaning |
| --- | --- |
| `at`, `verb`, `noun`, `target`, `preposition` | Match the current room or resolved action field against a string or any value in a list. A movement noun is an exit ID. |
| `literal`, `words` | Match an exact literal, or compare with case and spacing normalized. Each accepts a string or list. |
| `noun`, `target`, `preposition`, `literal` as booleans | Require the field to be present or absent. |
| `to` | Match the destination room of this GO. On arrival it is the room just entered, even if it also has an exit with the same name. |
| `state` | Match named variables by value. For numbers, `lt` and `gt` are strict, `min` and `max` are inclusive. |
| `carrying`, `here`, `visible` | Check [possession, presence or scope](authoring.md#placement-visibility-and-reach). Only `visible` requires the object to be in scope. It includes accessible carried contents and distant objects. |
| `placed` | Match exact placements, such as `{"placed":{"coin":"in:box"}}`. |
| `status` | In events, check `ok`, `blocked`, `attention` or `ended`. |
| `dark`, `darkDestination` | Test darkness here or at the destination of a GO action. |

## Effects and replies

Give a row at least one of `effects`, `text` or `result`. A matching row applies the effects in order, then its text and result. An explicit refusal keeps earlier effects. A normal success needs no result. Use `blocked`, `attention`, `victory`, `defeat` or `quit` when appropriate. Only an ordinary success lets the host run the next command on the line.

| One effect | Purpose |
| --- | --- |
| `{"set":{"open":true}}` or `{"add":{"oil":-1}}` | Assign a declared variable or adjust a counter. |
| `{"moveObject":"coin","to":"$here"}` | Place an object in the current room. Other destinations use the same notation as `at`. |
| `{"movePlayer":"porch"}` | Change rooms, firing departure and arrival events. |
| `{"object":"coin","hidden":false}` | Change `hidden`, `distant`, `name` or `description`. |
| `{"room":"porch","exit":"north","hidden":false}` | Reveal or hide an existing exit. |
| `{"room":"porch","description":"The hatch is open."}` | Replace a room description. |
| `{"score":10}` or `{"objective":"Return home."}` | Set a score or current goal in the public view. Include essential goals in prose for the shells. |
| `{"choose":["A tap.","A knock."]}` | Emit one reply using the session's seeded generator. |

In rule replies, details and text effects, `{oil}` inserts a declared variable. `{oil:2}` pads to two characters with leading zeros. Use a single digit for the width. Effects can change the value before the reply is formatted. Opening text, base descriptions, lighting text and container replies are static.

Use `details` to append conditional text to a room or object. For each ID supply a list of `if` and `text` pairs. The interpreter recomputes the description from its base and all matching details at events and after free refusals. The loader rejects a description effect for any ID that also has `details`.

## Events and lighting

The `events` object maps event names to lists of rules. Matching rows run in order until play ends. Use `start` for initialization, `leave` and `enter` for movement, `after` once after a successful action, `turnEnd` after each clock tick and `end` for final effects. Block travel in `leave` to prevent the move and skip later effects and text in that row. A refusal in `enter` leaves the player in the destination and later effects can still run. Standard GO describes the new room automatically. Supply arrival text for `movePlayer`. Movement hooks cannot recursively move the player. Events cannot assign `turns`. A clock warning stops a longer wait. See the [action lifecycle](architecture.md#from-one-line-to-one-action).

An optional `lighting` object lists `darkRooms`, a darkness `description` and `sources` such as `[{"object":"lamp","active":"lit"}]`. The source must be active and either carried directly or placed directly in the room. A lit lamp in a bag does not illuminate the room.

In darkness the room description changes and room objects are obscured. List exceptions in `visibleInDark`. For example, `"visibleInDark":["rail"],"touch":{"rail":"A cold iron rail."}` lets a player find and examine a rail in the room. The `touch` map alone cannot reveal it. Accessible carried objects stay in scope. Exits stay available unless you restrict movement explicitly.
