# Write your own adventure in JSON

Start with a goal you can reach in a few moves. In *The Delivery Hatch*, a parcel has arrived with your name on it. You can see it, but a latch holds the hatch shut. Your job as the author is to give the player a clue, respond to a reasonable first attempt and recognize a win.

## Set up your project

If you played *The Orchard*, use the folder that contains `orchard/`. You already have the kit. Otherwise, open a terminal in an empty folder with Node.js 24 or newer and run these commands once.

```sh
npm init -y
npm pkg set type=module
npm install classic-adventure-kit
```

Create a folder called `delivery` and a `tests` folder inside it. Keep the terminal in the parent folder, beside `delivery/`, for all the commands below.

## Write the game

Save this as `delivery/adventure.json`. Start with the complete game so you can play it before changing a rule.

```json
{
  "id": "delivery",
  "title": "The delivery hatch",
  "opening": "Collect the parcel.",
  "start": "porch",
  "rooms": [
    {"id":"porch","name":"Front porch","description":"A parcel waits behind a small hatch with a brass latch."}
  ],
  "objects": [
    {"id":"latch","name":"Brass latch","at":"porch",
     "aliases":["hatch","small hatch","delivery hatch","hatch latch"],
     "description":"The brass latch on the hatch lifts straight up."},
    {"id":"parcel","name":"Parcel","at":"porch","portable":true,
     "description":"Your name is written across the brown paper."}
  ],
  "initial": {"open":false},
  "actions": {
    "lift": {
      "aliases": ["raise","open","unlatch"],
      "meaning": "Lift a latch or open a hatch.",
      "args": "noun",
      "blockers": [
        {"if":{"not":{"noun":"latch"}},"text":"Lift what?"},
        {"if":{"state":{"open":true}},"text":"The hatch is already open."}
      ],
      "rules": [
        {"effects":[{"set":{"open":true}},
                    {"room":"porch","description":"The hatch stands open."}],"text":"The hatch swings open."}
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

## Play through the puzzle

```sh
npx cak play delivery/adventure.json
```

Try `TAKE PARCEL` first. The game should explain what’s in the way. Try `EXAMINE PARCEL`, then `EXAMINE HATCH`. The first tells you who the parcel belongs to. The second gives you a direction to try. Type `OPEN HATCH` and `TAKE PARCEL` to win. Type `QUIT` to return to the terminal.

### How the rules fit together

- **Where is everything?** The `start` field and both objects’ `at` fields point to the room ID `porch`. The parcel is portable. The latch stays put.
- **What does the player call it?** The hatch and its latch work as one fixture. The object’s aliases let players name either part. The action’s aliases let `OPEN HATCH`, `LIFT HATCH` and `RAISE LATCH` reach the same rule.
- **What changes?** The `open` flag starts at `false`. Lifting the latch changes it to `true` and updates the room description. TAKE has a blocker while the hatch is closed. Once it’s open, the kit handles the pickup.
- **When does the player win?** The `after` event checks who carries the parcel. Opening the hatch alone is only part of the solution.

## Test the refusal and the win

Save this as `delivery/tests/win.json`. The test tries a different wording from the one you just played.

```json
{
  "name": "Open the hatch and collect the parcel",
  "steps": [
    {"command":"take parcel","expect":{"status":"blocked","inventory":[]}},
    {"command":"examine hatch","expect":{"textContains":"lifts straight up"}},
    {"command":"raise latch","expect":{"status":"ok","state":{"open":true}}},
    {"command":"take parcel","expect":{"outcome":"victory","inventory":["parcel"]}}
  ]
}
```

```sh
npx cak test delivery/adventure.json
```

Expect `1/1 walkthroughs passed`. The kit finds the test in the `tests/` folder beside `adventure.json`. If it can’t find that folder, check the two file paths above.

## Make it yours

Turn the porch into a post office at midnight. Give the game a new `id` and `title` and change the opening. Keep `porch` as the room ID while you change its name and description. Run the walkthrough again. The player sees a different place and the same puzzle still works.

Now replace the parcel with a letter. Change its name, description and ID, then update the opening, room description, blocker, victory message and test to match. Remember to change the object ID in the victory condition too. What other word might someone use for the letter? Give it an alias and [test the new command](testing.md#write-a-walkthrough-step).

See the [JSON reference](json-reference.md) for the fields you can use to add your next room or rule.
