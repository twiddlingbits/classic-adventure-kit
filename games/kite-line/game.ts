import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { open:false },
  register(g) {
    g.on('start', () => g.location.description += ' A rusty bolt holds the gate shut.')
    g.action('open|slide|unbolt', () => {
      g.state.open = true
      g.location.exits![0].hidden = false
      g.location.description = setting.rooms[0].description + ' The gate stands open to the south.'
      g.say('The bolt slides back. The gate swings open to the south.')
    }, {meaning:"Open a door or slide a bolt.", check:a => a.noun !== 'gate' ? 'Open the gate?' : g.state.open && 'The gate is already open.'})
    g.on('after', () => {
      if (g.room==='garden' && g.held('kite'))
        g.end('victory','You bring the kite into the garden. A small hand reaches for the string.')
    })
  }
})
