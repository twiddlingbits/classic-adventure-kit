# Design a fair puzzle

A fair puzzle gives the player a reason to act, a clue they can follow and a useful response to a mistake. In *The Orchard*, the white hive shows how the roof should be fastened. The red hive has torn straps. If the player tries to put the roof back by hand, the reply explains why Mrs Finch needs her tools.

Let the response reflect what the player has discovered. After `EXA RED` reveals a glint of brass, a player can reasonably guess `GET KEY`. A reply about fingertips falling short rewards the deduction and leaves the next move to the player. Once the roof moves, remove the glint and bring the real key into play.

Before writing a rule, describe what the player should learn from each attempt. Save those expectations for your tests. A test copied from the game’s current replies can repeat the same mistake.

## Give the player a reason to act

The brass bell clicks when you pull it. Do you need to pull harder, mend it or pay the fare? Each explanation suggests a different next move. What can the player see or hear that would help them choose?

A good description gives the player a goal and enough evidence to try something. A good refusal changes what they know. If a key is behind bars, let the player see it and examine it. When they reach for it, explain what stops them. Use a check on TAKE. Marking the key invisible would erase the reason to open the gate.

A cinema keypad needs a four-digit screening time. A beep alone says only that the guess failed. Four empty windows blinking beneath SHOWTIME give the player a reason to look at the poster again. Try a short code, a wrong four-digit code and the right code. Check that mistakes leave the lock shut, that players can return to the poster and that the reminder never supplies the answer.

## Walk through The Last Tram

**Solution below.** The player has missed the last tram. A token and the words “One fare. Two rings.” connect the objects to the goal.

| Attempt | Visible result | Rule to test |
| --- | --- | --- |
| Ring before paying | A dry click beside an empty slot. | No ring is counted. |
| Insert the token | The mechanism clicks free. | The token leaves inventory and payment is recorded once. |
| Ring once | The bell sounds. The tram stays across the ravine. | Boarding is still blocked. |
| Ring again | The tram approaches and opens its doors. | The platform description changes. |
| Leave and come back | The tram is waiting. | Arrival persists until the player boards. |
| Board | The doors close and the player wins. | Undo returns to the open tram. |

The rule uses a boolean for payment and a counter for rings. The room description and boarding check both read the same counter. A second flag for arrival could disagree with it. Try dropping the token, paying again, ringing a third time and boarding too early. Decide which failures should consume time.

## Respect the words you put on screen

For each intended solution, [plan the commands a player might type](commands.md#support-the-words-players-will-try). Include other ways to describe the same move even when the clue never uses those words.

When a call sheet mentions “one tug,” a player may type TUG CORD. If the only accepted phrase is OPEN CURTAIN, the player solved the puzzle and still got stuck. Add an alias or an anchored phrase that reaches the same handler. Give two similar objects useful distinguishing names. Let the parser ask which one the player means.

Use literal input for a combination such as `0015`. Leading zeroes can matter. A magic word belongs in the parser vocabulary so the player can say it. Keep the word's effect and solution out of parser hints. Test that a request for advice cannot perform the action for the player.

## Let players use what they can reach

GIVE PEAR TO FERRYMAN should normally work with a pear on the landing or in the player's hand. Check that the giver can reach the pear and that the ferryman is present. Transfer it once. Require a separate TAKE when carrying the item is a meaningful part of the puzzle. Test the named object and IT, an inaccessible object and two possible choices.

## Give mistakes consequences the player can understand

- Warn before a last chance. Use `attention` when the player needs to see a changed situation before a queued action can continue.
- Put a recoverable object somewhere the player can reach again. Check the path back after a fall, a closed gate or a lamp going out.
- If a mistake is fatal, signal the danger in advance. Test the loss, then undo it and try the winning move.
- Keep optional feats separate from the win condition. A difficult encore can reward exploration without requiring every player to discover it.

Try the puzzle with someone who has seen only the opening. Write down their first reasonable command that failed. Turn the smallest useful reproduction into a [walkthrough](testing.md).


Ready to implement a puzzle? Follow the gate in [JSON](json-rules.md) or [TypeScript](typescript.md).
