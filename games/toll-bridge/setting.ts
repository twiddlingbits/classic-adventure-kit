// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "toll-bridge",
  title: "The Toll Bridge",
  opening: "Get to the river fair before the last pie is judged. The bridge collects tolls in kind.",
  start: "approach",
  locations: [
    {
      id: "approach",
      name: "Tollhouse",
      description: "A dog in a peaked cap guards the north turnstile. Pie smoke drifts off the far bank.",
      exits: [
        {
          id: "north",
          destinationId: "bridge",
          label: "North onto the bridge",
          aliases: ["north", "n", "bridge"],
          hidden: true
        }
      ]
    },
    {
      id: "bridge",
      name: "Bridge",
      description: "The bridge shivers above the current. A toll booth leans over the water.",
      exits: [
        {
          id: "south",
          destinationId: "approach",
          label: "South to the tollhouse",
          aliases: ["south", "s", "tollhouse"]
        },
        {
          id: "north",
          destinationId: "bank",
          label: "North to the fair",
          aliases: ["north", "n", "cross", "fair"],
          hidden: true
        }
      ]
    },
    {
      id: "bank",
      name: "River Fair",
      description: "The pie tent smells of nutmeg.",
      exits: []
    }
  ],
  objects: [
    {
      id: "dog",
      name: "Dog",
      at: "approach",
      aliases: ["dog", "hound"],
      description: "There are teeth marks on the toll receipts."
    },
    {
      id: "meat",
      name: "Dried meat",
      at: "approach",
      portable: true,
      aliases: ["meat", "scraps"],
      description: "A peppery strip of beef."
    },
    {
      id: "troll",
      name: "Troll",
      at: "bridge",
      aliases: ["troll"],
      description: "The troll wears a life jacket and a smug expression."
    },
    {
      id: "boulder",
      name: "Boulder",
      at: "bridge",
      portable: true,
      aliases: ["boulder", "rock", "stone"],
      description: "A ball of river granite, polished smooth by the current."
    },
    {
      id: "potion",
      name: "Red bottle",
      at: "bridge",
      portable: true,
      aliases: ["bottle", "potion", "label"],
      description: "A greasy label is pasted onto the bottle.\nStrength potion. One dose. Lift a ton before lunch!"
    }
  ]
}
