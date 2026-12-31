// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "last-proof",
  title: "A Whale in Blue",
  opening: "The little museum needs one more whale print for its school tour. Pull a proof on the old press.",
  start: "shop",
  locations: [
    {
      id: "shop",
      name: "Print Shop",
      description: "A stack of paper feeds an iron press. Its long lever hangs over a carved block.",
      exits: [
        {
          id: "west",
          destinationId: "bench",
          label: "West to the inking bench",
          aliases: ["west", "w", "bench"]
        }
      ]
    },
    {
      id: "bench",
      name: "Inking Bench",
      description: "A smear of deep blue stains the glass worktop.",
      exits: [
        {
          id: "east",
          destinationId: "shop",
          label: "East to the print shop",
          aliases: ["east", "e", "shop"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "guide",
      name: "Paper guide",
      at: "shop",
      aliases: ["guide", "rail"],
      description: "A pair of fine brass marks shows where the paper guide lines up with the stack."
    },
    {
      id: "press",
      name: "Iron press",
      at: "shop",
      aliases: ["lever", "press", "proof", "long lever"],
      description: "Each pull feeds one sheet across the face of the block. A two-digit counter tracks spoiled sheets."
    },
    {
      id: "block",
      name: "Carved block",
      at: "shop",
      aliases: ["whale", "woodblock"],
      description: "The ridges of the carving stand just high enough to catch ink from a roller."
    },
    {
      id: "roller",
      name: "Inked roller",
      at: "bench",
      portable: true,
      aliases: ["brayer", "roller"],
      description: "A thin film of blue ink coats the rubber."
    }
  ]
}
