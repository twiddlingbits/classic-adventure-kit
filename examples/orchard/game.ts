import { defineGame } from 'classic-adventure-kit'

function courtyard(gateOpen: boolean, birdHere: boolean) {
  const basin = birdHere
    ? 'A sparrow splashes beside a floating scrap of red ribbon.'
    : 'Ripples spread across the basin.'
  const gate = gateOpen
    ? 'The gate to the orchard stands open to the east.'
    : 'An iron gate bars the way east into the orchard.'
  return `Water trickles into a stone fountain. ${basin} ${gate}`
}

export default defineGame({
  id: 'orchard',
  title: 'The Orchard',
  titleArt: "\u001b[32m   .-^^-.\n  ( o  o )\n   '-||-'\n     ||\u001b[0m",
  saveVersion: 4,
  parser: { threeLetters: true, twoWords: false },
  opening:
    'Thunder rolls over the orchard. ' +
    'Yesterday’s gale tore the roof off one of Mrs Finch’s beehives.\n\n' +
    '“My shed key was tied to my apron with a red ribbon,” she calls. ' +
    '“The wind snapped it clean off! ' +
    'Can you find the key and help me fix the roof before it rains?”',
  start: 'courtyard',
  initial: { gateOpen: false, shedOpen: false },

  locations: [
    {
      id: 'courtyard',
      name: 'The courtyard',
      description: courtyard(false, true),
      exits: [
        {
          id: 'east',
          destinationId: 'orchard',
          label: 'East through the gate',
          hidden: true,
          aliases: [
            'gate', 'iron gate', 'through gate', 'through the gate', 'through the iron gate',
            'through it', 'orchard', 'into orchard', 'to orchard'
          ]
        }
      ]
    },
    {
      id: 'orchard',
      name: 'The orchard',
      description:
        'Under a pear tree stand two hives, one white and one red. ' +
        'A wooden roof lies in the grass. A path winds south to the shed. ' +
        'The iron gate is to the west.',
      exits: [
        {
          id: 'west',
          destinationId: 'courtyard',
          label: 'West through the gate',
          aliases: [
            'gate', 'iron gate', 'through gate', 'through the gate', 'through the iron gate',
            'through it', 'courtyard'
          ]
        },
        {
          id: 'south',
          destinationId: 'path',
          label: 'South to the shed',
          aliases: [
            'path', 'south path', 'shed', 'to shed', 'to the shed', 'tool shed', 'the tool shed',
            'into shed', 'into the shed', 'into tool shed', 'into the tool shed', 'to tool shed',
            'to the tool shed'
          ]
        }
      ]
    },
    {
      id: 'path',
      name: 'The south path',
      description:
        'Mrs Finch stands beside her padlocked tool shed. ' +
        'Dark clouds gather over the hives to the north.',
      exits: [
        {
          id: 'north',
          destinationId: 'orchard',
          label: 'North to the hives',
          aliases: [
            'orchard', 'path', 'hives', 'to orchard', 'to the orchard', 'back', 'red hive',
            'roof'
          ]
        }
      ]
    }
  ],

  objects: [
    {
      id: 'gate',
      name: 'Iron gate',
      at: 'courtyard',
      aliases: ['grille', 'latch', 'gate latch', 'brass latch', 'iron gate'],
      description: 'A brass latch holds the gate shut.'
    },
    {
      id: 'fountain',
      name: 'Stone fountain',
      at: 'courtyard',
      aliases: ['basin', 'water'],
      description: 'The water is barely an inch deep.'
    },
    {
      id: 'ripples',
      name: 'Ripples',
      at: 'nowhere',
      aliases: ['red thread', 'thread', 'red', 'scrap', 'red ribbon', 'ribbon'],
      description: 'The scrap of ribbon is gone. Little waves lap against the stone rim.'
    },
    {
      id: 'scrap',
      name: 'Red ribbon scrap',
      at: 'courtyard',
      aliases: ['thread', 'red thread', 'scrap of ribbon', 'red ribbon scrap'],
      description: 'A loose thread catches on the rim of the basin.'
    },
    {
      id: 'sparrow',
      name: 'Sparrow',
      at: 'courtyard',
      aliases: ['bird'],
      description: 'The sparrow has its eye on something in the water.'
    },
    {
      id: 'white',
      name: 'White hive',
      at: 'orchard',
      aliases: ['white beehive', 'hives', 'lid', 'white lid', 'white hive lid', 'wooden lid', 'white roof'],
      description: 'Two leather straps hold its wooden lid firmly in place. A steady humming comes from inside.'
    },
    {
      id: 'red',
      name: 'Red hive',
      at: 'orchard',
      aliases: ['red beehive', 'hives'],
      description:
        'The red hive stands open to the weather. Its leather straps hang torn and useless. ' +
        'Something brass glints beneath its fallen roof.'
    },
    {
      id: 'roof',
      name: 'Fallen roof',
      at: 'orchard',
      aliases: [
        'lid', 'fallen lid', 'red lid', 'red hive lid', 'wooden lid', 'wooden roof', 'hive roof',
        'red hive roof', 'cover', 'roof down'
      ],
      description: 'A strand of red ribbon sticks out from under one edge.'
    },
    {
      id: 'glint',
      name: 'Brass glint',
      at: 'nowhere',
      aliases: ['key', 'brass key', 'shed key'],
      description: 'A sliver of brass catches the light beneath the roof.'
    },
    {
      id: 'brass-key',
      name: 'Brass key',
      at: 'nowhere',
      portable: true,
      aliases: ['shed key', 'ribbon', 'red ribbon', 'ribbon end', 'strand'],
      description: 'A bee is stamped into the brass. A torn red ribbon hangs from the ring.'
    },
    {
      id: 'strand',
      name: 'Ribbon end',
      at: 'orchard',
      aliases: ['ribbon', 'red ribbon', 'strand', 'red strand'],
      description: 'It runs under the wooden roof.'
    },
    {
      id: 'tree',
      name: 'Old tree',
      at: 'orchard',
      aliases: ['pear tree', 'lowest branch', 'bough'],
      description: 'The lowest branch is just high enough to make a fool of you.'
    },
    {
      id: 'pear',
      name: 'Windfall pear',
      at: 'orchard',
      portable: true,
      aliases: ['fruit', 'pears'],
      description: 'One small bruise. Still good for the walk home.'
    },
    {
      id: 'nails',
      name: 'Four nails',
      at: 'nowhere',
      aliases: ['nail', 'nails in', 'them in'],
      description: 'One at each corner, just deep enough to stand upright.'
    },
    {
      id: 'hammer',
      name: 'Claw hammer',
      at: 'nowhere',
      portable: true,
      aliases: ['tool', 'tools', 'mallet'],
      description: 'A well-worn handle and a few flecks of red paint.'
    },
    {
      id: 'keeper',
      name: 'Mrs Finch',
      at: 'path',
      aliases: ['beekeeper', 'bee keeper', 'woman', 'mrs finch', 'finch', 'her'],
      description: 'A broken loop of red ribbon hangs from the beekeeper’s apron.'
    },
    {
      id: 'shed',
      name: 'Tool shed',
      at: 'path',
      aliases: ['door', 'shed door', 'locked shed', 'padlock', 'lock'],
      description: 'The shed is locked. A bee is engraved on the brass padlock.'
    },
    {
      id: 'rack',
      name: 'Garden rack',
      at: 'nowhere',
      aliases: [
        'rake', 'rakes', 'spade', 'spades', 'garden rake', 'garden spade', 'tool rack',
        'hook', 'hammer hook', 'empty hammer hook'
      ],
      description: 'Rakes and spades hang in a neat row. Only the hammer’s hook is empty.'
    }
  ],

  // The engine passes the game object, g, to register. Use g to read and change
  // the world and to tell the engine how to handle commands and events.
  register(g) {
    // g.standard gives these commands their built-in behavior.
    g.standard(['look', 'inventory', 'drop', 'wait'])

    // g.action registers a handler for a verb and its aliases, separated by |.
    // INSIDE and INSPECT both shorten to INS. With no object on the south path,
    // look inside the shed. Otherwise g.examine describes the named object.
    g.action(
      'examine|look at|read|watch|look in|look inside|look into|look up into|inspect|inside|in',
      ({ noun }) => !noun && g.locationId === 'path' ? peek('shed') : g.examine(noun),
      { args: 'noun', turns: 0 }
    )

    // GO SHED follows the south exit. On the path the shed is an object.
    g.action('go|walk|enter|cross', action => g.go(action), { args: 'noun' })

    g.action(
      'take|get|pick up|catch|grab',
      ({ noun }) => {
        // g.fail blocks the action and explains why.
        if (noun === 'rack') return g.fail('Mrs Finch lent you a hammer. Best not to push your luck.')
        if (noun === 'nails') {
          return g.fail('The nails are already set in the wood.')
        }
        if (noun === 'roof') return liftRoof()
        if (noun === 'strand') {
          return g.fail('The ribbon is pinned under the roof. You’ll have to lift it first.')
        }
        if (noun === 'fountain') {
          return g.fail(
            'The fountain is carved from a single block of stone. Your back votes against it.'
          )
        }
        if (noun === 'ripples') {
          return g.fail('Too late. The sparrow flew off with the scrap.')
        }
        if (noun === 'scrap') {
          return g.fail(
            'You reach into the water. The sparrow guards its scrap of ribbon with a sharp little beak.'
          )
        }
        if (noun === 'glint') {
          return g.fail('You reach beneath the roof, but your fingers fall just short.')
        }
        if (noun === 'sparrow') {
          return g.fail(
            'The sparrow has considerably more experience at this than you do. It hops out of reach.'
          )
        }
        if (noun === 'white' || noun === 'red') {
          return g.fail('Several thousand bees would like you to reconsider.')
        }

        // g.state holds this game's variables, starting with the values in initial.
        if (noun === 'keeper' && g.state.shedOpen) return g.fail('Mrs Finch has her hands full.')
        if (noun === 'keeper') {
          return g.fail('Mrs Finch plants her boots firmly in the mud. “The key will do, thank you.”')
        }

        // g.take checks reach and portability before adding an item to the inventory.
        return g.take(noun)
      },
      { args: 'noun' }
    )

    g.action(
      'fish',
      ({ noun }) => {
        if (noun !== 'fountain') return g.fail('You can’t use that here.')

        // g.here checks whether an object is in the player's current location.
        return g.fail(
          g.here('sparrow')
            ? 'You reach into the water. The sparrow guards its scrap of ribbon with a sharp little beak.'
            : 'Too late. The sparrow flew off with the scrap.'
        )
      },
      { args: 'noun' }
    )

    // The ribbon stays pinned until the first search. Checking it prevents a second
    // search from bringing back a key the player carried away or gave to Mrs Finch.
    function liftRoof() {
      if (g.state.shedOpen) return g.fail('Mrs Finch is already holding it in place.')
      if (!g.here('strand')) return g.fail('Only flattened grass remains beneath the roof.')

      // g.place moves an object to a location, the inventory ('carried') or 'nowhere'.
      g.place('brass-key', 'orchard')

      // g.objects looks up objects by ID. Now 'ribbon' should refer to the key.
      g.objects.ripples.aliases = ['red thread', 'thread', 'red', 'scrap']
      g.objects.roof.description = 'Only flattened grass remains beneath the roof.'
      g.objects.red.description =
        'The straps hang loose. The wind would whip that roof straight off again.'
      g.place('strand', 'nowhere')
      g.place('glint', 'nowhere')

      // g.ok reports success and supplies the reply the player reads.
      return g.ok('You lift the roof. In the flattened grass lies a brass key on a frayed red ribbon.')
    }

    const insideShed = 'You peek inside. Rakes, spades, an empty hammer hook. Nothing else you need.'

    g.action(
      'search|move|turn over|look under|look beneath|check under|peek under|push aside',
      ({ noun }) => {
        if (!noun) return g.fail('What do you want to search?')
        if (noun === 'tree') {
          return g.ok(
            g.here('pear')
              ? 'A windfall pear lies in the grass among the roots.'
              : 'You part the grass among the roots. A beetle makes a run for it.',
            { turns: 0 }
          )
        }
        if (noun === 'roof') return liftRoof()
        if (noun === 'fountain') {
          return g.ok(
            g.here('sparrow')
              ? 'You trail a finger through the water.'
              : 'Nothing but ripples.'
          )
        }
        if (noun === 'shed' && g.state.shedOpen) return g.ok(insideShed, { turns: 0 })

        // g.inScope checks visibility. A key on the ground works as well as one in hand.
        if (noun === 'shed' && g.inScope('brass-key')) {
          return g.ok('The padlock is still fastened. The bee on it matches the stamp on the key.')
        }
        return g.fail(
          noun === 'shed'
            ? 'The shed is locked. “If only I could find my key,” says Mrs Finch.'
            : 'You can’t use that here.'
        )
      },
      { args: 'noun' }
    )

    function peek(noun?: string) {
      if (g.locationId !== 'path' || (noun && noun !== 'shed')) return g.fail('You can’t use that here.')
      if (!g.state.shedOpen) return g.fail('The shed is locked.')
      return g.ok(insideShed, { turns: 0 })
    }

    g.action('peek|peek in|peek inside|peek into', ({ noun }) => peek(noun), { args: 'noun', turns: 0 })

    // g.locationId is the current location's ID.
    g.action(
      'refit|fix shed|fix the shed|repair shed|repair the shed|mend shed|mend the shed|' +
        'fix tool shed|fix the tool shed',
      () =>
        g.fail(
          g.locationId === 'courtyard'
            ? 'You can’t see the shed from here.'
            : 'The shed survived the storm considerably better than the hive.'
        ),
      { args: 'none' }
    )

    const openGateDescription = 'The latch is up. The gate stands open.'

    // g.on registers an event handler. The same gate is within reach from either side.
    g.on('enter', () => {
      if (g.locationId === 'courtyard' || g.locationId === 'orchard') {
        g.place('gate', g.locationId)
        // Earlier saves described the way east even when looking west from the orchard.
        if (g.state.gateOpen) g.objects.gate.description = openGateDescription
      }
    })

    function setGate(open: boolean) {
      g.state.gateOpen = open
      // g.exit finds a declared exit even when it is hidden. Keep both directions in sync.
      g.exit('east', 'courtyard').hidden = !open
      g.exit('west', 'orchard').hidden = !open
      g.objects.gate.name = open ? 'Iron gate (open)' : 'Iron gate (closed)'
      g.objects.gate.description = open ? openGateDescription : 'A brass latch holds the gate shut.'
      // g.locations lets us update the courtyard even from the orchard.
      g.locations.courtyard.description = courtyard(open, g.objects.sparrow.at === 'courtyard')
    }

    g.action('close|shut', ({ noun }) => {
      if (!noun) return g.fail('Close what?')
      if (noun !== 'gate') return g.fail('You can’t close that.')
      if (!g.state.gateOpen) return g.fail('The gate is already closed.')
      setGate(false)
      return g.ok('The gate swings shut. The latch clicks into place.')
    }, { args: 'noun' })

    // UNLATCH and UNLOCK share the prefix UNL. The noun distinguishes them.
    g.action(
      'open|pull|push|unlatch|unlock|lift|raise',
      ({ noun, target }) => {
        if (!noun) return g.fail('Open what?')
        if (noun === 'white') {
          return g.fail('The straps hold it firmly in place. The bees seem quite content with that arrangement.')
        }
        if (noun === 'strand') {
          return g.fail('The ribbon is pinned under the roof. You’ll have to lift it first.')
        }
        if (noun === 'gate') {
          if (target) return g.fail('The latch lifts by hand.')
          if (g.state.gateOpen) return g.fail('It is already open.')
          setGate(true)
          return g.ok('The latch lifts. The gate swings open.')
        }
        if (noun === 'roof' && (!target || g.state.shedOpen)) return liftRoof()
        if (noun === 'shed') {
          if (g.state.shedOpen) return g.fail('It is already open.')
          if (target && target !== 'brass-key') return g.fail('That won’t fit the padlock.')
          return g.inScope('brass-key')
            ? g.ok('The key turns. Mrs Finch pulls the shed door open.')
            : g.fail('The shed is locked. “If only I could find my key,” says Mrs Finch.')
        }
        return g.fail('There’s no latch on that.')
      },
      { meaning: 'Open a gate or door, or move something to see underneath.' }
    )

    const conversation = [
      'talk', 'talk to', 'speak', 'speak to', 'ask', 'greet', 'hi', 'hello', 'ask about key',
      'ask about the key', 'ask finch about key', 'ask keeper about key',
      'ask beekeeper about key', 'ask mrs finch about key', 'ask mrs finch about the key',
      'tell mrs finch about key'
    ]

    g.action(
      conversation.join('|'),
      ({ noun }) => {
        if (g.locationId === 'courtyard' && !noun && !g.state.shedOpen) {
          return g.ok('“Hello!” Mrs Finch calls back from the path. “I’m by the shed, just south of the hives.”')
        }
        if (g.locationId === 'orchard' && g.state.shedOpen && (!noun || noun === 'keeper')) {
          return g.ok('“I’ll hold the roof steady. You drive in the nails.”')
        }
        if (g.locationId !== 'path' || g.state.shedOpen || (noun && noun !== 'keeper')) {
          return g.fail('There’s no reply.')
        }
        if (g.inScope('brass-key')) return g.ok('“That’s my key! Would you open the shed for me?”')
        return g.ok(
          '“I was fastening the red hive when the wind took its roof. ' +
            'It snapped the ribbon on my apron, too. That’s where I kept the key.”'
        )
      },
      { turns: 0 }
    )

    g.action(
      'show|show her|show mrs finch|show finch|show keeper|show the keeper|show beekeeper|show the beekeeper',
      ({ noun, target }) => {
        if (!noun) return g.fail('Show what?')
        if (target && target !== 'keeper') return g.fail('There’s no reply.')
        if (!g.here('keeper')) return g.fail('Mrs Finch isn’t here.')
        if (noun !== 'brass-key') return g.fail('Mrs Finch gives it a polite nod.')
        return g.ok('“That’s my key!” Mrs Finch beams. “Would you mind opening the shed for me?”')
      },
      { turns: 0 }
    )

    const give = [
      'give', 'hand', 'return', 'offer', 'bring', 'give mrs finch', 'give her', 'give finch',
      'give keeper', 'give beekeeper', 'give the beekeeper', 'hand mrs finch', 'hand her'
    ]

    g.action(give.join('|'), ({ noun, target }) => {
      if (target === 'sparrow') {
        return g.fail('The sparrow gives you a look. Apparently it prefers crumbs.')
      }
      if (g.state.shedOpen) {
        return g.fail(
          g.here('keeper')
            ? '“I’ll hold the roof steady. You drive in the nails.”'
            : 'Mrs Finch is by the red hive.'
        )
      }
      if (g.locationId !== 'path' || noun !== 'brass-key' || (target && target !== 'keeper')) {
        return g.fail('Mrs Finch is waiting for her shed key.')
      }
      return g.ok('You hand the key to Mrs Finch. She unlocks the shed.')
    })

    function repair(noun?: string, target?: string, preposition?: string) {
      if (noun === 'white' || target === 'white') {
        return g.fail('The white hive is snug and dry. Its roof needs no work.')
      }
      const parts = ['red', 'roof', 'nails']
      const together = target === 'keeper' && preposition === 'with' && g.here('keeper')
      if (
        g.locationId !== 'orchard' ||
        noun === target ||
        !parts.includes(noun ?? '') ||
        (target && !together && target !== 'hammer' && !parts.includes(target))
      ) {
        return g.fail('That won’t help with the roof.')
      }
      if (!g.state.shedOpen) {
        return g.fail(
          'The straps have snapped. Without a hammer and nails the next gust would lift the roof right off.'
        )
      }
      if (!g.inScope('hammer')) return g.fail('You need the hammer here to drive in the nails.')

      g.place('roof', 'nowhere')
      g.place('nails', 'nowhere')
      g.objects.red.description = 'Four bright nail heads gleam in the rain.'
      // g.location is the current location.
      g.location.description = 'Rain drums on both hive roofs. The bees are safe.'

      // g.say adds text to this turn's reply without ending the action.
      g.say('Mrs Finch moves her fingers out of the way.')

      // g.win ends the game in victory and gives the player the closing text.
      return g.win(
        'You drive in the nails, one at each corner. As the first drops hit the wood, ' +
          'the frantic buzzing settles to a steady hum.\n\n' +
          '“For your trouble.” Mrs Finch hands you a jar of honey.'
      )
    }

    g.action(
      'replace|fix|repair|cover|mend|nail|hammer|secure|fasten|nail down|hammer down|' +
        'hammer in|drive|drive in|hit',
      ({ noun, target, preposition }) => repair(noun, target, preposition)
    )

    g.action('use|put', ({ noun, target }) => {
      if (noun === 'hammer') return repair(target ?? 'roof', 'hammer')
      if (noun === 'roof' || noun === 'nails' || noun === 'red' || noun === 'white') {
        return repair(noun, target)
      }
      if (g.locationId !== 'path' || noun !== 'brass-key' || (target && target !== 'shed')) {
        return g.fail('You can’t use that here.')
      }
      return g.ok('The key turns. Mrs Finch pulls the shed door open.')
    })

    g.action(
      'climb|scale|climb up',
      ({ noun }) =>
        g.fail(
          noun === 'tree'
            ? 'You get halfway up before remembering that gravity has never been particularly fond of you.'
            : 'You can’t use that here.'
        ),
      { args: 'noun' }
    )

    g.action(
      'shake|rattle',
      ({ noun }) => {
        if (noun === 'white' || noun === 'red') {
          return g.fail('Several thousand bees would like you to reconsider.')
        }
        return noun === 'tree'
          ? g.ok('A few leaves flutter down. The pear tree keeps its dignity.')
          : g.fail('You can’t use that here.')
      },
      { args: 'noun' }
    )

    g.action(
      'eat|bite',
      ({ noun }) => {
        if (noun !== 'pear') return g.fail('You can’t use that here.')
        g.place('pear', 'nowhere')
        return g.ok(
          'One bite turns into three. You keep the pips for next spring. ' +
            'The rest of the pears hang well out of reach.'
        )
      },
      { args: 'noun' }
    )

    g.action(
      'listen|listen to',
      () => g.ok('Thunder rolls closer. Under it you can hear the hum of bees.'),
      { turns: 0 }
    )

    // 'after' runs when an action succeeds and play continues.
    g.on('after', ({ verb, noun }) => {
      if (
        (verb === 'examine' || verb === 'search') &&
        (noun === 'sparrow' || noun === 'fountain' || noun === 'scrap') &&
        g.here('sparrow')
      ) {
        g.place('sparrow', 'nowhere')
        g.place('scrap', 'nowhere')
        g.place('ripples', 'courtyard')
        g.objects.fountain.description = 'Nothing but ripples.'
        g.location.description = courtyard(g.state.gateOpen, false)
        g.say(
          'The sparrow snatches the red ribbon and flies toward the hives, ' +
            'a frayed end trailing from its beak.'
        )
      }

      if (verb === 'examine' && noun === 'red' && g.here('strand')) g.place('glint', 'orchard')

      // g.random(2) picks index 0 or 1. Undo restores the same sequence of choices.
      if (verb === 'wait' && g.locationId === 'orchard') {
        g.say(['A pear lands with a thump beyond the fence.', 'A branch taps the fence.'][g.random(2)])
      }

      // OPEN SHED, GIVE KEY and USE KEY all set up the same repair.
      if (
        g.locationId === 'path' &&
        ((verb === 'open' && noun === 'shed') || verb === 'give' || verb === 'use')
      ) {
        g.state.shedOpen = true
        g.place('rack', 'path')
        g.place('brass-key', 'nowhere')
        g.place('hammer', 'carried')
        g.place('nails', 'orchard')
        g.place('keeper', 'orchard')
        g.objects.shed.name = 'Tool shed (open)'
        g.objects.shed.description = 'The door stands open. Inside are rakes, spades and an empty hammer hook.'
        g.location.description = 'The tool shed stands open. The path leads north to the hives.'

        g.locations.orchard.description =
          'Mrs Finch holds the roof steady on the red hive. ' +
          'She’s started a nail in each corner. The white hive hums nearby. ' +
          'The gate is west and the shed is south.'
        g.objects.roof.name = 'Wooden roof'
        g.objects.roof.description = 'Four nails stand ready in the corners.'
        g.objects.red.description = 'Mrs Finch has the roof squarely in place.'
        g.say(
          'Mrs Finch hands you a hammer and hurries north with a handful of nails. ' +
            '“Quickly! Meet me at the red hive!”'
        )
      }

      // Older saves can have an open shed without the rack. Reveal it on a visit or inspection.
      const inspectingShed = ['examine', 'search', 'peek'].includes(verb) && (!noun || noun === 'shed')
      if (g.locationId === 'path' && g.state.shedOpen && !g.here('rack') && (verb === 'go' || inspectingShed)) {
        g.place('rack', 'path')
      }
    })
  }
})
