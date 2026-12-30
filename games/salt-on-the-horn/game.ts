import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { open:true, recorded:false },
  containers: {
    chamber: {open:'open', accepts:['reed'], onPut:'The reed settles into its brass seat.'},
    cradle: {accepts:['weight'], onPut:'The cradle sinks and the striker lifts into place.'}
  },
  register(g) {
    g.standard()
    g.on('start',()=>{g.data.objective='Sound the coastal warning horn. Optional: Enter the fog reading in the station log.'})
    g.on('after',()=>{if(g.state.recorded) g.data.objective='Sound the coastal warning horn.'})
    function deck() {
      g.rooms.deck.description = setting.rooms[1].description +
        (g.inside('reed','chamber') ? g.state.open ? ' The reed sits square in the chamber.' : ' The hatch seals over the seated reed.' : '') +
        (g.inside('weight','cradle') ? ' The emergency cradle hangs low with its iron weight.' : '')
    }
    g.on('after',deck)
    g.phrase(/^seat (.+) in (.+)$/i, m => ({verb:'put',noun:m[1],target:m[2],preposition:'in'}))
    g.action('record|sign', a => {
      if (a.noun!=='log') return g.fail('Record where?')
      if (g.state.recorded) return g.fail('The fog entry is already in the log.')
      g.state.recorded = true
      g.location.description += ' The station log carries your fog reading.'
      return g.ok('You date and sign the fog reading.')
    }, {meaning:"Make an entry in a log."})
    g.action('sound|pull', a => {
      if (a.noun!=='lever') return g.fail('Which lever?')
      if (!g.inside('weight','cradle')) {
        if (!g.inside('reed','chamber')) return g.fail('The lever is slack. The air chamber and emergency cradle are empty.')
        if (g.state.open) return g.fail('Air escapes through the open hatch. Close it to build pressure, or use the emergency drive.')
      }
      return g.win('The horn rolls through the fog. One by one, three boats answer from the channel.')
    }, {meaning:"Operate a signal lever."})
  }
})
