# Write a game in JSON

Use JSON for an adventure built from rooms, objects, conditions and effects. Choose [TypeScript](authoring.md) if you need custom algorithms, loops or more involved simulations. Both formats use the same parser, clock, hosts, saves and [walkthrough runner](testing.md). Each saved game belongs to its original format and game build.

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

## The world

Use a stable `id`, a `title`, a starting room ID in `start`, a nonempty `rooms` list and an `initial` object, even when empty. Optional fields include `opening`, colored `titleArt` and a positive integer `saveVersion`. Use short, distinct IDs made of letters, digits, underscores and hyphens. Start with a letter or digit.

- A room needs `id`, `name` and `description`. Each optional exit in `exits` needs `id` and `to` (a room ID). Add `name`, `aliases` or `hidden` when useful. Define the return route separately.
- Each item in `objects` needs `id`, `name` and `at`. Give it a room ID, `carried`, `nowhere` or `in:box`. Optional fields are `description`, `aliases`, `portable`, `hidden` and `distant`. An item is fixed unless marked portable. Distant items can be examined.
- Map container IDs to settings in `containers`. Use `open` for the name of a boolean state variable controlling a lid, `capacity` for an item limit, `accepts` for permitted item IDs, `depositOnly` for inaccessible contents and `onPut` for a custom reply. Only portable items can go inside. Containers cannot nest.
- Declare each changing variable as an integer or boolean in `initial`. For counters, `"limits":{"oil":{"min":0,"max":20}}` clamps additions and restricts initial values and assignments. The game cannot execute expressions stored in JSON.

## Actions and time

Standards include LOOK, INVENTORY, EXAMINE, TAKE, DROP, WAIT and GO. Containers supply PUT and, for lids, OPEN and CLOSE. LOOK, INVENTORY and EXAMINE start free. A host reading the room or inventory panel costs no time.

Each key in `actions` is a lowercase verb ID. Supply `aliases`, a short public `meaning`, or flags as needed. An optional AI interpreter sees the meaning. Keep solutions out of it.

| Field | Behavior |
| --- | --- |
| `blockers` | Try each `if` in order. The first match refuses the action with its `text`. |
| `rules` | Run the first matching row. A row without `if` is a fallback. Omitting the list retains the standard handler. New verbs need rules. |
| `free` | Skip the clock on a successful action. |
| `timedRefusal` | A failed action check also costs a turn. Resolution errors and questions stay free. |
| `inventoryOnly` | Resolve the noun among carried objects. |
| `literal` | Accept a string answer instead of a noun. Keep leading zeros and spelling. |
| `magic` | Require the player to supply the magic verb explicitly. Its presence in the vocabulary gives the parser no right to guess it. |

Use `blockers` for ordinary refusals. By the time a replacement rule runs, the engine has decided whether the attempt spends a turn. A rule with no matching row refuses the attempt.

The optional `parser` settings `twoWords` and `threeLetters` work independently. The `phrases` list maps an exact normalized `input` string or list of strings to an `action`, optionally guarded by `if`. Use ordinary verbs and aliases first. A phrase still goes through the regular checks. It cannot invoke a magic verb.

## Conditions

All fields of one `if` must hold. Use `not` for one nested condition or `any` for a list of alternatives.

| Test | Meaning |
| --- | --- |
| `at`, `verb`, `noun`, `target`, `preposition` | Match the current room or resolved action field against a string or any value in a list. A movement noun is an exit ID. |
| `literal`, `words` | Match an exact literal, or compare with case and spacing normalized. Each accepts a string or list. |
| `noun`, `target`, `literal` as booleans | Require the field to be present or absent. |
| `to` | Match a GO destination by room ID. |
| `state` | Match named variables by value. For numbers, `lt` and `gt` are strict, `min` and `max` are inclusive. |
| `carrying`, `here`, `visible` | Check one object ID for direct possession, presence in the room or current scope. |
| `placed` | Match exact placements, such as `{"placed":{"coin":"in:box"}}`. |
| `status` | In events, check `ok`, `blocked`, `attention` or `ended`. |
| `dark`, `darkDestination` | Test darkness here or at the destination of a GO action. |

## Effects and replies

A matching row applies its `effects` in order, then its `text` and optional `result`. A normal success needs no result. Use `blocked`, `attention`, `victory`, `defeat` or `quit` when appropriate. Only an ordinary success lets the host run the next command on the line.

| One effect | Purpose |
| --- | --- |
| `{"set":{"open":true}}` or `{"add":{"oil":-1}}` | Assign a declared variable or adjust a counter. |
| `{"moveObject":"coin","to":"$here"}` | Place an object in the current room. Other destinations use the same notation as `at`. |
| `{"movePlayer":"porch"}` | Change rooms, firing departure and arrival events. |
| `{"object":"coin","hidden":false}` | Change `hidden`, `distant`, `name` or `description`. |
| `{"room":"porch","exit":"north","hidden":false}` | Reveal or hide an existing exit. |
| `{"room":"porch","description":"The hatch is open."}` | Replace a room description. |
| `{"score":10}` or `{"objective":"Return home."}` | Set score or current goal. |
| `{"choose":["A tap.","A knock."]}` | Emit one reply using the session's seeded generator. |

In rule text and text effects, `{oil}` inserts a declared variable. `{oil:2}` pads to two digits. Use `details` to append conditional text to a room or object. For each ID supply a list of `if` and `text` pairs. The interpreter recomputes the description from its base and all matching details at events. Avoid replacing the same description with an effect.

## Events and lighting

The `events` object maps lifecycle names to lists of rules. All matching rows run in order until the game ends. Use `start` for initialization, `turnStart` for a ticking hazard, `before` for a last check, `leave` and `enter` for movement, `after` for consequences, `turnEnd` after the clock advances and `end` for final effects. A movement hook cannot recursively move the player. See the [action lifecycle](architecture.md#from-one-line-to-one-action).

An optional `lighting` object lists `darkRooms`, a darkness `description` and `sources` such as `[{"object":"lamp","active":"lit"}]`. A source lights the room when its boolean switch is on and the object is carried or placed there. Use `visibleInDark` for object IDs that remain in scope and `touch` for alternate examination text. Add movement restrictions explicitly if needed.

For the earlier AI Adventure data format, use the [historical guide](https://github.com/twiddlingbits/ai-adventure/tree/7eaa52e/authoring/classic). Rebuild games with the fields above when porting. This kit has no GM narration directives, parameter dictionary or legacy JSON loader.
