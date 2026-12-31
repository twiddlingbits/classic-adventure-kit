// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "mouse-matinee",
  title: "The Mouse Matinee",
  opening: "A hundred mice have paid a crumb apiece to see you dance. Raise the curtain and take the floor.",
  start: "stage",
  locations: [
    {
      id: "stage",
      name: "Backstage",
      description: "A ladder leads up to the cue drum. A line of stitching across the curtain hem runs from a star to a moon. One long stitch, two short ones.",
      exits: [
        {
          id: "up",
          destinationId: "loft",
          label: "Up to the loft",
          aliases: ["up", "u", "loft"]
        },
        {
          id: "east",
          destinationId: "floor",
          label: "East onto the dance floor",
          aliases: ["east", "e", "floor"]
        }
      ]
    },
    {
      id: "loft",
      name: "Drum Loft",
      description: "A cue drum drives the curtain winch. Its rim reads PLAY THE HEM FROM STAR TO MOON, THEN BACK AGAIN. The ladder leads down.",
      exits: [
        {
          id: "down",
          destinationId: "stage",
          label: "Down to the stage",
          aliases: ["down", "d", "stage"]
        }
      ]
    },
    {
      id: "floor",
      name: "Dance Floor",
      description: "A coin of light on the boards fits you exactly.",
      exits: []
    }
  ],
  objects: [
    {
      id: "drum",
      name: "Cue drum",
      at: "loft",
      aliases: ["drum"],
      description: "Two pedals let you play short and long beats."
    }
  ]
}
