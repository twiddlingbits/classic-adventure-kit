import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { paid:false, ringCount:0, readBox:false, departed:false },
  register(g) {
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
      g.rooms['bench-seat'].exits!.push(structuredClone(g.rooms['waiting-room'].exits![0]))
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
    g.action('insert-fare', () => {
      g.state.paid = true
      g.place('token','nowhere')
      g.say('The brass token slides into the slot and drops out of reach. The bell mechanism clicks free.')
    }, {meaning:"Pay a fare or insert something into a slot.", check:a => a.target!=='box' ? 'There is nowhere to pay here.' :
      g.state.paid ? 'The signal box already holds your fare.' :
      (a.noun!=='token' || !g.held('token')) && 'You have no fare to put in the slot.'})
    g.action('ring', () => {
      g.state.ringCount++
      g.say(g.state.ringCount===1 ? "The bell rings. Across the gorge, the tram hasn't moved." :
        g.state.ringCount===2 ? 'The bell rings. The tram glides up to the platform and opens its doors.' :
        'The bell rings. The tram stays at the platform. Its doors stay open.')
    }, {meaning:"Ring a bell once.", check:a => a.noun!=='bell' ? 'Ring what?' :
      !g.state.paid && 'The bell gives a dry click. Beside it, the round brass slot is empty.'})
    g.action('board|ride|enter|get on', () => {
      g.state.departed=true
      g.end('victory',"You're aboard. The doors fold shut and the tram carries you out over the ravine toward home.")
    }, {meaning:"Get aboard a vehicle.", check:a => a.noun!=='tram' ? 'Board what?' : g.state.ringCount<2 && 'The tram is still across the ravine.'})
  }
})
