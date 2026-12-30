import { defineGame } from 'classic-adventure-kit'

export default defineGame({
  id: 'orchard',
  title: 'The Orchard',
  titleArt: '\x1b[32m   .-^^-.\n  ( o  o )\n   \'-||-\'\n     ||\x1b[0m',
  opening: 'Find the brass key and bring it to the beekeeper by the south path.',
  start: 'courtyard',
  initial: { gateOpen: false },
  rooms: [
    { id:'courtyard', name:'The courtyard', description:'A brass key lies just beyond the bars of an iron gate.',
      exits:[{ id:'east', to:'orchard', name:'East' }] },
    { id:'orchard', name:'The orchard',
      description:'You stand beneath a pear tree. Beyond the hives, a path winds south. An open gate leads back west.',
      exits:[{ id:'west', to:'courtyard', name:'West' }, { id:'south', to:'path', name:'South' }] },
    { id:'path', name:'The south path', description:'The beekeeper waits by a locked shed.',
      exits:[{ id:'north', to:'orchard', name:'North' }] }
  ],
  objects: [
    { id:'gate', name:'Iron gate', at:'courtyard', description:'A latch sits on your side.' },
    { id:'fountain', name:'Stone fountain', at:'courtyard', portable:false, description:'A sparrow drinks from the basin.' },
    { id:'brass-key', name:'Brass key', at:'courtyard', portable:true, description:'A bee is stamped into the brass.' },
    { id:'white', name:'White hive', at:'orchard', description:'A steady humming comes from inside.' },
    { id:'red', name:'Red hive', at:'orchard', description:'A worker bee slips past your ear.' }
  ],
  register(g) {
    g.check(a => {
      if (g.state.gateOpen) return
      if (a.verb==='take' && a.noun==='brass-key') return 'You can’t reach through the bars.'
      if (a.verb==='go' && a.noun==='east') return 'The gate is closed.'
    })
    g.action('open|unlatch', () => {
      g.state.gateOpen = true
      g.location.description = 'The gate stands open to the east.'
      g.say('The latch lifts. The gate swings open.')
    }, {meaning:"Lift a latch or open a gate.",  check:a => a.noun!=='gate' ? 'Open what?' : g.state.gateOpen && 'It is already open.' })
    g.on('after', a => {
      if (a.verb==='wait' && g.room==='orchard')
        g.say(['A pear drops into the grass.', 'A branch taps the fence.'][g.random(2)])
      if (g.room==='path' && g.held('brass-key'))
        g.end('victory','The beekeeper opens the shed and hands you a jar of honey.')
    })
  }
})
