// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "paper-moon",
  title: "Paper Moon",
  opening: "The mice of Box Six have spent all winter rehearsing Swan Lake. A moth has eaten through their moon. Give them a full moon over the lake, then open the curtain.",
  start: "wings",
  locations: [
    {
      id: "wings",
      name: "Wings",
      description: "Behind a velvet curtain, mice in feather skirts stretch beside a tin lake. A call sheet flutters on the curtain cord. The clockwork orchestra occupies a sardine tin. A stair leads east to the lantern booth.",
      exits: [
        {
          id: "east",
          destinationId: "booth",
          label: "East to the lantern booth",
          aliases: ["east", "e", "booth"]
        }
      ]
    },
    {
      id: "booth",
      name: "Lantern Booth",
      description: "A magic lantern with a brass shutter and a mask wheel points at the sky cloth. Through a slit you can see the moon mark. The stairs run west to the wings.",
      exits: [
        {
          id: "west",
          destinationId: "wings",
          label: "West to the wings",
          aliases: ["west", "w", "wings"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "sheet",
      name: "Call sheet",
      at: "wings",
      aliases: ["note", "sheet"],
      description: "Greasy thumbprints frame the last pencilled line.\nWait for clear paste before flying paper. In a pinch, a sharp circle of light will do."
    },
    {
      id: "cord",
      name: "Curtain cord",
      at: "wings",
      aliases: ["rope", "curtain"],
      description: "One tug opens the curtain. The stage manager checks the moon mark first."
    },
    {
      id: "orchestra",
      name: "Clockwork orchestra",
      at: "wings",
      aliases: ["orchestra", "key", "tin"],
      description: "The last movement is on a separate spring with a tiny winding key."
    },
    {
      id: "moon",
      name: "Paper moon",
      at: "wings",
      aliases: ["moon", "paste", "brush", "hoist", "wire", "seam"],
      description: "The wire lifts both halves together. A paste brush is chained to the board."
    },
    {
      id: "lantern",
      name: "Magic lantern",
      at: "booth",
      aliases: ["lantern", "lens", "shutter", "catch", "wheel", "mask", "mask wheel", "brass shutter", "ring", "focus ring"],
      description: "The oil flame is steady. A focus ring turns around the lens. The mask wheel has two stops, a star and a circle."
    }
  ]
}
