import type { Definition, WorldData, Variables } from './types.ts'
import type { World } from './world.ts'

/** One level only. A container moves with its contents, without a second inventory. */
export function accessible<S extends Variables>(game:Definition<S>, data:WorldData<S>, id:string) {
  const box = game.containers?.[id]
  return !!box && !data.objects[id].hidden && !box.depositOnly && (!box.open || data.state[box.open]===true)
}

export function inScope<S extends Variables>(game:Definition<S>, data:WorldData<S>, id:string) {
  const item = data.objects[id]
  if (!Object.hasOwn(data.objects,id) || item.hidden) return false
  if (!item.at.startsWith('in:')) return item.at===data.room || item.at==='carried'
  const box = item.at.slice(3)
  return accessible(game,data,box) && [data.room,'carried'].includes(data.objects[box].at)
}

export function checkContainers<S extends Variables>(game:Definition<S>, data:WorldData<S>) {
  const counts = new Map<string,number>()
  for (const [id,box] of Object.entries(game.containers ?? {})) {
    if (!Object.hasOwn(data.objects,id) ||
        box.depositOnly && box.open!==undefined ||
        box.open!==undefined && typeof data.state[box.open]!=='boolean' ||
        box.capacity!==undefined && (!Number.isSafeInteger(box.capacity) || box.capacity<1) ||
        box.accepts?.some(item=>!data.objects[item]?.portable || game.containers?.[item]))
      throw Error('Invalid container '+id)
  }
  for (const o of Object.values(data.objects)) {
    if (!o.at.startsWith('in:')) continue
    const id=o.at.slice(3)
    const box=game.containers?.[id]
    const n=(counts.get(id)??0)+1
    if (!box || !o.portable || game.containers?.[o.id] || box.accepts && !box.accepts.includes(o.id) ||
        box.capacity!==undefined && n>box.capacity) throw Error('Invalid contents of '+id)
    counts.set(id,n)
  }
}

export function containers<S extends Variables>(g:World<S>) {
  const boxes=g.game.containers
  if (!boxes) return
  if (Object.values(boxes).some(box=>box.open)) {
    for (const verb of ['open','close']) {
      const opening=verb==='open'
      g.action(verb,a=>{
        const id=a.noun!
        const state: Variables = g.state
        state[boxes[id].open!] = opening
        const contents=g.contents(id).filter(o=>g.inScope(o.id)).map(o=>o.name)
        g.say(!opening ? 'Closed.' : contents.length ? 'Inside: '+contents.join(', ') : 'It is empty.')
      }, {check:a=>{
        const key=a.noun && boxes[a.noun]?.open
        if (!key) return 'That has no lid.'
        if (g.state[key]===opening) return opening ? 'It is already open.' : 'It is already closed.'
      }})
    }
  }
  g.action('put|insert', a=>{
    g.place(a.noun!,'in:'+a.target)
    g.say(boxes[a.target!].onPut ?? 'Done.')
  }, {check:a=>{
    if (!a.noun || !g.held(a.noun)) return 'You need it in hand.'
    if (!a.target || !boxes[a.target] || !['in','into'].includes(a.preposition??'')) return 'Put it in what?'
    const box=boxes[a.target]
    if (box.open && !g.state[box.open]) return 'It is closed.'
    if (!g.objects[a.noun].portable || boxes[a.noun] || box.accepts && !box.accepts.includes(a.noun)) return 'That does not fit.'
    if (box.capacity && g.contents(a.target).length>=box.capacity) return 'It is full.'
  }})
}
