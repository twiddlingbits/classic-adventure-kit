// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "salt-on-the-horn",
  title: "Salt on the Horn",
  opening: "Fog is swallowing the channel. On your first shift, warn the boats before they lose the breakwater.",
  start: "office",
  locations: [
    {
      id: "office",
      name: "Watch Office",
      description: "A tide clock ticks beside the station log and a brass instruction plate. The horn deck is north and the rigging shed is west.",
      exits: [
        {
          id: "north",
          destinationId: "deck",
          label: "North to the horn deck",
          aliases: ["north"]
        },
        {
          id: "west",
          destinationId: "rigging",
          label: "West to the rigging shed",
          aliases: ["west"]
        }
      ]
    },
    {
      id: "deck",
      name: "Horn Deck",
      description: "The horn lever stands between a hinged air chamber and an emergency cradle. Fog blankets the channel. Steps lead down to the service room, and the office is south.",
      exits: [
        {
          id: "down",
          destinationId: "service",
          label: "Down to the service room",
          aliases: ["down"]
        },
        {
          id: "south",
          destinationId: "office",
          label: "South to the watch office",
          aliases: ["south"]
        }
      ]
    },
    {
      id: "service",
      name: "Service Room",
      description: "Grease-dark benches hold the spare parts. A stair leads up.",
      exits: [
        {
          id: "up",
          destinationId: "deck",
          label: "Up to the horn deck",
          aliases: ["up"]
        }
      ]
    },
    {
      id: "rigging",
      name: "Rigging Shed",
      description: "Ropes hang to dry above a strip of red-painted iron. The office is east.",
      exits: [
        {
          id: "east",
          destinationId: "office",
          label: "East to the watch office",
          aliases: ["east"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "plate",
      name: "Instruction plate",
      at: "office",
      aliases: ["instructions", "brass plate"],
      description: "Two drives feed the horn.\nFor air drive, seat the brass reed in the air chamber and close the hatch to build pressure. For emergency drive, seat the iron weight in the cradle. Pull the horn lever to send the warning."
    },
    {
      id: "log",
      name: "Station log",
      at: "office",
      aliases: ["book", "logbook"],
      description: "The reading is fog at the breakwater. You can enter it as a witness for the next watch."
    },
    {
      id: "chamber",
      name: "Air chamber",
      at: "deck",
      aliases: ["hatch", "socket"],
      description: "A brass channel takes a reed. Only a shut hatch can hold pressure for the air drive."
    },
    {
      id: "cradle",
      name: "Emergency cradle",
      at: "deck",
      aliases: ["rack", "weight cradle"],
      description: "The striker drive has its own weight cradle and needs no air pressure."
    },
    {
      id: "lever",
      name: "Horn lever",
      at: "deck",
      aliases: ["handle", "handle on horn"],
      description: "The horn lever releases whichever drive is ready."
    },
    {
      id: "reed",
      name: "Brass reed",
      at: "service",
      portable: true,
      aliases: ["spare reed"],
      description: "Its square foot fits a narrow brass channel."
    },
    {
      id: "weight",
      name: "Iron weight",
      at: "rigging",
      portable: true,
      aliases: ["striker weight", "iron"],
      description: "The old striker weight has a red stripe and a square hook."
    }
  ]
}
