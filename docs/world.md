---
title: Locations, objects and time
description: Map the places in a text adventure, connect exits and decide which objects a player can see, reach or carry and when a move costs time.
---

# Locations, objects and time

In *The Orchard*, the player can see a ribbon sticking out beneath a fallen hive roof. Lifting the roof reveals the key tied to it. Decide where the key belongs before discovery, what the player can see and what changes when the roof moves.

Give things separate IDs when they can move independently. In the courtyard, `GET FOUNTAIN` refers to the stone basin. `GET RIBBON` refers to the loose scrap. When the sparrow flies away, the scrap goes with it. Return carrying the key and `EXA RIBBON` now describes the ribbon on its ring.

Put what a player can see now in the location description. Use the action reply for what just happened. In *The Orchard*, the sparrow snatches the ribbon and flies toward the hives once. A later `LOOK` shows ripples in the basin. Try leaving and coming back to check that the description still makes sense.

## Map the route

Sketch the courtyard, orchard and south path. Draw an east exit from the courtyard and a west exit back. From the orchard, south leads to the shed. Mrs Finch waits there until the shed opens, then moves to the red hive. Walk the return route on paper before you add a locked door.

Give each exit a label that helps the player picture the route, such as “West through the gate” or “South to the shed”. The shed itself is an object on the path. Players can see inside it without moving. Give a place its own exit when the player can actually go there.

A **location** describes one place. An **exit** leads to another location. An **object** can stay in one place, like the fountain, or travel with the player, like the key. The **state** records changing facts. The key starts at `nowhere`. Once discovered, its placement tells you whether the player has taken it or left it somewhere else.

One gate connects two locations. When you enter the courtyard or orchard, the game puts the same gate object within reach on your side. Opening or closing it changes `gateOpen` and both exits together. Try `OPEN GATE`, `EAST`, `SHUT GATE` and `EXAMINE GATE`.

## Define stable IDs and state

Use distinct IDs for the adventure, locations and objects. Choose ASCII letters, digits, underscores and hyphens, beginning with a letter or digit. Each exit ID is unique within its location. For example, the exit `east` can display the label “East through the gate” and lead to the location `orchard`. Give the reverse trip its own exit. Reserve `carried` and `nowhere` for placements. Choose names and aliases for players independently of the IDs.

Declare mutable variables in `initial` as safe integers or booleans. Keep their names and types fixed. Use the kit's location, placement and inventory operations for the rest of the world. Test creating and starting a session as well as loading a file. Registration can uncover conflicts such as two verbs sharing an alias.

## What the player can use

For GIVE and UNLOCK, usually accept an item within reach whether it is at the location or in inventory. Requiring an extra TAKE can spend a turn and change what IT refers to. Require possession when it matters to the puzzle. The game must enforce any special barriers, such as a visible key behind bars.

### Placement, visibility and reach

The game can know that a key is at a location even when the player cannot see it. Choose the check that matches the puzzle.

| Question | TypeScript | JSON condition |
| --- | --- | --- |
| Where exactly is it, even if hidden? | `g.objects.key.at` | `{"placed":{"key":"in:box"}}` |
| Is it carried directly, even if hidden? | `g.held('key')` | `{"carrying":"key"}` |
| Is it here, either directly or in an accessible container? | `g.here('key')` | `{"here":"key"}` |
| Can the player name it? | `g.inScope('key')` | `{"visible":"key"}` |

A hidden object can still be here. Scope includes visible inventory and accessible contents of a carried container. An item marked `distant`, or in a distant container, is in scope if visible. The engine allows EXAMINE but refuses other object interactions before the handler runs. This also applies to the target. A cost declared on the verb can charge for that refusal.

### Containers

Use the object's ID as the key in `containers`. Store an item with `at` set to `in:box` for a container named `box`. Only portable items fit. Containers cannot nest. Contents move with their container and stay out of direct inventory.

| Option | Meaning |
| --- | --- |
| `open` | Name a boolean variable controlling the lid. Without a lid the container is normally accessible. |
| `depositOnly` | Accept deposits but keep contents inaccessible. Cannot be combined with `open`. |
| `capacity` | Positive integer item limit. Omit for unlimited capacity. |
| `accepts` | List of allowed portable item IDs. Omit to accept any eligible item. |
| `onPut` | Fixed reply after a successful standard PUT. |

A closed or hidden container hides its contents. Standard PUT requires the player to hold the item directly and use IN or INTO. Opening a lid lists accessible contents. Test a full container, a rejected item and taking an object back out.

## Decide when time passes

In a fresh game, enter `LIFT LATCH` and `EAST` on separate lines. Each spends one turn. The first `UNDO` takes you back to the courtyard. A second `UNDO` closes the gate. A clarification costs no time.

Use an **event** when the game should respond to something that just happened. In *The Orchard*, the game checks after a successful action whether the player has handed over the key or opened the shed. For a deadline, count elapsed turns instead. A free examination can be a successful action without advancing a clock.

**Try it.** Sketch the key’s location before and after TAKE, then after UNDO. Which facts belong to the key and which belong to the gate? Next, decide [what players might type](commands.md).
