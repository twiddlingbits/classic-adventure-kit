import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { fed:false, drunk:false, defeated:false, strength:1 },
  register(g) {
    function scene() {
      g.rooms.approach.description = setting.rooms[0].description + (g.state.fed ?
        ' The friendly dog waves you north with a paw.' : ' The dog watches the lunch counter with professional interest.')
      g.rooms.bridge.description = setting.rooms[1].description + (g.state.defeated ?
        ' Below, the troll floats on its back. The boulder has sunk. The north end is clear.' :
        ' A troll blocks the north end, taunting you from the very lip of the bridge.')
    }
    g.on('start',scene)
    g.on('after',scene)
    g.action('feed', () => {
      g.place('meat','nowhere')
      g.state.fed = true
      g.location.exits![0].hidden = false
      g.say('The dog eats one serving, wags its tail and releases the north turnstile.')
    }, {meaning:"Give food to an animal.", check:a => a.noun!=='dog' || a.target && a.target!=='meat' ? 'The dog sniffs the offering and turns away.' :
      !g.held('meat') && 'You have no food in hand.'})
    g.action('drink', () => {
      g.state.drunk = true
      g.state.strength = 2
      g.objects.potion.description = 'The bottle is empty.'
      g.say('You drain the bottle. A great strength surges through your arms.')
    }, {meaning:"Drink the contents of a vessel.", check:a => a.noun!=='potion' || !g.held('potion') ? 'The bottle is not in your hand.' :
      g.state.drunk && 'The bottle is empty.'})
    g.check(a => ['take','throw'].includes(a.verb) && a.noun==='boulder' && g.state.strength<2 &&
      'The boulder will not budge. You lack the strength to move it.')
    g.action('throw|hurl|roll', () => {
      g.place('boulder','nowhere')
      g.state.defeated = true
      g.location.exits!.find(e=>e.id==='north')!.hidden = false
      g.say('The boulder strikes the troll. Both tumble into the river. The way north is clear.')
    }, {meaning:"Throw something at a target.", check:a => (a.noun!=='boulder' || a.target!=='troll') && 'That cannot reach its mark.'})
    g.on('enter', () => {
      if (g.room==='bank') g.end('victory','You cross just in time. The judges are one fork short, and you look qualified.')
    })
  }
})
