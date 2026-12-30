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
    const housed = (hive:string) => g.inside('swarm',hive)
    function scene() {
      g.rooms.yard.description = setting.rooms[1].description +
        (housed('straw-hive') ? ' A crowd of bees fills the straw hive’s doorway.' : housed('painted-hive') ?
          ' A thin, unsettled hum comes from the painted hive. The straw hive is silent.' : ' Neither hive makes a sound.') +
        (g.rooms.yard.exits![2].hidden ? " A few stragglers circle the straw hive's doorway, then peel away over the east hedge, one after another." : '') +
        (g.state.open ? ' In the east wall the orchard gate stands open.' :
          ' In the east wall the orchard gate is shut. Through its bars you can see the bolt, on the far side and well out of reach.') +
        (g.state.knockCount>=3 ? ' The hum from the straw hive has stopped. Even the bees at the door seem to be waiting.' : '')
      g.rooms.orchard.description = setting.rooms[2].description + (g.state.open ?
        ' The gate stands open.' : ' The gate is bolted. The bolt is on this side, stiff with rust.')
      g.objects.basket.name = housed('basket') ? 'Catching basket of bees' : 'Catching basket'
    }
    g.on('start',scene)
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='straw-hive') g.rooms.yard.exits![2].hidden=false
      if (a.verb==='take' && a.noun==='swarm') g.place('swarm','in:basket')
      scene()
    })
    g.check(a => {
      if (a.verb==='go') {
        if (a.noun==='east' && !g.state.open) return 'The orchard gate is bolted on the far side. You can see the bolt through the bars and cannot reach it.'
        if (a.noun==='west' && !g.state.open) return 'The gate is bolted shut.'
        if (a.noun==='gap' && g.held('basket') && housed('basket')) return 'The gap is barely wide enough for you. You would scrape the swarm against the stones.'
      }
      if (a.verb==='take' && a.noun==='swarm') {
        if (!g.state.calm) return 'The cluster roars and bristles as you reach up. Ten thousand opinions, all of them no. They want settling first.'
        if (!g.held('basket')) return 'You cannot carry a swarm in your bare hands. You need something to shake them into.'
        if (housed('basket')) return 'The swarm is already in the basket.'
      }
    })
    g.action('light', () => {
      g.state.lit = true
      g.objects.smoker.name = 'Lit bee smoker'
      g.say('You hold the spout to the embers and work the bellows. The burlap catches, and cool white smoke begins to roll.')
    }, {meaning:"Ignite an object.", check:a => a.noun!=='smoker' ? 'Light what?' : g.state.lit ? 'The smoker is already lit.' :
      !g.here('stove') && 'There is no fire here to light it from.'})
    g.action('smoke', () => {
      g.state.calm = true
      g.say('Cool smoke rolls up through the cluster. The roar drops to a drowsy, well-fed hum.')
    }, {meaning:"Direct smoke at something.", check:a => a.noun!=='swarm' ? 'Smoke what?' : g.state.calm ? 'They are quiet already. More smoke would only insult them.' :
      !g.held('smoker') ? 'You have nothing to make smoke with.' : !g.state.lit && 'You squeeze the bellows and nothing comes out. The smoker is cold.'})
    g.action('lure', () => {
      g.state.calm = true
      g.say('You crush the balm round the rim of the basket and hold it up. The cluster leans toward the scent, and its roar softens to a hum.')
    }, {meaning:"Entice an animal or swarm.", check:a => a.noun!=='swarm' ? 'Lure what?' : g.state.calm ? 'They are quiet already.' :
      !g.held('balm') ? 'You have nothing sweet to tempt them with.' :
      !g.held('basket') && 'A handful of lemon balm is only a nice smell. It wants rubbing into something they could move into.'})
    g.action('unbolt|open', () => {
      g.state.open = true
      g.say('The bolt grinds back through its rust. The gate swings open toward the bee yard.')
    }, {meaning:"Slide a bolt or open a gate.", check:a => a.noun!=='gate' ? 'The bolt is on the orchard side of the gate. You cannot reach it from here.' :
      g.state.open && 'The gate is already unbolted.'})
    g.phrase(/^(?:house|put) (?:the )?(?:bees|swarm) (?:in|into) (?:the )?(?:old )?(.+)$/i,
      m => ({verb:'put',noun:'swarm',target:m[1],preposition:'in'}))
    g.action('put|house', a => {
      g.place('swarm','in:'+a.target)
      g.say(housed('straw-hive') ? 'The bees pour through the straw doorway like dark water going home.' :
        "The bees go in, slowly. They walk about inside the painted box like guests in a stranger's parlour. The hum is thin and unconvinced.")
    }, {meaning:"Put something into a container.", check:a => a.noun!=='swarm' || !g.held('basket') || !housed('basket') ? 'You need the swarm in your basket.' :
      !['straw-hive','painted-hive'].includes(a.target ?? '') && 'Which hive?'})
    g.action('empty-box|empty', () => {
      g.place('swarm','in:basket')
      g.say('You lift the painted hive and shake. The cluster drops back into the basket, grumbling but whole.')
    }, {meaning:"Empty a box or hive.", check:a => a.noun!=='painted-hive' || !housed('painted-hive') ? 'The painted hive is empty.' :
      !g.held('basket') && 'You have nothing to catch them in.'})
    g.phrase(/^knock(?: on (?:the )?straw hive)?$/i, () => ({verb:'knock',noun:'straw-hive'}))
    g.action('knock', () => {
      g.state.knockCount++
      g.say(g.state.knockCount===3 ? 'Iron raps on the hive stand. The hive goes utterly silent. They are waiting.' :
        g.state.knockCount>3 ? 'Iron raps on the hive stand. The hive is silent and waiting. It has been knocked enough.' :
        'Iron raps on the hive stand. The hum falters, as if every bee were listening for the next knock.')
    }, {meaning:"Knock once on a surface.", check:a => a.noun!=='straw-hive' || !housed('straw-hive') ? 'You knock. An empty hive answers like an empty house.' :
      !g.held('key') && 'You rap the straw with your knuckles. It makes no sound worth the name.'})
    g.phrase(/^tell (?:the )?bees(?: (?:that )?tam(?: wray)? (?:has died|died|is dead))?$/i, () => ({verb:'tell',noun:'straw-hive'}))
    g.action('tell', () => {
      g.end('victory','You bend to the straw and tell the bees that Tam Wray has died. For a moment the whole yard is still. Then the hum comes back, low and steady, like a room full of people sitting down. Not one bee leaves. That evening you add a line to Tam’s almanac: Told them. They stayed.')
    }, {meaning:"Pass on news to a listener.", check:a => a.noun!=='straw-hive' || !housed('straw-hive') ? 'There is nobody in the straw hive to tell.' :
      g.state.knockCount<3 && 'You begin, and the hive hums straight over you, busy with itself. Nobody has asked for their attention.'})
  }
})
