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
    { id:'gate', name:'Iron gate', aliases:['grille','latch','gate latch'], at:'courtyard', description:'A latch sits on your side.' },
    { id:'fountain', name:'Stone fountain', at:'courtyard', portable:false, description:'A sparrow drinks from the basin.' },
    { id:'brass-key', name:'Brass key', at:'courtyard', portable:true, description:'A bee is stamped into the brass.' },
    { id:'white', name:'White hive', at:'orchard', description:'A steady humming comes from inside.' },
    { id:'red', name:'Red hive', at:'orchard', description:'A worker bee slips past your ear.' }
  ],
  register(g) {
    g.standard(['look', 'inventory', 'examine', 'drop', 'wait'])
    g.action('take|get|pick up', ({noun}) => {
      if (noun==='brass-key' && !g.state.gateOpen) return g.fail('You can’t reach through the bars.')
      return g.take(noun)
    }, {args:'noun'})
    g.action('go|walk', a => {
      if (a.noun==='east' && !g.state.gateOpen) return g.fail('The gate is closed.')
      return g.go(a)
    }, {args:'noun'})
    g.action('open|unlatch|lift|raise', a => {
      if (!a.noun) return g.fail('Open what?')
      if (a.noun!=='gate') return g.fail('There’s no latch on that.')
      if (g.state.gateOpen) return g.fail('It is already open.')
      g.state.gateOpen = true
      g.location.description = 'The gate stands open to the east.'
      return g.ok('The latch lifts. The gate swings open.')
    }, {args:'noun', meaning:"Lift a latch or open a gate."})
    g.on('after', a => {
      if (a.verb==='wait' && g.room==='orchard')
        g.say(['A pear drops into the grass.', 'A branch taps the fence.'][g.random(2)])
      if (g.room==='path' && g.held('brass-key'))
        return g.win('The beekeeper opens the shed and hands you a jar of honey.')
    })
  }
})
