import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { open:false },
  register(g) {
    g.standard()
    g.on('start', () => { g.location.description += ' A rusty bolt holds the gate shut.' })
    g.action('open|slide|unbolt', a => {
      if (a.noun !== 'gate') return g.fail('Open the gate?')
      if (g.state.open) return g.fail('The gate is already open.')
      g.state.open = true
      g.exit('south').hidden = false
      g.location.description = setting.locations[0].description + ' The gate stands open to the south.'
      return g.ok('The bolt slides back. The gate swings open to the south.')
    }, {meaning:"Open a door or slide a bolt."})
    g.on('after', () => {
      if (g.locationId==='garden' && g.held('kite'))
        return g.win('You bring the kite into the garden. A small hand reaches for the string.')
    })
  }
})
