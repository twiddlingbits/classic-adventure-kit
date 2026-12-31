// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "cat-cinema",
  title: "One Night at the Cat Cinema",
  opening: "Every cat in town has bought a ticket. Get tonight's film rolling.",
  start: "stalls",
  locations: [
    {
      id: "stalls",
      name: "Stalls",
      description: "A hundred cats sit bolt upright in red velvet seats. A silver film poster hangs beside the stairs.",
      exits: [
        {
          id: "up",
          destinationId: "booth",
          label: "Up to the projection booth",
          aliases: ["up", "stairs", "booth"]
        }
      ]
    },
    {
      id: "booth",
      name: "Projection booth",
      description: "Warm dust tickles your nose. A keypad sits beside the projector's big green start button.",
      exits: [
        {
          id: "down",
          destinationId: "stalls",
          label: "Down to the stalls",
          aliases: ["down", "stairs", "stalls"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "poster",
      name: "Poster",
      at: "stalls",
      aliases: ["film poster"],
      description: "A gold laurel curls around a single red dot.\nTHE CHASE. One screening only at 00:15."
    },
    {
      id: "keypad",
      name: "Keypad",
      at: "booth",
      aliases: ["lock", "padlock"],
      description: "Four little windows. The label reads SHOWTIME (HHMM)."
    },
    {
      id: "projector",
      name: "Projector",
      at: "booth",
      aliases: ["button", "start button", "film"],
      description: "The film is threaded. A small wire links the start button to the keypad."
    }
  ]
}
