# Describing Classic Adventure Kit

Use this copy for the UAI release. Use the descriptions below for README introductions, listings and announcements. Choose one that fits the space you have and adjust the wording for your readers.

The author writes the rules. The engine uses a parser to turn the player’s words into actions. The game applies the rules to decide what happens.

## One sentence

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures in TypeScript or JSON.

## Short description

Classic Adventure Kit gives you two ways to write text adventures. You can define the rules in JSON or program the game using the kit’s TypeScript framework. Both formats share a game engine that handles common tasks such as processing actions, moving between locations, tracking inventory and counting turns. The engine interprets typed commands, so the same game works in a terminal, a browser or your own app.

## Long description

Classic Adventure Kit is a free, open-source toolkit for writing, testing and playing classic text adventures. You design the world, write the story and decide how the game responds.

Many adventures work equally well in JSON or TypeScript. Choose whichever you prefer. In **JSON**, you list conditions and outcomes. With **TypeScript**, you write functions and have the flexibility of a full programming language. You can work on your own or ask an AI coding assistant to help you build and test the game.

Both formats share a game engine that processes actions, moves the player between locations, tracks inventory and counts turns. You can play as you write, right in the terminal, and turn a winning sequence of moves into a test you can run after each change.

Classic Adventure Kit supports the [Universal Adventure Interface (UAI)](https://github.com/twiddlingbits/universal-adventure-interface). You can list your game in the [Universal Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog) and bring the same adventure to a terminal, your own app or [Take a Lantern](https://www.takealantern.com/) without rewriting it.

## Longer description

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures. You design your adventure, and the kit helps you turn it into a playable game.

### Choose how to write your adventure

You can write the game yourself or use an AI coding assistant like a modern compiler. Give it your design and have it write the rules and tests. If you want creative help, ask it to suggest puzzles or try unexpected solutions.

Choose **JSON** when you can describe most actions with simple rules. For each action, you list what must be true, what changes and how the game responds. For example, a player can lower a drawbridge only after unlocking the winch.

Choose the **TypeScript framework** when you want the power and flexibility of a full programming language or when it’s easier to write a function than to list every case. For example, one function could add up the weight of everything the player carries and compare it with the weight limit of any bridge in the game.

Both formats share a game engine that processes actions, moves objects, tracks inventory and counts turns. Players can save and restore their game. Undo reverses the last line of commands that changed the game, even if it included several actions.

### How commands become actions

In Classic, your rules decide what happens, even when AI interprets a command. If you’d like an AI Game Master to run a plain-English adventure module, try our sister project, [AI Adventure Kit](https://github.com/twiddlingbits/ai-adventure-kit).

The **game engine** applies your rules and tracks the game state. The **host** handles player input and displays the results. Keeping them separate lets you change the interface without rewriting the adventure.

Classic Adventure Kit tries its built-in parser first. If it needs help interpreting a command, it can ask an AI service supplied by the host to suggest one or more actions. Your game’s rules still decide what happens.

Suppose a player types “Go back to the lair.” On Take a Lantern, the kit’s optional AI parser uses the player’s recent moves to plan the route and turn it into a sequence of actions. The same game engine processes one action at a time, just as it would if the player typed each command separately. It stops if the way is blocked or the game asks for a decision.

### Play and test your adventure

Classic Adventure Kit uses the [Universal Adventure Interface (UAI)](https://github.com/twiddlingbits/universal-adventure-interface) terminal and browser player. The terminal has two modes, plain text and ANSI. Both work offline with the kit’s built-in parser.

**Plain text mode** shows commands and replies as scrolling text. You can also pipe a file of commands into it.

**ANSI mode** gives your game the look of a classic computer adventure, right in the terminal. You can open with a custom title screen drawn with text characters. A live panel above the scrolling story shows the location, exits and inventory. Pick up a lantern and it moves from *You see* to *Carrying*.

You can test either format with **automated walkthroughs**. List the moves and specify which replies or changes to the game state you want to check. After an edit, run the walkthroughs again. The kit reports the first step in each walkthrough that fails one of your checks.

### Embed the game in your own app or website

A website can give the same adventure a richer user interface. The Classic player on *Take a Lantern* shows the location, exits and inventory alongside the story. Players can type commands, click an exit to travel or click an object to examine it.

Both JSON and TypeScript adventures use the same **application programming interface (API)** for embedding games in your own app or website. For example, you can use the same code for either format to start a game, submit a command or get the current location and inventory. You can embed the UAI browser player in your app and run the engine in the browser or on the UAI game server.

The host can store a compact snapshot of the game state in a shared database. For example, it can save where the player is, what they’re carrying and which doors they’ve unlocked. Any server running the same edition of the adventure can restore the snapshot and handle the next move. This lets you spread the work across multiple copies of your app as more people play.

For example, [Take a Lantern](https://www.takealantern.com/) uses [Turn Zero’s](https://turnzero.ai/) **serverless functions** and a PostgreSQL database. For each move, a function loads the player’s snapshot, asks the engine to process the command and saves the updated snapshot. The function can then shut down between moves.

### Publish on Take a Lantern

Playtest your game yourself and ask an AI assistant to try it too. Open one [pull request in the Universal Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog#submit-an-adventure) with the complete game folder. Follow the [submission checklist](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/docs/contributing.md) for the listing, cover and game files. Include any walkthroughs you have. The maintainers review the game before running it on Take a Lantern.

## Try Classic Adventure Kit

1. Make sure [Node.js](https://nodejs.org/en/download) is installed. If you need it, choose the LTS version.
2. Open your terminal and run this command.

   ```sh
   npx universal-adventure-interface play --engine classic-adventure-kit
   ```

Choose a game written with Classic Adventure Kit from the Universal Adventure Catalog. Enter its number to play. UAI uses full-screen ANSI mode when your terminal supports it.

## Project links

| Resource | Link |
| --- | --- |
| Play adventures | [Take a Lantern](https://www.takealantern.com/) |
| Authoring guides | [Write a Classic adventure](https://www.takealantern.com/authoring/classic/authoring/index.html) |
| Source code | [Classic Adventure Kit on GitHub](https://github.com/twiddlingbits/classic-adventure-kit) |
| npm package | [classic-adventure-kit](https://www.npmjs.com/package/classic-adventure-kit) |
| Universal Adventure Interface (UAI) | [universal-adventure-interface](https://github.com/twiddlingbits/universal-adventure-interface) |
| Universal Adventure Catalog | [universal-adventure-catalog](https://github.com/twiddlingbits/universal-adventure-catalog) |
| Releases | [GitHub Releases](https://github.com/twiddlingbits/classic-adventure-kit/releases) |
| Sister project | [AI Adventure Kit](https://github.com/twiddlingbits/ai-adventure-kit) |
| Project background | [About Take a Lantern](https://www.takealantern.com/about.html) |
| Adventure game history | [History of Adventure](https://www.takealantern.com/history.html) |
