import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { paid:false },
  register(g) {
    g.standard(['look', 'inventory', 'examine', 'take', 'drop', 'wait'])
    g.on('start', () => { g.location.description += ' A chain bars the east gangway.' })
    g.action('go|walk', a => {
      if (a.noun==='east' && !g.state.paid) return g.fail('The chain bars the gangway.')
      return g.go(a)
    }, {args:'noun'})
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='chart') g.exit('shortcut', 'deck').hidden = false
    })
    g.phrase(/^(give|offer|pay)$/i, () => ({verb:'give', noun:'snack', target:'ferryman'}))
    g.action('give|pay|offer', a => {
      if (!g.here('ferryman') || (a.target ? a.target!=='ferryman' : !a.noun))
        return g.fail('Give it to whom?')
      if (g.state.paid) return g.fail('The ferryman has already accepted a snack.')
      if (!a.noun) return g.fail('Which snack do you want to give?')
      if (!['pear','bun'].includes(a.noun)) return g.fail('The ferryman considers it, then shakes his head.')
      g.place(a.noun,'nowhere')
      g.state.paid = true
      g.location.description = setting.rooms[0].description + ' The chain hangs loose beside the east gangway.'
      return g.ok('The ferryman accepts the snack with a solemn nod and unhooks the chain.')
    }, {meaning:"Offer a reachable object to someone."})
    g.action('depart|ring', a => {
      if (!g.here('bell') || !!a.noun && a.noun!=='bell') return g.fail('There is no bell to ring here.')
      return g.win('The bell rings. The ferryman casts off, and the night ferry noses into the mist. His first official act is to check for crumbs.')
    }, {meaning:"Signal the ferry to depart."})
  }
})
