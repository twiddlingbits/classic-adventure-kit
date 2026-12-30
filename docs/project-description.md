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

The built-in parser interprets commands offline. You can also use an AI model as a sophisticated natural-language parser. Either way, your rules decide what happens.

The **engine** applies your rules and keeps track of the game state, including where the player is, what they’re carrying and which doors they’ve unlocked. The **host** accepts player input and displays the results. It can also save a compact snapshot of the game state and ask the engine to restore it later.

Both engines use the same interface, so you can embed either kind of adventure in your own app or website without rewriting the game. You can run the engine in the browser or on a Node.js server.

You can also build a **serverless** host with functions and a database. For each move, a function reads the player’s snapshot from the database. The engine restores the game state and processes the command. The function then writes the new snapshot back to the database. The next move can run on a different server.

You can play your adventure in either of the two included terminal hosts and run automated walkthroughs to check that it still works as you make changes.

## How the parser and game rules work together

Use this example to explain what an optional AI parser does and what the author controls.

A player types “Lower the drawbridge, then go east.” The parser tells the game to try lowering the drawbridge. The author’s rules require the player to unlock the winch first. If it’s locked, the bridge stays up and the game skips the move east. The same rule applies whether you use the built-in parser or an AI model.

## Keep claims precise

- An author can use an AI assistant to write a game. Playing it requires no AI service.
- AI Adventure runs Thinking adventures from a plain-English module. Classic Adventure Kit runs authored rules. This kit's JSON format replaces the earlier Classic format.
- Describe Take a Lantern integration and historical ports according to what has actually shipped. The two terminal hosts are included here.
