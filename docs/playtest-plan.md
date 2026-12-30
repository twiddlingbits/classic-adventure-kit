# Playtest logs and parser feedback

A human player in The Midnight Aviary could see the conversation while playing. Afterward the author had no transcript to review. The conversation included a misspelled verb, an unavailable key and two words run together. Different mistakes received the same unhelpful reply.

1. Add `--log [file]` to the shared terminal command. Create a new local file, show the path on standard error and write a readable record after each submission. Keep logging off by default. Keep raw transcripts out of Git and the package.
2. Record the opening, submitted words, replies, resolved actions when available, free and timed results, controls, choices, visible scene changes and endings. Keep storage and formatting in the terminal host. Handle write failures without executing the move again. Leave saves, private variables, briefings and unsubmitted keystrokes out of the file.
3. Improve parser feedback for missing references and simple typos in both game formats. Name the problematic words. Suggest only available names and ordinary registered verbs. Avoid automatic corrections, new actions, extra time or clues from hidden objects.
4. Document playtest review for human and AI players. Use the observed failure and recovery as a regression case. Check private paths, errors, an installed archive, real input through both terminal modes, paired games and original comparisons. Review the design and the implementation independently. Leave the existing play session alone.
