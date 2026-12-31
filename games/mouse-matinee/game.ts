import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { phrases:0, lift:0 },
  register(g) {
    g.standard(['inventory', 'drop', 'wait'])
    g.standard(['look', 'examine', 'take'], {turns:1})
    function scene() {
      g.locations.stage.description = setting.locations[0].description + ' ' +
        ['The velvet pools on the boards.', 'The velvet clears your toes.', 'The curtain hangs overhead. The floor to the east is yours.'][g.state.lift]
      g.locations.loft.description = setting.locations[1].description +
        ['', ' The pawl rests halfway in. The moon glows.', ' The pawl is locked in.'][g.state.phrases]
    }
    g.on('start',scene)
    g.action('go|walk', a => {
      if (a.noun==='east' && g.state.lift<2) return g.fail('The velvet bars your entrance.')
      return g.go(a)
    }, {args:'noun'})
    g.action('play|beat', a => {
      if (!g.here('drum')) return g.fail('There is no drum here.')
      if (g.state.phrases===2) return g.fail('The drum is already turning.')
      const beats = a.literal?.toLowerCase().replace(/ again$/,'')
      if (g.state.phrases===1 && beats!=='short short long')
        return g.fail('The pawl holds halfway. The moon flashes at the far end of the hem diagram.')
      if (g.state.phrases===0 && beats!=='long short short')
        return g.fail('The pawl slips. A needle points to a sketch of the curtain stitches.')
      g.state.phrases++
      return g.ok(g.state.phrases===1 ? 'The pawl clicks halfway in. The moon glows. The winch waits.' : 'The pawl catches. The winch turns.')
    }, {meaning:"Play the specified rhythm.", literal:true, turns:1})
    g.on('turnEnd', () => {
      if (g.state.phrases===2 && g.state.lift<2) {
        g.state.lift++
        g.say("The curtain climbs a paw's breadth.")
      }
      scene()
    })
    g.on('after', () => {
      if (g.locationId==='floor') return g.win('A hundred tails tap the boards in time with your first step.')
    })
  }
})
