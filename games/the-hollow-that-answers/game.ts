import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { on:false, oil:20, spent:false, open:false, pulled:false, wrapped:false,
    alerted:false, covered:false, cameFrom:-1, traveled:0 },
  register(g) {
    g.standard(['inventory'])
    g.standard(['look', 'drop'], {turns:1})
    const noisy = () => g.held('cricket') && !g.state.wrapped
    const lit = (room = g.room) => room==='hut' || (g.state.on && (g.objects.lamp.at===room || g.held('lamp'))) ||
      (g.state.open && (g.objects.stone.at===room || g.held('stone')))
    const roomIndex = (id:string) => setting.rooms.findIndex(r=>r.id===id)
    const noise = "The cricket's little bell rattles. The wings overhead follow the sound."
    const warning = 'A screech splits the air. The stonewings dive low, losing track of your boots only during the boom of a drip. Another exposed crossing will kill you.'
    function scene() {
      const dark = !lit()
      g.location.description = dark ? "It's dark." : setting.rooms[roomIndex(g.room)].description
      if (!dark && g.room==='roost' && !g.held('cricket'))
        g.location.description += ' A painted cricket points south. Getting to the pool and back will burn at least two units of lamp oil with the lamp lit.'
      if (g.data.outcome==='victory') g.location.description += ' The signed register records the expedition’s end.'
      else if (g.room==='hut' && g.held('stone'))
        g.location.description += ' The expedition is still open. Signing the register ends it. There is time to resupply or head back out.'
      for (const o of Object.values(g.objects)) {
        o.hidden = dark && g.here(o.id) && !['lamp','flask','drip','slab','pool-mouth','cricket'].includes(o.id)
      }
      g.objects.lamp.name = 'Brass lamp ('+(g.state.on?'lit':'unlit')+', '+g.state.oil+' oil)'
    }
    g.on('start',scene)
    g.on('start',()=>{g.data.objective='Bring the sunstone home and sign the survey register.'})
    g.on('enter',()=>{
      if(g.room==='pool') g.data.objective='Bring the sunstone home and sign the survey register. Optional: Bring back the silver cricket.'
    })
    const touch: Record<string,string> = {
      'lamp':'Your fingers find the striker of the brass lamp.',
      'flask':'Your hand brushes the neck of an oil flask.',
      'drip':'A drip lands far below and comes back a little louder.',
      'slab':'The slab hums under your feet.',
      'pool-mouth':'A cool draft marks the tunnel to the pool.',
      'cricket':'Your fingertips find a small metal cricket.'
    }
    g.action('examine|x|look at|read', a => {
      const id = a.noun
      if (!id) return g.fail('Examine what?')
      if (!lit() && touch[id]) return g.ok(touch[id])
      if (id==='flask' && g.state.spent) return g.ok('The flask is empty.')
      return g.examine(id)
    }, {args:'noun', turns:1})
    function burnOil() {
      if (g.state.on) {
        const oil = --g.state.oil
        if (oil===4) g.say('Four units of oil left. You can refill the lamp at the hut.')
        if (oil===1) g.say('One unit of oil left. The flame will go out after one more action.')
        if (oil===0) {
          g.state.on=false
          g.say('The wick is dry. Refill the lamp before lighting it.')
        }
      }
    }
    g.on('end',() => { burnOil(); scene() })
    g.on('turnEnd', a => {
      burnOil()
      if (a.verb!=='wait' && g.state.covered && g.here('stonewings') && g.state.alerted ||
          a.verb==='look' && g.here('stonewings') && g.state.alerted) g.say(warning)
      if (a.verb!=='wait') g.state.covered=false
      scene()
    })
    // One bit per undirected passage. Both directions become familiar at once.
    const path = (to:string) => {
      const [i,j] = [roomIndex(g.room),roomIndex(to)].sort((a,b)=>a-b)
      return 1 << (i*setting.rooms.length+j)
    }
    g.on('leave', a => {
      g.state.cameFrom = roomIndex(g.room)
      g.state.traveled |= path(g.exits.find(e=>e.id===a.noun)!.to)
    })
    g.on('enter', () => {
      g.state.alerted=false
      scene()
      if (!g.here('stonewings')) return
      g.say('A rustle overhead. Blind stonewings track the scrape of your boots. Each booming drip drowns out your footsteps and the wings fall still for a heartbeat.')
      return g.attention(noisy() ? noise : '')
    })
    g.action('take|get|pick up', a => {
      if (a.noun==='stone' && !g.state.open) return g.fail('Iron claws hold the sunstone fast.')
      return g.take(a.noun)
    }, {args:'noun', turns:1})
    g.action('go|walk', a => {
      const to = g.exits.find(e=>e.id===a.noun)?.to
      if (!to) return g.fail('Go where?')
      if (!(g.state.traveled & path(to)) && (!lit() || !lit(to)))
        return g.fail("It's too dark to explore that way without a light.")
      if (!g.here('stonewings')) return g.go(a)
      if (roomIndex(to)===g.state.cameFrom) return noisy() ? g.fail(noise) : g.go(a)
      if (g.state.covered && !noisy()) return g.go(a)
      if (g.state.alerted) return g.lose('The stonewings strike. Your last sound is a scattering of pebbles, falling for a very long time.')
      g.state.alerted=true
      return g.fail(warning)
    }, {args:'noun', turns:1})
    g.on('after', a => {
      if (a.verb==='take' && a.noun==='cricket' && noisy() && g.here('stonewings')) {
        g.state.alerted=true
        g.say(noise)
        return g.attention(warning)
      }
    })
    g.action('wait|z', () => {
      if (!g.here('stonewings')) return g.ok('A moment passes.')
      if (noisy()) return g.ok(noise)
      g.state.covered=true
      return g.ok('The next drop strikes. Its echo masks footsteps for one immediate crossing.')
    }, {meaning:"Stand still for one turn.", args:'none', turns:1})
    g.action('light|ignite', a => {
      if (a.noun!=='lamp') return g.fail('Light what?')
      if (g.state.on) return g.fail('The lamp is already lit.')
      if (!g.state.oil) return g.fail('The wick is dry. Refill the lamp before lighting it.')
      g.state.on=true
      return g.ok(g.state.oil===1 ? 'The wick flares briefly.' : 'The built-in striker lights the wick. The lamp gives amber light.')
    }, {meaning:"Light a lamp.", turns:1})
    g.action('extinguish|douse', a => {
      if (a.noun!=='lamp') return g.fail('Extinguish what?')
      if (!g.state.on) return g.fail('The lamp is already out.')
      g.state.on=false
      return g.ok('The lamp goes out.')
    }, {meaning:"Put out a light.", turns:1})
    g.action('refill|fill', a => {
      if (!g.here('reservoir') || !['lamp','reservoir'].includes(a.noun??'') || !g.inScope('lamp')) return g.fail("You can't reach what you want to refill.")
      if (g.state.oil===20) return g.fail('The brass lamp is already full.')
      g.state.oil=20
      return g.ok(g.state.on ? 'The gauge stops one mark below full as the wick draws oil.' : 'The brass gauge rises to the top.')
    }, {meaning:"Refill from an oil supply.", turns:1})
    g.action('pour', a => {
      if (!g.held('flask') || a.noun!=='flask') return g.fail('You need the flask in hand.')
      if (!g.inScope('lamp')) return g.fail("You can't reach what you want to refill.")
      if (g.state.spent) return g.fail('The oil flask is empty.')
      if (g.state.oil===20) return g.fail('The brass lamp is already full.')
      g.state.oil=Math.min(20,g.state.oil+6)
      g.state.spent=true
      return g.ok('The last drop runs from the flask into the lamp. The flask is empty.')
    }, {meaning:"Pour a liquid from its container.", turns:1})
    g.phrase(/^hold (?:the )?notebook up to (?:the )?lamp$/i, () => ({verb:'backlight',noun:'notebook'}))
    g.action('backlight', a => {
      if (a.noun!=='notebook') return g.fail('Backlight what?')
      if (!g.inScope('lamp')) return g.fail('There is no lamp here.')
      if (!g.state.on) return g.fail('The lamp is out.')
      return g.ok('Backlit notebook pinpricks form two short marks and one long mark, in that order.')
    }, {meaning:"Hold something up to a light.", turns:1})
    g.action('call|shout|yell', a => {
      if (!g.here('drip')) return g.fail('There is no echo here.')
      return g.ok('The echo returns as two short notes and one long note, in that order. The sound dies at the bend in the low passage.')
    }, {meaning:"Call out and listen for a reply.", turns:1})
    g.phrase(/^take (?:the )?stone$/i, () => ({verb:'take',noun:'sunstone'}))
    g.action('perform|tap|sing|play', a => {
      if (!g.here('slab')) return g.fail('There is no slab here.')
      if (g.state.open) return g.fail('The claws are already open.')
      if (!a.literal) return g.fail('How does your rhythm go?')
      if (!['short short long','twice quickly and once slowly','two short notes and one long note','..-'].includes(a.literal.toLowerCase()))
        return g.fail('The slab gives a hollow thud. A faint reply drifts in from the ledge.')
      g.state.open=true
      g.place('stonewings','roost')
      return g.ok('The slab answers in tune. The iron claws fold away and the sunstone shines free. You hear the stonewings settling in the roost.')
    }, {meaning:"Perform a sequence of notes or taps.", literal:true, turns:1})
    g.on('after', a => {
      if (a.verb!=='examine') return
      if (a.noun==='shaft-mouth' || a.noun==='shaft-foot') g.say(g.state.pulled ?
        'The bars are raised. A ladder connects the vault and hut.' : 'Iron bars block the way.')
      if (a.noun==='stone') g.say(g.state.open ? 'Warm light pours from the loose sunstone.' : 'Iron claws grip the sunstone.')
    })
    g.action('pull', a => {
      if (a.noun!=='lever') return g.fail('Pull what?')
      if (g.state.pulled) return g.fail('The shaft is already open.')
      g.state.pulled=true
      for (const id of ['hut','vault']) g.rooms[id].exits!.find(e=>e.to===(id==='hut'?'vault':'hut'))!.hidden=false
      return g.ok('The lever drops. Bars lift at both ends of the shaft, exposing a ladder up to the hut.')
    }, {meaning:"Pull a lever or handle.", turns:1})
    g.phrase(/^(?:throw|toss) (?:a )?pebbles? (?:toward|into) (?:the )?pool$/i, () => ({verb:'toss',noun:'pool-mouth'}))
    g.action('toss|throw', a => {
      if (!g.here('pool-mouth') || !['pool-mouth','pebbles'].includes(a.noun??'')) return g.fail('Toss where?')
      if (!g.held('pebbles')) return g.fail('You have no pebbles in hand.')
      if (!g.here('stonewings')) return g.fail('The stonewings have already flown to the pool.')
      g.place('stonewings','pool')
      return g.ok('One pebble clatters down the tunnel. The stonewings rush after it toward the pool. You still have a handful.')
    }, {meaning:"Throw something toward a destination.", turns:1})
    g.phrase(/^(?:whistle|shout|call|yell) (?:south|toward the pool(?: tunnel)?|into the pool tunnel)$/i, () => ({verb:'whistle',noun:'pool-mouth'}))
    g.phrase(/^shout (short short long)$/i, m => ({verb:'perform',literal:m[1]}))
    g.action('whistle', a => {
      if (!g.here('pool-mouth')) return g.fail('No pool tunnel here.')
      if (a.noun!=='pool-mouth') return g.fail('Which way do you whistle?')
      if (!g.here('stonewings')) return g.fail('The stonewings have already flown to the pool.')
      g.place('stonewings','pool')
      return g.ok('The sound echoes louder from the pool than from the tunnel mouth. The stonewings fly south toward the louder sound.')
    }, {meaning:"Make a whistling sound.", turns:1})
    g.action('wrap|muffle', a => {
      if (a.noun!=='cricket') return g.fail('Wrap what?')
      if (g.state.wrapped) return g.fail('The bell is already muffled.')
      if (!g.held('notebook')) return g.fail('You need some soft cloth to muffle that bell.')
      g.state.wrapped=true
      return g.ok("The notebook cover muffles the rattle of the cricket's bell.")
    }, {meaning:"Cover an object to dampen its sound.", turns:1})
    g.action('sign', a => {
      if (a.noun!=='register') return g.fail('Sign what?')
      if (!g.held('stone')) return g.fail('The register needs the sunstone in hand before signing.')
      g.data.score = g.held('cricket') ? 15 : 10
      return g.win(g.held('cricket') ?
        'The register is signed. The sunstone sends little suns dancing over the rafters. In your pocket, the silver cricket gives one soft chirp. From deep in the mountain comes an answering chirp.' :
        "The register is signed. The sunstone is back in the surveyor's hut. In daylight it casts a dozen little suns on the wall.")
    }, {meaning:"Add your name to a document.", turns:1})
  }
})
