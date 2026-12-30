# Describing Classic Adventure Kit

Use the descriptions below for README introductions, listings and announcements. Choose one that fits the space you have and adjust the wording for your readers.

The author writes the rules. The host uses a parser to turn the player’s words into actions. The game applies the rules to decide what happens.

## One sentence

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures in TypeScript or JSON.

## Short description

Classic Adventure Kit gives you two ways to write text adventures. You can define the rules in JSON or program the game using the kit’s TypeScript framework. Both formats share a game engine that handles common tasks such as processing actions, moving between rooms, tracking inventory and counting turns. The program that runs your game can use the kit’s command parser or supply its own.

## Long description

Classic Adventure Kit is a free, open-source toolkit for writing and playing classic text adventures. You design the world, write the story and decide how the game responds. The kit takes care of everyday tasks like understanding commands, moving between rooms and keeping track of what the player carries.

You can describe what happens with a set of simple rules or write your own code for more flexibility. Work on your own or ask an AI coding assistant to help you build and test the adventure.

Play as you write, right in the terminal. Save a winning walkthrough and run it again after each change to catch mistakes. When you’re ready to share, you can bring the same adventure to your own app or website without rewriting it.

## Longer description

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures. You design your adventure, and the kit helps you turn it into a playable game.

Both game formats are simple enough to write by hand. Or you can describe your design to an AI coding assistant and ask it to help you write and test the game.

Choose **JSON** when you can describe most actions with simple rules. For each action, you list what must be true, what changes and how the game responds. For example, a player can lower a drawbridge only after unlocking the winch.

Choose the **TypeScript framework** when you want the power and flexibility of a full programming language or when it’s easier to write a function than to list every case. For example, one function could add up the weight of everything the player carries and compare it with the weight limit of any bridge in the game.

Both formats share a game engine that processes actions, moves objects, tracks inventory and counts turns. Players can save and restore their game. Undo reverses the last line of commands that changed the game, even if it included several actions.

You can test either format with **automated walkthroughs**. List the moves and specify which replies or changes to the game state you want to check. After an edit, run the walkthroughs again. The kit reports the first step in each walkthrough that fails one of your checks.

The **engine** applies your rules and keeps track of the game state. For example, it remembers where the player is, what they’re carrying and which doors they’ve unlocked.

The **host** handles player input and displays the results. Keeping the host separate from the engine lets you change the user interface without changing the adventure.

The host decides how to turn typed commands into actions. You can use the kit’s built-in parser, write your own in code or use an AI model as a sophisticated natural-language parser. You can also combine the two approaches. If the built-in parser doesn’t recognize a command, the host can ask the AI to suggest one action.

You could extend the AI parser to plan several moves. Suppose a player types “Go back to the lair.” Given a short history of the player’s travels, the AI could work out the route and return a sequence of actions. The host would pass those actions to the engine, which would execute them in order and stop if the way was blocked.

The kit includes two **terminal hosts** for playing JSON and TypeScript adventures. Both use the kit’s built-in command parser and work without an internet connection or an AI service.

The **plain text host** shows commands and replies as scrolling text. You can also pipe a file of commands into it.

The **ANSI host** gives your game the look of a classic computer adventure, right in the terminal. You can open with a custom title screen drawn in colorful ANSI characters. A live panel above the scrolling story shows the room, exits and inventory. Pick up a lantern and it moves from *You see* to *Carrying*.

A website can give the same adventure a richer user interface. The Classic player on *Take a Lantern* shows the room, exits and inventory alongside the story. Players can type commands, click an exit to travel or click an object to examine it.

Both JSON and TypeScript adventures use the same **application programming interface (API)** for embedding games in your own app or website. For example, you can use the same code for either format to start a game, submit a command or get the current room and inventory. You can run the engine in a browser or as a Node.js app.

The host can store a compact snapshot of the game state in a shared database. Any server running the same edition of the adventure can restore it and handle the next move. This lets you spread the work across multiple copies of your app as more people play.

For example, [Take a Lantern](https://www.takealantern.com/) uses [Turn Zero’s](https://turnzero.ai/) **serverless functions** and a PostgreSQL database. For each move, a function loads the player’s snapshot, asks the engine to process the command and saves the updated snapshot. The function can then shut down between moves.

## Keep claims precise

- An author can use an AI assistant to write a game. Playing it requires no AI service.
- AI Adventure runs Thinking adventures from a plain-English module. Classic Adventure Kit runs authored rules. Older Classic games written for AI Adventure need to be converted to the kit’s JSON format or rewritten in TypeScript.
- Describe Take a Lantern integration and historical ports according to what has actually shipped. The two terminal hosts are included here.
