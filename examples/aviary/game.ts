import { defineGame } from 'classic-adventure-kit'

export default defineGame({
  id: 'aviary',
  title: 'The Midnight Aviary',
  opening: 'Free both owls before the clock strikes twelve. You have four turns.',
  start: 'aviary',
  locations: [{
    id: 'aviary', name: 'The aviary',
    description: 'Moonlight falls on the gates. A key rack hangs within reach.'
  }],
  objects: [
    { id: 'iron-gate', name: 'Iron gate', at: 'aviary', aliases: ['grille'],
      description: 'Brass filings glitter in the lock.' },
    { id: 'wooden-gate', name: 'Wooden gate', at: 'aviary',
      description: 'The keyhole is edged in silver.' },
    { id: 'brass-key', name: 'Brass key', at: 'aviary', portable: true },
    { id: 'silver-key', name: 'Silver key', at: 'aviary', portable: true }
  ],
  initial: { 'iron-gate': false, 'wooden-gate': false },

  register(g) {
    g.standard(['look', 'examine', 'inventory', 'take', 'drop', 'wait'])

    // OPEN IRON GRILLE WITH BRASS KEY gives us 'iron-gate' and 'brass-key'.
    g.action('unlock|open', ({ noun: gate, target: key }) => {
      if (gate !== 'iron-gate' && gate !== 'wooden-gate')
        return g.fail('Name the iron gate or the wooden gate.')
      if (g.state[gate]) return g.fail('That gate is already open.')
      if (key !== 'brass-key' && key !== 'silver-key')
        return g.fail('Try OPEN followed by a gate and WITH a key.')

      const matchingKey = gate === 'iron-gate' ? 'brass-key' : 'silver-key'
      if (key !== matchingKey) return g.fail('That key does not fit.', { turns: 1 })

      g.state[gate] = true
      g.objects[gate].description = 'The gate stands open.'
      if (g.state['iron-gate'] && g.state['wooden-gate'])
        return g.win('The second owl follows the first into the moonlight.')
      return g.ok('One owl slips out on silent wings.')
    }, { meaning: 'Open a gate with a key.' })

    g.on('turnEnd', () => {
      if (g.turn === 3) return g.attention('The clock begins to chime. One turn left!')
      if (g.turn === 4) return g.lose('Midnight. The remaining locks seal for the night.')
    })
  }
})
