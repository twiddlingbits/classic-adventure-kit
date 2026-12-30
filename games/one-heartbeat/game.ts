import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { stirring:false, awake:false, caught:false, exposed:false, struck:false, timeLeft:0 },
  register(g) {
    g.standard(['inventory', 'wait'])
    g.standard(['look', 'examine', 'take', 'drop', 'go'], {turns:1})
    g.on('start', () => {
      g.location.description += ' You have no clothes, no memory of getting here and a gold coin stuck to your cheek. The dragon snores.'
    })
    g.phrase(/^climb (?:the )?(?:rocky )?path$/i, () => ({verb:'go',noun:'climb'}))
    g.phrase(/^(?:stab|strike|hit) (?:the )?dragon in (?:(?:the|its) )?(?:eyes?|pupils?)$/i, () => ({verb:'strike',noun:g.room==='air' ? 'eye' : 'dragon'}))
    g.on('after', a => {
      if (g.room!=='lair' && a.verb==='drop') {
        g.objects[a.noun!].distant = true
        g.say('It falls to the hoard below.')
      }
    })
    g.on('leave', () => {
      if (g.room==='ledge') g.state.timeLeft--
    })
    g.on('enter', () => {
      // The hoard stays in sight while the player climbs above it.
      for (const id of ['sword','gold','dragon']) {
        if (!g.held(id)) {
          g.place(id,g.room)
          g.objects[id].distant = g.room!=='lair' && id!=='dragon'
        }
      }
      if (g.room==='path') {
        g.state.stirring = true
        g.rooms.lair.description = setting.rooms[0].description
        g.say('The snoring stops. One lid slides back to reveal a great yellow eye.')
      } else if (g.room==='ledge') {
        g.state.timeLeft = 2
        g.say('Its gaze passes just beneath you.')
      } else if (g.room==='air') {
        g.state.awake = true
        return g.attention('The dragon’s eye is within reach. You have one action before you hit the floor.')
      }
    })
    g.action('strike|stab|hit', a => {
      if (!g.held('sword')) return g.fail('You need the blade in hand.')
      if (!['dragon','eye'].includes(a.noun ?? '')) return g.fail('Strike what?')
      if (g.room!=='air' || a.noun!=='eye') {
        g.state.exposed = true
        if (g.room==='ledge') g.state.timeLeft--
        g.say('Steel skids across bronze. The dragon turns on you.')
        if (g.room==='air') g.move('lair')
        return g.lose('The dragon answers with fire.')
      }
      g.state.struck = true
      return g.ok('The point of your sword finds the open eye.')
    }, {meaning:"Attack the named opponent or body part.", turns:1})
    g.on('turnEnd', a => {
      if (a.verb==='go' && g.status!=='blocked') return
      if (g.room==='ledge') {
        if (--g.state.timeLeft===1) g.say('Its nostrils flare. One more heartbeat and it will have your scent.')
        else return g.lose('The dragon looks up. The ledge disappears in a sheet of fire.')
      } else if (g.room==='air') {
        g.move('lair')
        g.say('You hit the coins, roll and get to your feet with a few bruises.')
        if (g.state.struck) return g.win('The great heart beats once more, then stops. Somewhere in all this gold there must be a pair of trousers.')
        else {
          g.state.caught = true
          g.say('The clatter of coins gives you away. A claw pins you against the hoard. The dragon bats you between its paws for a moment.')
          return g.lose('The dragon eats you in one gulp.')
        }
      }
    })
  }
})
