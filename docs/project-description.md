# Describing Classic Adventure Kit

Use the descriptions below for README introductions, listings and announcements. Choose one that fits the space you have and adjust the wording for your readers.

The author writes the rules. The parser works out what the player wants to do. The game applies the rules to decide what happens.

## One sentence

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures in TypeScript or JSON.

## Short description

Classic Adventure Kit gives you two ways to write text adventures. You can define the rules in JSON or program the game using the kit’s TypeScript framework. The framework interprets player commands, handles movement between rooms and keeps track of inventory, so you don’t have to build those features yourself.

## Longer description

Classic Adventure Kit gives programmers and AI coding assistants a set of tested tools for building turn-based text adventures. Authors define the rooms, objects, vocabulary, clues and outcomes. JSON works well for puzzles built from conditions and effects. TypeScript supports custom calculations, simulations and other game-specific logic.

The built-in parser works offline. A host can also use an AI model as a sophisticated natural-language parser for unfamiliar phrasing. It proposes one action at a time. The game decides whether each action works, what changes and what the player reads.

The plain shell supports scrolling text and piped input. The ANSI terminal keeps the room and inventory in view. The same game can run in a browser or on a Node.js server through the shared host interface.

## Describing play

A player might type “Pick up the brass key, unlock the wooden door and go through it.” The host can submit the actions in order. If the key does not fit, the game can refuse the second action and the player stays in the room. The author supplies the lock puzzle and its replies.

## Keep claims precise

- An author can use an AI assistant to write a game. Playing it requires no AI service.
- AI Adventure runs Thinking adventures from a plain-English module. Classic Adventure Kit runs authored rules. This kit's JSON format replaces the earlier Classic format.
- Describe Take a Lantern integration and historical ports according to what has actually shipped. The two terminal hosts are included here.
