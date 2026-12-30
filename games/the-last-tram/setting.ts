// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "the-last-tram",
  title: "The Last Tram",
  opening: "You're a traveler in a mountain tram station trying to get home.",
  start: "waiting-room",
  rooms: [
    {
      id: "waiting-room",
      name: "Waiting room",
      description: "You're alone in the waiting room of a mountain tram station. A notice reads OUT OF HOURS — SIGNAL FROM THE PLATFORM.",
      exits: [
        {
          id: "east",
          to: "platform",
          name: "East to platform",
          aliases: ["east", "e", "platform", "outside", "head out to the platform", "head out to platform"]
        },
        {
          id: "sit",
          to: "bench-seat",
          name: "Sit on the bench",
          aliases: ["sit", "sit down", "sit on the bench", "sit on bench"]
        }
      ]
    },
    {
      id: "platform",
      name: "Platform",
      description: "The platform hangs over a steep ravine. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it.",
      exits: [
        {
          id: "west",
          to: "waiting-room",
          name: "West to waiting room",
          aliases: ["west", "w", "waiting room", "inside", "back"]
        }
      ]
    },
    {
      id: "bench-seat",
      name: "Wooden bench",
      description: "You're sitting on the wooden bench.",
      exits: [
        {
          id: "stand",
          to: "waiting-room",
          name: "Stand up",
          aliases: ["stand", "get up"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "bench",
      name: "Bench",
      at: "waiting-room",
      aliases: ["seat"],
      description: "The slats are worn smooth by people waiting for a ride home."
    },
    {
      id: "notice",
      name: "Notice",
      at: "waiting-room",
      aliases: ["sign", "noticeboard"],
      description: "OUT OF HOURS — SIGNAL FROM THE PLATFORM."
    },
    {
      id: "token",
      name: "Brass token",
      at: "waiting-room",
      portable: true,
      aliases: ["token", "coin", "fare"],
      description: "The token is small and round.\nThe brass token bears a tiny tram emblem."
    },
    {
      id: "box",
      name: "Signal box",
      at: "platform",
      aliases: ["box", "slot", "brass slot", "lettering", "writing", "inscription", "words"],
      description: "An inscription sits below the round brass slot.\nA tiny tram emblem is stamped above the slot on the signal box.\nOne fare. Two rings."
    },
    {
      id: "bell",
      name: "Bell",
      at: "platform",
      aliases: ["chime", "mechanism"],
      description: "A bell hangs beside the signal box. Its brass handle is worn smooth."
    },
    {
      id: "tram",
      name: "Last tram",
      at: "platform",
      aliases: ["tram", "car", "cable car"],
      description: "The last tram hangs from a single cable."
    }
  ]
}
