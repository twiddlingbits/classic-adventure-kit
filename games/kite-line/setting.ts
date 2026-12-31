// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "kite-line",
  title: "The Kite Line",
  opening: "A kite has landed on the dunes. Get it back to the garden before the wind picks up.",
  start: "dunes",
  locations: [
    {
      id: "dunes",
      name: "Dunes",
      description: "A garden gate rattles at the foot of the dunes.",
      exits: [
        {
          id: "south",
          destinationId: "garden",
          label: "South to the garden",
          aliases: ["south", "s", "garden"],
          hidden: true
        }
      ]
    },
    {
      id: "garden",
      name: "Garden",
      description: "Wild mint lines the path north to the dunes.",
      exits: [
        {
          id: "north",
          destinationId: "dunes",
          label: "North to the dunes",
          aliases: ["north", "n", "dunes"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "kite",
      name: "Kite",
      at: "dunes",
      portable: true,
      aliases: ["string"],
      description: "One ribbon has come loose."
    },
    {
      id: "gate",
      name: "Gate",
      at: "dunes",
      aliases: ["bolt"],
      description: "The bolt slides sideways."
    }
  ]
}
