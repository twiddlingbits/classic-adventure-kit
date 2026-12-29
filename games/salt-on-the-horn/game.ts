import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { open:true, recorded:false },
  register(g) {
    function deck() {
      g.rooms.deck.description = setting.rooms[1].description +
        ((g.objects.reed.at==='in:chamber') ? g.state.open ? ' The reed sits square in the chamber.' : ' The hatch seals over the seated reed.' : '') +
        ((g.objects.weight.at==='in:cradle') ? ' The emergency cradle hangs low with its iron weight.' : '')
      g.objects.reed.hidden = (g.objects.reed.at==='in:chamber') && !g.state.open
    }
    g.on('after',deck)
    g.action('put|seat|insert', a => {
      g.place(a.noun!,'in:' + a.target)
      if (a.noun==='reed') {
        g.say('The reed settles into its brass seat.')
      } else {
        g.say('The cradle sinks and the striker lifts into place.')
      }
    }, {check:a => {
      if (!a.noun || !g.held(a.noun)) return 'You need it in hand.'
      if (a.noun==='weight' && a.target==='cradle') return
      if (a.noun!=='reed' || a.target!=='chamber') return 'That does not fit.'
      if (!g.state.open) return 'The hatch is closed.'
    }})
    for (const verb of ['open','close']) {
      g.action(verb, () => {
        g.state.open = verb==='open'
        g.say(g.state.open ? 'The hatch is open.' : 'The hatch is closed.')
      }, {check:a => a.noun!=='chamber' ? 'Which hatch?' : g.state.open===(verb==='open') && 'It is already that way.'})
    }
    g.action('record|sign', () => {
      g.state.recorded = true
      g.location.description += ' The station log carries your fog reading.'
      g.say('You date and sign the fog reading.')
    }, {check:a => a.noun!=='log' ? 'Record where?' : g.state.recorded && 'The fog entry is already in the log.'})
    g.action('sound|pull', () => {
      g.end('victory','The horn rolls through the fog. One by one, three boats answer from the channel.')
    }, {check:a => {
      if (a.noun!=='lever') return 'Which lever?'
      if ((g.objects.weight.at==='in:cradle')) return
      if (!(g.objects.reed.at==='in:chamber')) return 'The lever is slack. The air chamber and emergency cradle are empty.'
      if (g.state.open) return 'Air escapes through the open hatch. Close it to build pressure, or use the emergency drive.'
    }})
  }
})

