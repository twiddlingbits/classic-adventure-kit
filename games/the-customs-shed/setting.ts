// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "customs-shed",
  title: "The Customs Shed",
  opening: "A missing jewel was last seen in the customs shed. Bring it back to the quay.",
  start: "shed",
  rooms: [
    {
      id: "shed",
      name: "Customs shed",
      description: "A squat chest sits in the customs shed. The quay is west.",
      exits: [
        {
          id: "west",
          to: "quay",
          name: "West to the quay",
          aliases: ["west", "w", "quay"]
        }
      ]
    },
    {
      id: "quay",
      name: "Quay",
      description: "Ropes creak against the quay. The shed is east.",
      exits: [
        {
          id: "east",
          to: "shed",
          name: "East to the shed",
          aliases: ["east", "e", "shed"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "chest",
      name: "Chest",
      at: "shed",
      aliases: ["lid"],
      description: "The chest has a hinged lid."
    },
    {
      id: "ruby",
      name: "Ruby",
      at: "in:chest",
      portable: true,
      aliases: ["jewel", "gem"],
      description: "The red jewel is cut with many small facets."
    }
  ]
}
