import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { paid:false, ringCount:0, readBox:false, departed:false },
  register(g) {
    g.standard()
    function platform() {
      if (g.state.departed) {
        g.rooms.platform.description = setting.rooms.find(r=>r.id==='platform')!.description + ' The last tram has left the station.'
        return
      }
      const ready = g.state.ringCount>=2
      g.rooms['waiting-room'].description = setting.rooms[0].description + (ready ?
        ' Outside, the last tram waits at the platform.' : ' Outside, the last tram sits across a ravine.')
      g.rooms.platform.description = setting.rooms[1].description + (ready ?
        ' The last tram waits at the platform with its doors open.' : ' The last tram sits across the gorge.') +
        (g.state.paid ? ' The signal box has accepted the fare and the bell is ready.' :
          g.held('token') ? ' The round slot looks about the size of the brass token.' : '')
    }
    g.on('start', () => {
      platform()
      g.rooms['bench-seat'].exits!.push(structuredClone(g.exit('east', 'waiting-room')))
    })
    g.on('enter', () => {
      for (const item of Object.values(g.objects)) {
        if (g.room==='bench-seat' && item.at==='waiting-room') g.place(item.id,'bench-seat')
        else if (item.at==='bench-seat') g.place(item.id,'waiting-room')
      }
    })
    g.on('after',platform)
    g.on('end',platform)
    g.on('after',a=>{
      if (a.verb==='examine' && a.noun==='box') g.state.readBox=true
      if (a.verb==='examine' && a.noun==='bell' && g.state.ringCount===1 && !g.state.readBox)
        g.say('A glint catches your eye on the tiny lettering beneath the slot.')
    })
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='tram') g.say(g.state.ringCount>=2 ?
        'The tram is at the platform, its doors open.' : 'The tram is stationary on the far side of the gorge.')
    })
    g.phrase(/^sit on bench$/i, () => ({verb:'go',noun:'sit'}))
    g.phrase(/^head out to (?:the )?platform$/i, () => ({verb:'go',noun:'east'}))
    g.phrase(/^(?:pay|insert|put)(?: with)?(?: the)?(?: (?:brass )?token)?(?: (?:in|into) (?:the )?(?:brass |signal )?(?:slot|box))?$/i,
      () => ({verb:'insert-fare',noun:'token',target:'box',preposition:'in'}))
    g.action('insert-fare', a => {
      if (a.target!=='box') return g.fail('There is nowhere to pay here.')
      if (g.state.paid) return g.fail('The signal box already holds your fare.')
      if (a.noun!=='token' || !g.held('token')) return g.fail('You have no fare to put in the slot.')
      g.state.paid = true
      g.place('token','nowhere')
      return g.ok('The brass token slides into the slot and drops out of reach. The bell mechanism clicks free.')
    }, {meaning:"Pay a fare or insert something into a slot."})
    g.action('ring', a => {
      if (a.noun!=='bell') return g.fail('Ring what?')
      if (!g.state.paid) return g.fail('The bell gives a dry click. Beside it, the round brass slot is empty.')
      g.state.ringCount++
      return g.ok(g.state.ringCount===1 ? "The bell rings. Across the gorge, the tram hasn't moved." :
        g.state.ringCount===2 ? 'The bell rings. The tram glides up to the platform and opens its doors.' :
        'The bell rings. The tram stays at the platform. Its doors stay open.')
    }, {meaning:"Ring a bell once."})
    g.action('board|ride|enter|get on', a => {
      if (a.noun!=='tram') return g.fail('Board what?')
      if (g.state.ringCount<2) return g.fail('The tram is still across the ravine.')
      g.state.departed=true
      return g.win("You're aboard. The doors fold shut and the tram carries you out over the ravine toward home.")
    }, {meaning:"Get aboard a vehicle."})
  }
})
