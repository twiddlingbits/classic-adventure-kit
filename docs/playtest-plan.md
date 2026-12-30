# Playtest logs and parser feedback

A human player in The Midnight Aviary could see the conversation while playing. Afterward the author had no transcript to review. The conversation included a misspelled verb, an unavailable key and two words run together. Different mistakes received the same unhelpful reply.

1. Add `--log [file.log]` to the shared terminal command. Create a new local file, show the path on standard error and write a readable record after each submission. Keep logging off by default. Keep raw transcripts out of Git and the package.
2. Record the opening, submitted words, replies, resolved actions when available, free and timed results, controls, choices, visible scene changes and endings. Keep storage and formatting in the terminal host. Handle write failures without executing the move again. Leave saves, private variables, briefings and unsubmitted keystrokes out of the file.
3. Improve parser feedback for missing references and simple typos in both game formats. Quote the player’s unrecognized verb. For missing objects, suggest only available names. Avoid automatic corrections, new actions, extra time or clues from hidden objects.
4. Document playtest review for human and AI players. Use the observed failure and recovery as a regression case. Check private paths, errors, an installed archive, real input through both terminal modes, paired games and original comparisons. Review the design and the implementation independently. Leave the existing play session alone.
5. Accept `/note <comment>` in the shared shell when recording. Attach each player note to the last submission or opening without invoking the game, consuming a pending clarification or changing the undo stack. Cover notes during play, after an ending and on write failure. Explain how to assess player suggestions during review.

## Verification

Independent reviewers checked the plan, implementation, transcript behavior, game parity and guides. The [source map](architecture.md#source-map) links each of the 14 engine and seven CLI files to the corresponding user or maintainer guidance. The package test checks for an entry for each system file and runs the documented examples against a fresh offline installation.

| Check | Result |
| --- | --- |
| `npm test` | 216 passing, including replay of all walkthroughs. All 43 original cases passed in each combination of command or structured input and JSON or TypeScript edition. |
| Independent trace comparison | 175 walkthrough runs, 1,679 steps with tracing on and off. The additional action records left game state, public views and replies unchanged. |
| Shell review | Both formats through both terminal implementations. Twelve in-memory checks across successful, disabled and failed recording. Notes preserved the pending choice and attached to the opening or the expected command, including after victory and undo. |
| `npm run test:coverage` | 99.50% line and 95.23% branch coverage for the selected source, games and shell code. |
| `npm run test:walkthrough-coverage` | Walkthroughs reached all measured lines and 97.50% of branches in the thirteen TypeScript ports. |
| `npm run test:messages -- --missing` | 431 of 432 messages in each format. The remaining [Mouse Matinee detail](action-results.md) is unchanged. |
| Browser and package tests | Both editions of The Orchard passed offline in Chrome. The installed CLI recorded commands, notes and replies. A separate pack check with synthetic log files found none in the archive. |

Review uncovered a risk of quoting hidden object IDs substituted by an authored phrase. The parser distinguishes the player's words from a phrase, including after a saved clarification. If a legacy save lacks that distinction, the reply omits the uncertain name. Regression tests also cover two-word input limits, control characters and exclusive log creation.

## What playtests showed

Two independent AI players tried The Midnight Aviary blind through the plain shell, one with deliberate typos. Both won with one Undo. Neither inspected the locks. The players liked the chime and the owl releases. One worried that examination might use a turn. HELP omitted the main custom verb. The players used the ordinary coded parser. There was no live interpreter evaluation or optional challenge rating.

A human ANSI session in The Hollow That Answers exposed reasonable wordings the game did not accept and a misleading travel refusal when the lamp was lit but left behind. Replaying the input reproduced the results in both formats. All four historical routes took the lamp first. The scripted comparisons verify known routes and cannot establish whether a player can discover those commands. No independent blind Hollow run was part of these checks. No puzzle or timing changes were made. Keep real logs and player notes private.
