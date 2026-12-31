import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { fed:false, drunk:false, defeated:false, strength:1 },
  register(g) {
    g.standard(['look', 'inventory', 'examine', 'drop', 'wait', 'go'])
    function scene() {
      g.locations.approach.description = setting.locations[0].description + (g.state.fed ?
        ' The friendly dog waves you north with a paw.' : ' The dog watches the lunch counter with professional interest.')
      g.locations.bridge.description = setting.locations[1].description + (g.state.defeated ?
        ' Below, the troll floats on its back. The boulder has sunk. The north end is clear.' :
        ' A troll blocks the north end, taunting you from the very lip of the bridge.')
    }
    g.on('start',scene)
    g.on('after',scene)
    g.action('feed', a => {
      if (a.noun!=='dog' || a.target && a.target!=='meat') return g.fail('The dog sniffs the offering and turns away.')
      if (!g.held('meat')) return g.fail('You have no food in hand.')
      g.place('meat','nowhere')
      g.state.fed = true
      g.exit('north').hidden = false
      return g.ok('The dog eats one serving, wags its tail and releases the north turnstile.')
    }, {meaning:"Give food to an animal."})
    g.action('drink', a => {
      if (a.noun!=='potion' || !g.held('potion')) return g.fail('The bottle is not in your hand.')
      if (g.state.drunk) return g.fail('The bottle is empty.')
      g.state.drunk = true
      g.state.strength = 2
      g.objects.potion.description = 'The bottle is empty.'
      return g.ok('You drain the bottle. A great strength surges through your arms.')
    }, {meaning:"Drink the contents of a vessel."})
    const tooHeavy = (id?:string) => id==='boulder' && g.state.strength<2
    const heavy = 'The boulder will not budge. You lack the strength to move it.'
    g.action('take|get|pick up', a => {
      return tooHeavy(a.noun) ? g.fail(heavy) : g.take(a.noun)
    }, {args:'noun'})
    g.action('throw|hurl|roll', a => {
      if (tooHeavy(a.noun)) return g.fail(heavy)
      if (a.noun!=='boulder' || a.target!=='troll') return g.fail('That cannot reach its mark.')
      g.place('boulder','nowhere')
      g.state.defeated = true
      g.exit('north').hidden = false
      return g.ok('The boulder strikes the troll. Both tumble into the river. The way north is clear.')
    }, {meaning:"Throw something at a target."})
    g.on('enter', () => {
      if (g.locationId==='bank') return g.win('You cross just in time. The judges are one fork short, and you look qualified.')
    })
  }
})
