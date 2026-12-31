import { lid, put } from './containers.ts'
import type { Handler, Variables, Timing } from './types.ts'
import type { World } from './world.ts'

export type StandardVerb = 'go' | 'take' | 'drop' | 'look' | 'examine' | 'inventory' | 'wait' | 'open' | 'close' | 'put'

export function registerStandard<S extends Variables>(g: World<S>, names: StandardVerb[] | undefined, timing: Timing) {
  function add(name: StandardVerb, aliases:string, run:Handler, turns?:number) {
    if (names && !names.includes(name)) return
    const args = name==='put' ? undefined : name==='look' || name==='wait' || name==='inventory' ? 'none' : 'noun'
    g.action(name+aliases,run,{args,turns:timing.turns ?? turns})
    g.verbs.get(name)!.standard = true
  }
  add('look','|l|look around', () => { g.showLocation('reply'); return g.ok() }, 0)
  add('inventory','|i|inv|check inventory|check my inventory', () => g.ok('Carrying: ' +
    (g.inventory.map(o => o.name).join(', ') || 'nothing') +
    (g.carriedContents.length ? '\nInside: '+g.carriedContents.map(o=>o.name).join(', ') : '')), 0)
  add('examine','|x|look at|read', a => g.examine(a.noun), 0)
  add('take','|get|pick up', a => g.take(a.noun))
  add('drop','|put down', a => g.drop(a.noun))
  add('wait','|z', () => g.ok('Time passes.'))
  add('go','|walk', a => g.go(a))
  if (g.game.containers) {
    if (Object.values(g.game.containers).some(box=>box.open)) {
      add('open','', a => lid(g,a.noun,true))
      add('close','', a => lid(g,a.noun,false))
    }
    add('put','|insert', a => put(g,a))
  }
  for (const name of names ?? []) if (!g.verbs.has(name)) throw Error('Unavailable standard verb '+name)
}
