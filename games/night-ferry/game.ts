import { defineGame } from '../../src/index.ts'
import setting from './setting.ts'

export default defineGame({
  ...setting,
  initial: { paid:false },
  register(g) {
    g.on('start', () => g.location.description += ' A chain bars the east gangway.')
    g.check(a => a.verb==='go' && a.noun==='east' && !g.state.paid && 'The chain bars the gangway.')
    g.on('after', a => {
      if (a.verb==='examine' && a.noun==='chart') g.rooms.deck.exits![1].hidden = false
    })
    g.phrase(/^(?:give|pay|offer)(?: (?:(?:a|the) )?snack)?$/i, () => {
      const snacks = g.inventory.filter(o=>o.id==='pear' || o.id==='bun')
      return {verb:'give',target:'ferryman',...(snacks.length ? {noun:snacks.length===1 ? snacks[0].id : 'snack'} : {})}
    })
    g.phrase(/^(?:give|offer|pay)(?: (?:a |the )?(pear|bun|snack))?(?: to (?:the )?ferryman)?$/i, m => ({
      verb:'give',noun:m[1] ?? 'snack',target:'ferryman',preposition:'to'
    }))
    g.action('give|pay|offer', a => {
      g.place(a.noun!,'nowhere')
      g.state.paid = true
      g.location.description = setting.rooms[0].description + ' The chain hangs loose beside the east gangway.'
      g.say('The ferryman accepts the snack with a solemn nod and unhooks the chain.')
    }, {meaning:"Offer a carried object to someone.", inventoryOnly:true,check:a => !g.here('ferryman') || a.target!=='ferryman' ? 'Give it to whom?' :
      g.state.paid ? 'The ferryman has already accepted a snack.' :
      !a.noun || !g.held(a.noun) ? 'You have no snack in hand.' :
      !['pear','bun'].includes(a.noun) && 'The ferryman considers it, then shakes his head.'})
    g.action('depart|ring', () => {
      g.end('victory','The bell rings. The ferryman casts off, and the night ferry noses into the mist. His first official act is to check for crumbs.')
    }, {meaning:"Signal the ferry to depart.", check:a => (!g.here('bell') || !!a.noun && a.noun!=='bell') && 'There is no bell to ring here.'})
  }
})
