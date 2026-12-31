// Original map, objects and player-facing prose. See docs/ports.md for provenance.
export default {
  id: "telling-the-bees",
  title: "Telling the Bees",
  opening: "Old Tam Wray died in the night. Around here, when a beekeeper dies, someone must tell the bees or they’ll leave. Nobody told Tam’s. By morning his hive stood empty. Bring them home and break the news.",
  start: "kitchen",
  locations: [
    {
      id: "kitchen",
      name: "Tam's kitchen",
      description: "Tam's kitchen, tidy as he left it. The stove ticks as it cools, a few embers still alive behind the grate. The door to the bee yard stands open to the south.",
      exits: [
        {
          id: "south",
          destinationId: "yard",
          label: "South to the bee yard",
          aliases: ["south", "s", "yard", "bee yard", "outside"]
        }
      ]
    },
    {
      id: "yard",
      name: "Bee yard",
      description: "A walled yard behind the cottage. Two hives stand under the eaves: an old straw one, dark with age, and a painted wooden one, white as a new tooth. The kitchen door is north.",
      exits: [
        {
          id: "north",
          destinationId: "kitchen",
          label: "North to the kitchen",
          aliases: ["north", "n", "kitchen", "inside"]
        },
        {
          id: "east",
          destinationId: "orchard",
          label: "East through the orchard gate",
          aliases: ["east", "e", "gate", "orchard gate"]
        },
        {
          id: "gap",
          destinationId: "orchard",
          label: "Through the gap under the hedge",
          aliases: ["gap", "hedge", "crawl", "badger gap", "through the hedge"],
          hidden: true
        }
      ]
    },
    {
      id: "orchard",
      name: "Old orchard",
      description: "Pear trees gone wild, with grass to the knee. A gap runs under the hawthorn to the west. Beside it, a gate leads back to the bee yard.",
      exits: [
        {
          id: "west",
          destinationId: "yard",
          label: "West through the gate to the bee yard",
          aliases: ["west", "w", "gate", "yard", "bee yard"]
        },
        {
          id: "gap",
          destinationId: "yard",
          label: "Back through the gap under the hedge",
          aliases: ["gap", "hedge", "crawl", "through the hedge"]
        }
      ]
    }
  ],
  objects: [
    {
      id: "almanac",
      name: "Almanac",
      at: "kitchen",
      portable: true,
      aliases: ["almanac", "book", "page", "Tam's almanac"],
      description: "Sixty years of weather, honey weights and swarms, in pencil. The last entry is in a shakier hand:\nWhen I die, knock three times with the door key and tell the bees plain that I’m gone. Tell them at the straw hive. They were born in it and will hear news nowhere else."
    },
    {
      id: "stove",
      name: "Stove",
      at: "kitchen",
      aliases: ["embers", "grate", "fire", "hob"],
      description: "Black iron, still warm. Behind the grate a few embers glow, enough to light something from."
    },
    {
      id: "key",
      name: "Door key",
      at: "kitchen",
      portable: true,
      aliases: ["iron key", "house key", "key"],
      description: "A heavy iron key, worn bright where sixty years of thumbs have turned it."
    },
    {
      id: "smoker",
      name: "Bee smoker",
      at: "kitchen",
      portable: true,
      aliases: ["smoker", "bellows"],
      description: "A tin can with a spout and a small leather bellows. It is packed with dry burlap."
    },
    {
      id: "straw-hive",
      name: "Straw hive",
      at: "yard",
      aliases: ["hive", "old hive", "straw", "doorway", "old straw hive"],
      description: "A domed straw hive, dark and shiny with age. T.W. is cut into its wooden stand.\nFrom the hive doorway you can see a badger gap low in the east hedge. It leads to the orchard."
    },
    {
      id: "painted-hive",
      name: "Painted hive",
      at: "yard",
      aliases: ["hive", "new hive", "wooden hive", "white hive", "box"],
      description: "A wooden box hive in fresh white paint. Tam built it last spring. Pale drips have dried along the bottom board."
    },
    {
      id: "bars",
      name: "Gate bars",
      at: "yard",
      aliases: ["gate", "orchard gate", "bars", "bolt"],
      description: "Iron bars, close set, in a frame older than the wall."
    },
    {
      id: "basket",
      name: "Catching basket",
      at: "yard",
      portable: true,
      aliases: ["basket", "swarm basket"],
      description: "A deep straw basket, open at the top. A loop of cord makes a handle."
    },
    {
      id: "balm",
      name: "Lemon balm",
      at: "yard",
      portable: true,
      aliases: ["balm", "sprig", "herb", "leaves"],
      description: "Soft green leaves. Crushed, they smell of lemon and honey. Bees have always loved it."
    },
    {
      id: "swarm",
      name: "Swarm",
      at: "orchard",
      portable: true,
      aliases: ["bees", "cluster", "swarm of bees"],
      description: "Ten thousand bees holding on to each other."
    },
    {
      id: "gate",
      name: "Orchard gate",
      at: "orchard",
      aliases: ["gate", "bolt"],
      description: "An iron gate in the wall. The bolt is on this side."
    }
  ]
}
