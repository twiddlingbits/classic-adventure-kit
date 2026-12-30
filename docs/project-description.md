# Describing Classic Adventure Kit

Use the descriptions below for README introductions, listings and announcements. Choose one that fits the space you have and adjust the wording for your readers.

The author writes the rules. The parser works out what the player wants to do. The game applies the rules to decide what happens.

## One sentence

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures in TypeScript or JSON.

## Short description

Classic Adventure Kit gives you two ways to write text adventures. You can define the rules in JSON or program the game using the kit’s TypeScript framework. The framework interprets player commands, handles movement between rooms and keeps track of inventory, so you don’t have to build those features yourself.

## Longer description

Classic Adventure Kit is an open-source toolkit for writing, testing and playing classic text adventures. You design your adventure, and the kit helps you turn it into a playable game.

Both game formats are simple enough to write by hand. Or you can describe your design to an AI coding assistant and ask it to help you write and test the game.

Choose **JSON** when you can describe most actions with simple rules. For each action, you list what must be true, what changes and how the game responds. For example, a player can lower a drawbridge only after unlocking the winch.

Choose the **TypeScript framework** when you want the power and flexibility of a full programming language or when it’s easier to write a function than to list every case. For example, one function could add up the weight of everything the player carries and compare it with the weight limit of any bridge in the game.

Both formats use the same tools for movement, inventory and turn counting. Players can save and restore their game or undo a move.

You can test either format with **automated walkthroughs**. You list the moves and the results you expect. After you change the game, the kit can replay those moves and flag any unexpected changes in the replies or game state.

The built-in parser turns player commands into game actions without an internet connection or an AI service. You can also use an AI model as a sophisticated natural-language parser.

The **engine** applies your rules and keeps track of the game state. For example, it remembers where the player is, what they’re carrying and which doors they’ve unlocked.

The **host** handles player input and displays the results. Keeping the host separate from the engine lets you change the user interface without changing the adventure.

The kit includes two hosts for playing your adventure in a terminal window. The plain text host shows commands and replies as scrolling text. The ANSI host keeps the current room, exits and inventory in view while you type.

A website can offer more ways to play the same adventure. On *Take a Lantern*, players can type commands, click an exit to travel or click an object to examine it.

Both the JSON and TypeScript engines provide the same **application programming interface (API)** for embedding adventures in your own app or website. For example, you can use the same code for either format to start a game, submit a command or get the current room and inventory. You can run the engine in the browser or on a Node.js server.

The host can save a compact snapshot of the game state and ask the engine to restore it later. This makes it possible to run each move on a different server.

For example, we run the adventures on [Take a Lantern](https://www.takealantern.com/) using [Turn Zero’s](https://turnzero.ai/) **serverless functions** and a PostgreSQL database. For each move, a function loads the player’s saved game from the database, asks the engine to process the command and saves the updated game state.

## How the parser and game rules work together

Use this example to explain what an optional AI parser does and what the author controls.

A player types “Lower the drawbridge, then go east.” The parser tells the game to try lowering the drawbridge. The author’s rules require the player to unlock the winch first. If it’s locked, the bridge stays up and the game skips the move east. The same rule applies whether you use the built-in parser or an AI model.

## Keep claims precise

- An author can use an AI assistant to write a game. Playing it requires no AI service.
- AI Adventure runs Thinking adventures from a plain-English module. Classic Adventure Kit runs authored rules. This kit's JSON format replaces the earlier Classic format.
- Describe Take a Lantern integration and historical ports according to what has actually shipped. The two terminal hosts are included here.
