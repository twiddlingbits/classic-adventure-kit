import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { phrases:0, lift:0 },
  register(g) {
    function scene() {
      g.rooms.stage.description = setting.rooms[0].description + ' ' +
        ['The velvet pools on the boards.', 'The velvet clears your toes.', 'The curtain hangs overhead. The floor to the east is yours.'][g.state.lift]
      g.rooms.loft.description = setting.rooms[1].description +
        ['', ' The pawl rests halfway in. The moon glows.', ' The pawl is locked in.'][g.state.phrases]
    }
    g.on('start',scene)
    for (const verb of ['look','examine','take']) g.timing(verb,{free:false,timedRefusal:true})
    g.check(a => a.verb==='go' && a.noun==='east' && g.state.lift<2 && 'The velvet bars your entrance.')
    g.action('play|beat', () => {
      g.state.phrases++
      g.say(g.state.phrases===1 ? 'The pawl clicks halfway in. The moon glows. The winch waits.' : 'The pawl catches. The winch turns.')
    }, {meaning:"Play the specified rhythm.", literal:true,timedRefusal:true,check:a => {
      if (!g.here('drum')) return 'There is no drum here.'
      if (g.state.phrases===2) return 'The drum is already turning.'
      const beats = a.literal?.toLowerCase().replace(/ again$/,'')
      if (g.state.phrases===1) return beats!=='short short long' && 'The pawl holds halfway. The moon flashes at the far end of the hem diagram.'
      return beats!=='long short short' && 'The pawl slips. A needle points to a sketch of the curtain stitches.'
    }})
    g.on('turnStart', () => {
      if (g.state.phrases===2 && g.state.lift===1) {
        g.state.lift++
        g.say("The curtain climbs a paw's breadth.")
        scene()
      }
    })
    g.on('after', a => {
      if (a.verb==='play' && g.state.phrases===2) {
        g.state.lift++
        g.say("The curtain climbs a paw's breadth.")
      }
      scene()
      if (g.room==='floor') g.end('victory','A hundred tails tap the boards in time with your first step.')
    })
  }
})
