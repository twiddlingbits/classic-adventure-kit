// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "one-heartbeat",
  title: "The Dragon's Small Lair",
  opening: "You wake up naked on a dragon’s hoard. One of you has armor. The other had better think fast.",
  start: "lair",
  locations: [
    {
      id: "lair",
      name: "The dragon’s lair",
      description: "A black dragon coils around a mountain of coins. A narrow path zigzags up the cave wall to a ledge.",
      exits: [
        {
          id: "climb",
          destinationId: "path",
          label: "Climb the rocky path",
          aliases: ["climb", "up", "rocky path", "climb path", "climb the path", "climb rocky path", "climb the rocky path"]
        }
      ]
    },
    {
      id: "path",
      name: "Rocky path",
      description: "Gravel rattles down the slope. The ledge is just above you.",
      exits: [
        {
          id: "up",
          destinationId: "ledge",
          label: "Up to the ledge",
          aliases: ["climb", "up", "ledge", "continue"]
        },
        {
          id: "down",
          destinationId: "lair",
          label: "Down to the hoard",
          aliases: ["down", "back"]
        }
      ]
    },
    {
      id: "ledge",
      name: "High ledge",
      description: "Your toes curl over the lip of the ledge. The dragon searches the floor below you. Its head swings close. A leap would bring you level with the dragon’s face.",
      exits: [
        {
          id: "jump",
          destinationId: "air",
          label: "Jump toward the dragon",
          aliases: ["jump", "leap", "jump at the dragon"]
        }
      ]
    },
    {
      id: "air",
      name: "In midair",
      description: "You hang beside an enormous yellow eye. The hoard glitters far below.",
      exits: []
    }
  ],
  objects: [
    {
      id: "sword",
      name: "Sword",
      at: "lair",
      portable: true,
      aliases: ["blade"],
      description: "A narrow point, almost a needle. The blade would snap against a scale."
    },
    {
      id: "gold",
      name: "Purse of gold",
      at: "lair",
      portable: true,
      aliases: ["coins", "treasure"],
      description: "Each coin bears the face of a very worried king."
    },
    {
      id: "dragon",
      name: "Armored dragon",
      at: "lair",
      aliases: ["scales", "beast", "eye", "eyes", "pupil", "its eye", "its eyes", "its pupil", "its pupils", "pupils"],
      description: "Bronze plates overlap from snout to tail. Even the eyelids are armored."
    },
    {
      id: "eye",
      name: "Dragon’s eye",
      at: "air",
      aliases: ["eye", "eyes", "pupil", "its eye", "its eyes", "its pupil", "its pupils", "pupils"],
      description: "Your reflection rushes up to meet you."
    }
  ]
}
