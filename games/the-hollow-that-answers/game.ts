import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { on:false, oil:20, spent:false, open:false, pulled:false, wrapped:false,
    alerted:false, covered:false, cameFrom:-1, traveled:0 },
  register(g) {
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
    g.action('examine', a => {
      const id=a.noun!
      if (!lit() && touch[id]) g.say(touch[id])
      else g.say(id==='flask' && g.state.spent ? 'The flask is empty.' : g.objects[id].description ?? 'Nothing special.')
    }, {check:a=>!a.noun && 'Examine what?'})
    for (const v of g.verbs.values()) {
      if (v.name!=='inventory') g.timing(v.name,{free:false,timedRefusal:true})
    }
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
      g.attention('A rustle overhead. Blind stonewings track the scrape of your boots. Each booming drip drowns out your footsteps and the wings fall still for a heartbeat.')
      if (noisy()) g.say(noise)
    })
    g.check(a => {
      if (a.verb==='take' && a.noun==='stone' && !g.state.open) return 'Iron claws hold the sunstone fast.'
      if (a.verb==='go') {
        const to = g.exits.find(e=>e.id===a.noun)?.to
        if (to && !(g.state.traveled & path(to)) && (!lit() || !lit(to)))
          return "It's too dark to explore that way without a light."
      }
    })
    g.on('before', a => {
      if (a.verb!=='go' || !g.here('stonewings')) return
      const exit = g.exits.find(e=>e.id===a.noun)!
      if (roomIndex(exit.to)===g.state.cameFrom) {
        if (noisy()) g.block(noise)
        return
      }
      if (g.state.covered && !noisy()) return
      if (g.state.alerted) g.end('defeat','The stonewings strike. Your last sound is a scattering of pebbles, falling for a very long time.')
      else {
        g.state.alerted=true
        g.block(warning)
      }
    })
    g.on('after', a => {
      if (a.verb==='take' && a.noun==='cricket' && noisy() && g.here('stonewings')) {
        g.state.alerted=true
        g.attention(noise)
        g.say(warning)
      }
    })
    g.action('wait', () => {
      if (!g.here('stonewings')) return g.say('A moment passes.')
      if (noisy()) return g.say(noise)
      g.state.covered=true
      g.say('The next drop strikes. Its echo masks footsteps for one immediate crossing.')
    }, {meaning:"Stand still for one turn."})
    g.action('light|ignite', () => {
      g.state.on=true
      g.say(g.state.oil===1 ? 'The wick flares briefly.' : 'The built-in striker lights the wick. The lamp gives amber light.')
    }, {meaning:"Light a lamp.", check:a => a.noun!=='lamp' ? 'Light what?' : g.state.on ? 'The lamp is already lit.' :
      !g.state.oil && 'The wick is dry. Refill the lamp before lighting it.'})
    g.action('extinguish|douse', () => {
      g.state.on=false
      g.say('The lamp goes out.')
    }, {meaning:"Put out a light.", check:a => a.noun!=='lamp' ? 'Extinguish what?' : !g.state.on && 'The lamp is already out.'})
    g.action('refill|fill', () => {
      g.state.oil=20
      g.say(g.state.on ? 'The gauge stops one mark below full as the wick draws oil.' : 'The brass gauge rises to the top.')
    }, {meaning:"Refill from an oil supply.", check:a => !g.here('reservoir') || !['lamp','reservoir'].includes(a.noun??'') || !g.inScope('lamp') ?
      "You can't reach what you want to refill." : g.state.oil===20 && 'The brass lamp is already full.'})
    g.action('pour', () => {
      g.state.oil=Math.min(20,g.state.oil+6)
      g.state.spent=true
      g.say('The last drop runs from the flask into the lamp. The flask is empty.')
    }, {meaning:"Pour a liquid from its container.", check:a => !g.held('flask') || a.noun!=='flask' ? 'You need the flask in hand.' :
      !g.inScope('lamp') ? "You can't reach what you want to refill." :
      g.state.spent ? 'The oil flask is empty.' : g.state.oil===20 && 'The brass lamp is already full.'})
    g.phrase(/^hold (?:the )?notebook up to (?:the )?lamp$/i, () => ({verb:'backlight',noun:'notebook'}))
    g.action('backlight', () => {
      g.say('Backlit notebook pinpricks form two short marks and one long mark, in that order.')
    }, {meaning:"Hold something up to a light.", check:a => a.noun!=='notebook' ? 'Backlight what?' : !g.inScope('lamp') ? 'There is no lamp here.' :
      !g.state.on && 'The lamp is out.'})
    g.action('call|shout|yell', () => {
      g.say('The echo returns as two short notes and one long note, in that order. The sound dies at the bend in the low passage.')
    }, {meaning:"Call out and listen for a reply.", check:() => !g.here('drip') && 'There is no echo here.'})
    g.phrase(/^take (?:the )?stone$/i, () => ({verb:'take',noun:'sunstone'}))
    g.action('perform|tap|sing|play', () => {
      g.state.open=true
      g.place('stonewings','roost')
      g.say('The slab answers in tune. The iron claws fold away and the sunstone shines free. You hear the stonewings settling in the roost.')
    }, {meaning:"Perform a sequence of notes or taps.", literal:true,check:a => {
      if (!g.here('slab')) return 'There is no slab here.'
      if (g.state.open) return 'The claws are already open.'
      if (!a.literal) return 'How does your rhythm go?'
      if (!['short short long','twice quickly and once slowly','two short notes and one long note','..-'].includes(a.literal.toLowerCase()))
        return 'The slab gives a hollow thud. A faint reply drifts in from the ledge.'
    }})
    g.on('after', a => {
      if (a.verb!=='examine') return
      if (a.noun==='shaft-mouth' || a.noun==='shaft-foot') g.say(g.state.pulled ?
        'The bars are raised. A ladder connects the vault and hut.' : 'Iron bars block the way.')
      if (a.noun==='stone') g.say(g.state.open ? 'Warm light pours from the loose sunstone.' : 'Iron claws grip the sunstone.')
    })
    g.action('pull', () => {
      g.state.pulled=true
      for (const id of ['hut','vault']) g.rooms[id].exits!.find(e=>e.to===(id==='hut'?'vault':'hut'))!.hidden=false
      g.say('The lever drops. Bars lift at both ends of the shaft, exposing a ladder up to the hut.')
    }, {meaning:"Pull a lever or handle.", check:a => a.noun!=='lever' ? 'Pull what?' : g.state.pulled && 'The shaft is already open.'})
    g.phrase(/^(?:throw|toss) (?:a )?pebbles? (?:toward|into) (?:the )?pool$/i, () => ({verb:'toss',noun:'pool-mouth'}))
    g.action('toss|throw', () => {
      g.place('stonewings','pool')
      g.say('One pebble clatters down the tunnel. The stonewings rush after it toward the pool. You still have a handful.')
    }, {meaning:"Throw something toward a destination.", check:a => !g.here('pool-mouth') || !['pool-mouth','pebbles'].includes(a.noun??'') ? 'Toss where?' :
      !g.held('pebbles') ? 'You have no pebbles in hand.' : !g.here('stonewings') && 'The stonewings have already flown to the pool.'})
    g.phrase(/^(?:whistle|shout|call|yell) (?:south|toward the pool(?: tunnel)?|into the pool tunnel)$/i, () => ({verb:'whistle',noun:'pool-mouth'}))
    g.phrase(/^shout (short short long)$/i, m => ({verb:'perform',literal:m[1]}))
    g.action('whistle', () => {
      g.place('stonewings','pool')
      g.say('The sound echoes louder from the pool than from the tunnel mouth. The stonewings fly south toward the louder sound.')
    }, {meaning:"Make a whistling sound.", check:a => !g.here('pool-mouth') ? 'No pool tunnel here.' :
      a.noun!=='pool-mouth' ? 'Which way do you whistle?' : !g.here('stonewings') && 'The stonewings have already flown to the pool.'})
    g.action('wrap|muffle', () => {
      g.state.wrapped=true
      g.say("The notebook cover muffles the rattle of the cricket's bell.")
    }, {meaning:"Cover an object to dampen its sound.", check:a => a.noun!=='cricket' ? 'Wrap what?' : g.state.wrapped ? 'The bell is already muffled.' :
      !g.held('notebook') && 'You need some soft cloth to muffle that bell.'})
    g.action('sign', () => {
      g.data.score = g.held('cricket') ? 15 : 10
      g.end('victory',g.held('cricket') ?
        'The register is signed. The sunstone sends little suns dancing over the rafters. In your pocket, the silver cricket gives one soft chirp. From deep in the mountain comes an answering chirp.' :
        "The register is signed. The sunstone is back in the surveyor's hut. In daylight it casts a dozen little suns on the wall.")
    }, {meaning:"Add your name to a document.", check:a => a.noun!=='register' ? 'Sign what?' : !g.held('stone') && 'The register needs the sunstone in hand before signing.'})
    for (const v of g.verbs.values()) if (!v.free) v.timedRefusal=true
  }
})
