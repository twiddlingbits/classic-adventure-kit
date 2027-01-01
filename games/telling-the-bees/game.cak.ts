import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { lit:false, knockCount:0, calm:false, open:false },
  containers: {
    basket: {accepts:['swarm']},
    'straw-hive': {accepts:['swarm'],depositOnly:true},
    'painted-hive': {accepts:['swarm'],depositOnly:true}
  },
  register(g) {
    g.standard(['look', 'inventory', 'examine', 'drop', 'wait'])
    const housed = (hive:string) => g.inside('swarm',hive)
    function scene() {
      g.locations.yard.description = setting.locations[1].description +
        (housed('straw-hive') ? ' A crowd of bees fills the straw hive’s doorway.' : housed('painted-hive') ?
          ' A thin, unsettled hum comes from the painted hive. The straw hive is silent.' : ' Neither hive makes a sound.') +
        (g.exit('gap', 'yard').hidden ? " A few stragglers circle the straw hive's doorway, then peel away over the east hedge, one after another." : '') +
        (g.state.open ? ' In the east wall the orchard gate stands open.' :
          ' In the east wall the orchard gate is shut. Through its bars you can see the bolt, on the far side and well out of reach.') +
        (g.state.knockCount>=3 ? ' The hum from the straw hive has stopped. Even the bees at the door seem to be waiting.' : '')
      g.locations.orchard.description = setting.locations[2].description + (g.state.open ?
        ' The gate stands open.' : ' The gate is bolted. The bolt is on this side, stiff with rust.')
      g.objects.basket.name = housed('basket') ? 'Catching basket (full)' : 'Catching basket'
    }
    g.on('start',scene)
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='straw-hive') g.exit('gap', 'yard').hidden=false
      if (a.verb==='take' && a.noun==='swarm') g.place('swarm','in:basket')
      scene()
    })
    g.action('go|walk', a => {
      if (a.noun==='east' && !g.state.open) return g.fail('The orchard gate is bolted on the far side. You can see the bolt through the bars and cannot reach it.')
      if (a.noun==='west' && !g.state.open) return g.fail('The gate is bolted shut.')
      if (a.noun==='gap' && g.held('basket') && housed('basket')) return g.fail('The gap is barely wide enough for you. You would scrape the swarm against the stones.')
      return g.go(a)
    }, {args:'noun'})
    g.action('take|get|pick up', a => {
      if (a.noun==='swarm') {
        if (!g.state.calm) return g.fail('The cluster roars and bristles as you reach up. Ten thousand opinions, all of them no. They want settling first.')
        if (!g.held('basket')) return g.fail('You cannot carry a swarm in your bare hands. You need something to shake them into.')
        if (housed('basket')) return g.fail('The swarm is already in the basket.')
      }
      return g.take(a.noun)
    }, {args:'noun'})
    g.action('light', a => {
      if (a.noun!=='smoker') return g.fail('Light what?')
      if (g.state.lit) return g.fail('The smoker is already lit.')
      if (!g.here('stove')) return g.fail('There is no fire here to light it from.')
      g.state.lit = true
      g.objects.smoker.name = 'Lit bee smoker'
      return g.ok('You hold the spout to the embers and work the bellows. The burlap catches, and cool white smoke begins to roll.')
    }, {meaning:"Ignite an object."})
    g.action('smoke', a => {
      if (a.noun!=='swarm') return g.fail('Smoke what?')
      if (g.state.calm) return g.fail('They are quiet already. More smoke would only insult them.')
      if (!g.held('smoker')) return g.fail('You have nothing to make smoke with.')
      if (!g.state.lit) return g.fail('You squeeze the bellows and nothing comes out. The smoker is cold.')
      g.state.calm = true
      return g.ok('Cool smoke rolls up through the cluster. The roar drops to a drowsy, well-fed hum.')
    }, {meaning:"Direct smoke at something."})
    g.action('lure', a => {
      if (a.noun!=='swarm') return g.fail('Lure what?')
      if (g.state.calm) return g.fail('They are quiet already.')
      if (!g.held('balm')) return g.fail('You have nothing sweet to tempt them with.')
      if (!g.held('basket')) return g.fail('A handful of lemon balm is only a nice smell. It wants rubbing into something they could move into.')
      g.state.calm = true
      return g.ok('You crush the balm round the rim of the basket and hold it up. The cluster leans toward the scent, and its roar softens to a hum.')
    }, {meaning:"Entice an animal or swarm."})
    g.action('unbolt|open', a => {
      if (a.noun!=='gate') return g.fail('The bolt is on the orchard side of the gate. You cannot reach it from here.')
      if (g.state.open) return g.fail('The gate is already unbolted.')
      g.state.open = true
      return g.ok('The bolt grinds back through its rust. The gate swings open toward the bee yard.')
    }, {meaning:"Slide a bolt or open a gate."})
    g.action('put|house|insert', a => {
      if (a.noun!=='swarm' || !g.held('basket') || !housed('basket')) return g.fail('You need the swarm in your basket.')
      if (!['straw-hive','painted-hive'].includes(a.target ?? '')) return g.fail('Which hive?')
      g.place('swarm','in:'+a.target)
      return g.ok(housed('straw-hive') ? 'The bees pour through the straw doorway like dark water going home.' :
        "The bees go in, slowly. They walk about inside the painted box like guests in a stranger's parlour. The hum is thin and unconvinced.")
    }, {meaning:"Put something into a container."})
    g.action('empty-box|empty', a => {
      if (a.noun!=='painted-hive' || !housed('painted-hive')) return g.fail('The painted hive is empty.')
      if (!g.held('basket')) return g.fail('You have nothing to catch them in.')
      g.place('swarm','in:basket')
      return g.ok('You lift the painted hive and shake. The cluster drops back into the basket, grumbling but whole.')
    }, {meaning:"Empty a box or hive."})
    g.action('knock|knock on', a => {
      if (!g.here('straw-hive') || (a.noun && a.noun!=='straw-hive') || !housed('straw-hive')) return g.fail('You knock. An empty hive answers like an empty house.')
      if (!g.held('key')) return g.fail('You rap the straw with your knuckles. It makes no sound worth the name.')
      g.state.knockCount++
      return g.ok(g.state.knockCount===3 ? 'Iron raps on the hive stand. The hive goes utterly silent. They are waiting.' :
        g.state.knockCount>3 ? 'Iron raps on the hive stand. The hive is silent and waiting. It has been knocked enough.' :
        'Iron raps on the hive stand. The hum falters, as if every bee were listening for the next knock.')
    }, {meaning:"Knock once on a surface."})
    function tell(noun?:string) {
      if (!g.here('straw-hive') || noun!=='straw-hive' || !housed('straw-hive')) return g.fail('There is nobody in the straw hive to tell.')
      if (g.state.knockCount<3) return g.fail('You begin, and the hive hums straight over you, busy with itself. Nobody has asked for their attention.')
      return g.win('You bend to the straw and tell the bees that Tam Wray has died. For a moment the whole yard is still. Then the hum comes back, low and steady, like a room full of people sitting down. Not one bee leaves. That evening you add a line to Tam’s almanac: Told them. They stayed.')
    }
    g.action('tell', a => tell(a.noun), {meaning:"Pass on news to a listener."})
    g.action('announce|tell bees|tell the bees|tell the bees that|tell bees that', a => {
      if (a.literal && !/^tam(?: wray)? (?:has died|died|is dead)$/.test(a.literal.toLowerCase().trim().replace(/\s+/g,' ')))
        return g.fail('That is not the news the bees are waiting for.')
      return tell('straw-hive')
    }, {literal:true, meaning:"Speak the news to the bees."})
  }
})
