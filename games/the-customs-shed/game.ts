import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { open:false },
  containers: { chest: {open:'open'} },
  register(g) {
    g.standard()
    g.on('after', a => {
      if (g.here('chest') && (a.verb==='look' || a.verb==='examine' && a.noun==='chest'))
        g.say(g.state.open ? 'The lid is open.' : 'The lid is closed.')
      if (g.room==='quay' && g.held('ruby'))
        return g.win('You return to the quay with the missing jewel. Sunlight catches its red facets.')
    })
  }
})
