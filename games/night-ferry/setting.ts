// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "night-ferry",
  title: "The Night Ferry",
  opening: "Catch the night ferry before the river mist settles. Its ferryman has a modest appetite and a very formal timetable.",
  start: "landing",
  locations: [
    {
      id: "landing",
      name: "Landing",
      description: "The night ferry waits east. A ferryman stands beside the gangway under a sign: ONE SNACK PER PASSENGER.",
      exits: [
        {
          id: "east",
          destinationId: "deck",
          label: "East onto the ferry",
          aliases: ["east", "e", "gangway", "ferry"]
        }
      ]
    },
    {
      id: "deck",
      name: "Ferry deck",
      description: "The ferry rocks gently. A departure bell hangs beside a folded chart. The gangway leads west to the landing.",
      exits: [
        {
          id: "west",
          destinationId: "landing",
          label: "West to the landing",
          aliases: ["west", "w", "gangway", "landing"]
        },
        {
          id: "shortcut",
          destinationId: "landing",
          label: "Down the service steps to the landing",
          aliases: ["down", "steps", "service steps"],
          hidden: true
        }
      ]
    }
  ],
  objects: [
    {
      id: "ferryman",
      name: "Ferryman",
      at: "landing",
      aliases: ["ferryman", "captain", "boatman"],
      description: "His cap says FERRYMAN. His expression says LUNCH."
    },
    {
      id: "pear",
      name: "Pear",
      at: "landing",
      portable: true,
      aliases: ["pear", "fruit", "snack"],
      description: "A perfectly respectable pear."
    },
    {
      id: "bun",
      name: "Bun",
      at: "landing",
      portable: true,
      aliases: ["bun", "roll", "snack"],
      description: "A bun with an ambitious quantity of icing."
    },
    {
      id: "chart",
      name: "Folded chart",
      at: "deck",
      aliases: ["chart", "map"],
      description: "The chart is folded to the size of a handkerchief.\nA pencilled arrow marks service steps from the deck down to the landing."
    },
    {
      id: "bell",
      name: "Departure bell",
      at: "deck",
      aliases: ["bell"],
      description: "A brass bell marked DEPARTURE. Ring it when ready to leave."
    }
  ]
}
